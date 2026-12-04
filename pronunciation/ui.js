'use strict';
(()=>{
  const workerURL=new URL('worker.js',document.currentScript.src);
  const durationMax=30000;
  let worker=null, readiness=null, next=0, epoch=0, recording=null;
  const pending=new Map();
  const panel=()=>document.querySelector('[data-pronunciation]');
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text)n.textContent=text;
    return n;
  };
  function closeMic(c){
    if(!c)return;
    clearTimeout(c.timer);
    c.stream?.getTracks().forEach(t=>t.stop());
  }
  function failWorker(err){
    worker?.terminate();worker=null;readiness=null;
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(err);}
    pending.clear();
  }
  function engineCall(action,body={},transfer=[]){
    if(!worker){
      worker=new Worker(workerURL);
      worker.onerror=()=>failWorker(new Error('本地评分引擎未能启动，请重试。'));
      worker.onmessage=({data})=>{
        const op=pending.get(data.id);if(!op)return;
        clearTimeout(op.timer);pending.delete(data.id);
        data.ok?op.resolve(data.result):op.reject(new Error(data.message));
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++next,timer=setTimeout(()=>failWorker(new Error('评分等待超时，请检查网络或重试。')),action==='ready'?180000:45000);
      pending.set(id,{resolve,reject,timer});
      worker.postMessage({id,action,...body},transfer);
    });
  }
  function show(p,text,label,phase,disabled=false){
    p.dataset.phase=phase;
    const b=p.querySelector('button');
    b.textContent=label;b.disabled=disabled;
    p.querySelector('[role=status]').textContent=text;
  }
  function showResult(p,r){
    const out=p.querySelector('[data-pron-result]');
    const pct=x=>Math.round(x*100);
    const dl=node('div',null,'pron-metrics');
    for(const [label,value] of [['发音准确度',r.accuracy],['流利度',r.fluency],['完整度',r.completeness]]){
      const m=node('div',null,'pron-metric');
      m.append(node('span',label),node('strong',pct(value)+' / 100'));dl.append(m);
    }
    out.replaceChildren(dl);
    const tips=r.words.filter(w=>w.omitted||(Number.isFinite(w.prob)&&w.prob<.65)).sort((a,b)=>Number(b.omitted)-Number(a.omitted)||a.prob-b.prob).slice(0,4);
    if(tips.length){
      out.append(node('b','建议再练'));
      const list=node('ul',null,'pron-tips');
      for(const w of tips)list.append(node('li',w.text+'：'+(w.omitted?'可能漏读':'建议听示范后再读'+(w.phones.length?'（留意 /'+w.phones.join('/、/')+'/）':''))));
      out.append(list);
    }else out.append(node('p','没有明显需要重读的词。','tiny'));
    out.hidden=false;
  }
  function detach(){
    epoch++;
    const c=recording;recording=null;
    if(c&&c.rec.state!=='inactive'){
      c.rec.onstop=null;c.rec.ondataavailable=null;
      try{c.rec.stop();}catch(_){}
    }
    closeMic(c);
  }
  async function pcm(blob){
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!Offline)throw new Error('这个浏览器不支持本地录音处理。');
    const decoded=await new Offline(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    if(!Number.isFinite(decoded.duration)||decoded.duration<.5||decoded.duration>32)throw new Error('录音太短或太长，请重读。');
    const offline=new Offline(1,Math.ceil(decoded.duration*16000),16000),src=offline.createBufferSource();
    src.buffer=decoded;src.connect(offline.destination);src.start();
    const samples=(await offline.startRendering()).getChannelData(0).slice();
    let e=0,peak=0;
    for(const a of samples){e+=a*a;peak=Math.max(peak,Math.abs(a));}
    if(peak<.012||Math.sqrt(e/samples.length)<.002)throw new Error('录音太轻或没有声音，请靠近麦克风再读。');
    return samples;
  }
  function stop(c){
    if(c&&c.rec.state!=='inactive'){try{c.rec.stop();}catch(_){closeMic(c);}}
  }
  async function click(p=panel()){
    if(!p||!p.isConnected)return;
    const phase=p.dataset.phase,token=epoch,alive=()=>epoch===token&&p.isConnected;
    if(phase==='recording'){stop(recording);return;}
    if(phase==='loading'||phase==='scoring'||phase==='permission')return;
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.Worker){
      show(p,'这个浏览器不支持本地录音评分。请用最新版 Chrome 或 Safari，或选择手动完成练习。','本地评分不可用','unavailable',true);return;
    }
    if(phase==='initial'||phase==='download-error'){
      show(p,'首次下载本地评分模型，约 75 MB。录音不会上传。','正在加载…','loading',true);
      try{
        readiness ||= engineCall('ready');
        await readiness;
        if(alive())show(p,'已就绪。听完示范后，点一下开始录音。','开始跟读评分','ready');
      }catch(_){
        if(worker)failWorker(new Error('本地模型初始化失败。'));
        if(alive())show(p,'本地模型没能加载。检查网络后重试，不影响手动练习。','重试加载','download-error');
      }
      return;
    }
    if(!readiness){show(p,'评分引擎需要重新加载。','加载本地评分','initial');return;}
    p.querySelector('[data-pron-result]').hidden=true;
    show(p,'等待浏览器麦克风授权…','等待麦克风…','permission',true);
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
      if(!alive()){stream.getTracks().forEach(t=>t.stop());return;}
      const rec=new MediaRecorder(stream),chunks=[],c={rec,stream,timer:null};
      recording=c;
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onerror=()=>{
        if(recording!==c)return;
        recording=null;rec.onstop=null;closeMic(c);
        if(alive())show(p,'录音没能完成，请再试一次。','重录','ready');
      };
      rec.onstop=async()=>{
        closeMic(c);
        if(recording===c)recording=null;
        if(!alive())return;
        show(p,'正在这台设备上分析发音…','评分中…','scoring',true);
        try{
          const samples=await pcm(new Blob(chunks,{type:rec.mimeType||chunks[0]?.type||'audio/webm'}));
          if(!alive())return;
          const result=await engineCall('score',{lesson:Number(p.dataset.pronunciation),samples},[samples.buffer]);
          if(!alive())return;
          showResult(p,result);
          show(p,'本地评分已完成。分数供跟读练习参考。','再读一遍','result');
        }catch(e){
          if(alive())show(p,e.message||'没能完成本地评分。','重录','ready');
        }finally{chunks.length=0;}
      };
      rec.start();
      c.timer=setTimeout(()=>stop(c),durationMax);
      show(p,'正在录音。读完后点「结束并评分」，最长 30 秒。','结束并评分','recording');
    }catch(_){
      stream?.getTracks().forEach(t=>t.stop());
      if(alive())show(p,'麦克风未开启。请允许访问后重试，或手动完成。','重试录音','ready');
    }
  }
  window.GEPronunciation={click,detach};
  window.addEventListener('pagehide',detach);
})();
