'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8825/';
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ge-fake-coach-mic-')),wav=path.join(folder,'mic.wav');
const samples=16000*4,raw=Buffer.alloc(44+samples*2);
raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);raw.writeUInt32LE(16,16);
raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write('data',36);raw.writeUInt32LE(samples*2,40);
for(let i=0;i<samples;i++)raw.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*390/16000)*8192),44+i*2);
fs.writeFileSync(wav,raw);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]});
 try{
  const p=await b.newPage({viewport:{width:390,height:860},permissions:['microphone'],serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  await p.addInitScript(()=>{
   window.scoreCalls=0;
   window.Worker=class{
    postMessage(x){setTimeout(()=>{
     if(x.action==='score')window.scoreCalls++;
     this.onmessage?.({data:{id:x.id,ok:true,result:x.action==='ready'?{}:window.nextResult}});
    },15)}
    terminate(){}
   };
  });
  await p.goto(url);
  const segments=await p.evaluate(()=>{
   afterLogin({uid:'feedback-fixture',name:'模拟学员'});go('today');
   const id=TEACHING_BANK.findIndex(x=>x.spoken.startsWith('Would Wednesday morning work for you?'));
   if(id<0)throw Error('Missing screenshot sentence');
   beginSession([id,0]);ses.stage='speaking';itemState().speakingMode='shadow';step();
   document.querySelectorAll('[data-pron-chunks] .audio-player').forEach((el,i)=>el.querySelector('.audio-toggle').addEventListener('click',()=>window.demoIndex=i));
   return Array.from(document.querySelectorAll('[data-pron-chunks] .audio-player')).map(el=>el.dataset.audioText);
  });
  assert.equal(segments.length,2);
  const words=segments.join(' ').match(/[a-z0-9]+(?:'[a-z0-9]+)*/gi);
  const mock=(special={})=>({accuracy:.86,fluency:.81,completeness:1,words:words.map((text,i)=>({text,prob:.94,omitted:false,start:i*.25,end:i*.25+.20,phones:[],...special[i]}))});
  const box=p.getByRole('region',{name:'本地发音评分'}),focus=box.locator('.pron-coach-card.focus'),drill=box.locator('.pron-next-drill');
  await box.getByRole('button',{name:'加载本地评分'}).click();
  const attempt=async(result,n)=>{
   await p.evaluate(x=>window.nextResult=x,result);
   await box.getByRole('button',{name:n===0?'开始跟读评分':'再读一遍'}).click();
   await box.getByRole('button',{name:'结束并评分'}).waitFor();
   await p.waitForTimeout(670);
   await box.getByRole('button',{name:'结束并评分'}).click();
   await box.getByRole('button',{name:'再读一遍'}).waitFor();
   assert.equal(await p.evaluate(()=>window.scoreCalls),n+1);
  };
  await attempt(mock(),0);
  assert.match(await focus.innerText(),/没定位到具体停顿/);
  assert.equal(await drill.count(),0);
  const noon=words.indexOf('noon'),time=words.indexOf('time'),any=words.indexOf('any');
  const miss=mock({[noon]:{omitted:true,prob:0}});
  miss.completeness=.92;
  await attempt(miss,1);
  assert.match(await focus.innerText(),/可能漏读：noon/);
  assert.match(await drill.innerText(),/含 noon 的示范/);
  await drill.getByRole('button',{name:'听这一段示范'}).click();
  assert.equal(await p.evaluate(()=>window.demoIndex),1);
  await attempt(mock({[time]:{prob:.56,phones:['aɪ']}}),2);
  assert.match(await focus.innerText(),/time 是这遍/);
  assert.match(await drill.innerText(),/\/aɪ\//);
  const gap=mock();
  for(let j=time;j<gap.words.length;j++){gap.words[j].start+=.42;gap.words[j].end+=.42}
  await attempt(gap,3);
  assert.ok(time===any+1);
  assert.match(await focus.innerText(),/any 和 time 之间估计停了 0.5 秒/);
  assert.match(await drill.innerText(),/any time/);
  await attempt(mock({[noon]:{prob:.77}}),4);
  assert.match(await focus.innerText(),/noon 可以对照听一下.*不一定读错/);
  const incomplete=mock();incomplete.completeness=.89;
  await attempt(incomplete,5);
  assert.match(await focus.innerText(),/没定位到具体漏词/);
  assert.equal(await drill.count(),0);
  const good=mock();good.fluency=.96;good.accuracy=.96;
  await attempt(good,6);
  assert.match(await focus.innerText(),/可以继续下一句/);
  assert.equal(await drill.count(),0);
  assert.equal(await p.getByRole('button',{name:'回听我的录音'}).count(),1);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('Same sentence × 7 recordings: unknown, omission, weak phone, measured pause, lower confidence, unlocalized omission, clear; correct demo and no stock drill');
 }finally{await b.close();fs.rmSync(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
