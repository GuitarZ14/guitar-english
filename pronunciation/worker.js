'use strict';
// Microphone samples are only sent to this browser worker, never to a server.
// The worker fetches the public engine, model and targets from this site.
let initResolve, initReject;
const runtime = new Promise((resolve, reject) => { initResolve = resolve; initReject = reject; });
runtime.catch(() => {});
var Module = {
  locateFile: name => new URL(name, self.location.href).href,
  onRuntimeInitialized: () => initResolve(),
  onAbort: () => initReject(new Error('设备无法运行本地评分引擎。'))
};
try { importScripts('pronunciada-wasm-main.js','pronunciada.js'); }
catch (_) { initReject(new Error('评分引擎加载失败，请重试。')); }
const CACHE='ge-pronunciada-en-v1';
async function asset(name, shouldCache){
  const url=new URL(name,self.location.href);
  let cache=null;
  if(shouldCache){try{cache=await caches.open(CACHE);}catch(_){}}
  if(cache){const hit=await cache.match(url);if(hit)return hit;}
  const response=await fetch(url,{credentials:'omit',mode:'same-origin'});
  if(!response.ok)throw new Error('评分资源下载失败，请检查网络后重试。');
  if(cache)cache.put(url,response.clone()).catch(()=>{});
  return response;
}
let engine, targets;
async function ready(){
  if(engine)return;
  const [model,bundle,t]=await Promise.all([
    asset('model.onnx',true).then(r=>r.arrayBuffer()),
    asset('pronunciada-en.bin',true).then(r=>r.arrayBuffer()),
    asset('targets.json',false).then(r=>r.json()),
    runtime
  ]);
  if(!Array.isArray(t)||t.length!==514)throw new Error('练习原句数据不可用。');
  engine=createPronunciationScorer(Module,new Uint8Array(model),new Uint8Array(bundle),1);
  targets=t;
}
self.onmessage=async ({data})=>{
  const {id,action}=data;
  try{
    await ready();
    if(action==='ready'){self.postMessage({id,ok:true});return;}
    if(action!=='score')throw new Error('评分请求无效。');
    const {lesson,samples}=data,target=targets[lesson];
    if(!Number.isInteger(lesson)||!target||!(samples instanceof Float32Array)||samples.length<8000||samples.length>520000)throw new Error('录音太短或太长，请重读。');
    const raw=engine.score(samples,16000,target,.5);
    if(raw.error)throw new Error('没能从这段录音完成评分，请重读。');
    const accuracy=raw.scores?.accuracy,fluency=raw.scores?.fluency,completeness=raw.completeness;
    if(![accuracy,fluency,completeness].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Array.isArray(raw.words))throw new Error('没能完成本次评分，请重读。');
    if(completeness===0)throw new Error('没听清原句中的词。请靠近麦克风再读一遍。');
    const words=raw.words.map(w=>({
      text:String(w.text), omitted:w.omitted===true, prob:w.prob,
      start:Number.isFinite(w.start)?w.start:null,end:Number.isFinite(w.end)?w.end:null,
      phones:Array.isArray(w.phones)?w.phones.filter(p=>Number.isFinite(p.prob)&&p.prob<.55).sort((a,b)=>a.prob-b.prob).slice(0,2).map(p=>String(p.ipa||'')):[]
    }));
    self.postMessage({id,ok:true,result:{accuracy,fluency,completeness,words}});
  }catch(err){self.postMessage({id,ok:false,message:err.message||'评分暂时不可用。'});}
};
