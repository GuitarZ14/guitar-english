'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8825/';
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ge-fake-mic-')),wav=path.join(folder,'mic.wav');
const samples=16000*4,raw=Buffer.alloc(44+samples*2);
raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);raw.writeUInt32LE(16,16);
raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write('data',36);raw.writeUInt32LE(samples*2,40);
for(let i=0;i<samples;i++)raw.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*390/16000)*8192),44+i*2);
fs.writeFileSync(wav,raw);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]});
 try{
  for(const width of [1440,390]){
   const p=await b.newPage({viewport:{width,height:900},permissions:['microphone'],serviceWorkers:'block'}),errors=[];
   const remotes=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>{if(r.request().url().startsWith(url)||r.request().url().startsWith('blob:'))return r.continue();remotes.push([r.request().url(),r.request().method()]);return r.abort()});
   await p.addInitScript(()=>{
    window.actualScoreCalls=0;window.simulatedScoreFailure=false;
    window.Worker=class{
     postMessage(x){setTimeout(()=>{if(x.action==='score')window.actualScoreCalls++;
      if(x.action==='score'&&window.simulatedScoreFailure){this.onmessage?.({data:{id:x.id,ok:false,message:'模拟评分不可用'}});return;}
      this.onmessage?.({data:{id:x.id,ok:true,result:x.action==='ready'?{}:{accuracy:.81,fluency:.83,completeness:1,words:[]}}});
     },20)}
     terminate(){}
    };
    const RealAudio=window.Audio;
    window.localRecordings=[];window.revoked=[];
    window.Audio=function(src){const a=new RealAudio(src);if(src?.startsWith('blob:'))window.localRecordings.push({src,a});return a};
    window.Audio.prototype=RealAudio.prototype;
    const revoke=URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL=u=>{window.revoked.push(u);revoke(u)};
   });
   await p.goto(url);
   await p.evaluate(()=>{afterLogin({uid:'fake-audio-owner',name:'模拟学员'});go('today');beginSession([0,1]);ses.stage='speaking';itemState().speakingMode='shadow';step()});
   const box=p.getByRole('region',{name:'本地发音评分'});
   const replay=box.locator('[data-pron-replay]');
   assert.equal(await replay.isVisible(),false);
   await box.getByRole('button',{name:'加载本地评分'}).click();
   await box.getByRole('button',{name:'开始跟读评分'}).click();
   await box.getByRole('button',{name:'结束并评分'}).waitFor();
   await p.waitForTimeout(1000);
   await box.getByRole('button',{name:'结束并评分'}).click();
   await box.getByRole('button',{name:'再读一遍'}).waitFor();
   assert.equal(await replay.isVisible(),true);
   assert.match(await box.innerText(),/81 \/ 100/);
   const first=await p.evaluate(()=>window.localRecordings[0].src);
   await replay.click();
   await p.waitForFunction(()=>window.localRecordings[0].a.currentTime>0);
   assert.equal(await replay.getAttribute('aria-pressed'),'true');
   // Switching to the course demo pauses the actual replay audio.
   await p.locator('.audio-player[data-audio-id=sentence] .audio-toggle').click();
   await p.waitForFunction(()=>window.localRecordings[0].a.paused&&document.querySelector('[data-pron-replay]').getAttribute('aria-pressed')==='false');
   assert.equal(await replay.getAttribute('aria-pressed'),'false');
   await box.getByRole('button',{name:'再读一遍'}).click();
   await box.getByRole('button',{name:'结束并评分'}).waitFor();
   assert.equal(await replay.isVisible(),false);
   assert.equal(await p.evaluate(x=>window.revoked.includes(x),first),true);
   await p.evaluate(()=>window.simulatedScoreFailure=true);
   await p.waitForTimeout(1000);
   await box.getByRole('button',{name:'结束并评分'}).click();
   await box.getByRole('button',{name:'重录'}).waitFor();
   assert.match(await box.innerText(),/模拟评分不可用/);
   assert.equal(await replay.isVisible(),true);
   const second=await p.evaluate(()=>window.localRecordings[1].src);
   await p.getByRole('button',{name:'下一步：中文转英文',exact:true}).click();
   await p.getByRole('button',{name:'下一步：关键词表达'}).click();
   await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
   assert.equal(await p.evaluate(()=>ses.i),0);
   assert.equal(await p.getByRole('heading',{name:'本句小结'}).isVisible(),true);
   assert.match(await p.locator('.recap-status').innerText(),/已录音，未得到评分/);
   assert.equal(await p.evaluate(x=>window.revoked.includes(x),second),true);
   const recap=await p.evaluate(()=>window.localRecordings[2].src);
   assert.equal(await p.locator('[data-recap-replay] [data-pron-replay]').isVisible(),true);
   await p.getByRole('button',{name:'回听我的录音'}).click();
   await p.waitForFunction(()=>window.localRecordings[2].a.currentTime>0);
   await p.getByRole('button',{name:/下一句/}).click();
   assert.equal(await p.evaluate(x=>window.revoked.includes(x),recap),true);
   assert.equal(await p.locator('[data-pron-replay]').count(),0);
   assert.ok(remotes.every(([url,m])=>m==='GET'),JSON.stringify(remotes));
   assert.equal(await p.evaluate(()=>window.actualScoreCalls),2);
   assert.deepEqual(errors,[]);
   console.log(width+'px real browser microphone recording and local replay, demo pause, replace, score failure, cleanup PASS');
   await p.close();
  }
 }finally{await b.close();fs.rmSync(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1})
