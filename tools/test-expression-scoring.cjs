'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright'),url=process.env.GE_TEST_URL;
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ge-expression-mic-')),wav=path.join(folder,'mic.wav');
const n=16000*4,raw=Buffer.alloc(44+n*2);
raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);raw.writeUInt32LE(16,16);
raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write('data',36);raw.writeUInt32LE(n*2,40);
for(let i=0;i<n;i++)raw.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*390/16000)*8192),44+i*2);
fs.writeFileSync(wav,raw);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]});
 try{for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:860},permissions:['microphone'],serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  await p.addInitScript(()=>{
   window.audioRequests=[];window.srText="Excuse me, I wanted key, not coffee.";
   const Recognizer=class{start(){} stop(){if(window.srText){const first=[{transcript:window.srText}];first.isFinal=true;this.onresult?.({results:[first]});}this.onend?.();} abort(){this.onend?.();}};
   window.SpeechRecognition=Recognizer;window.webkitSpeechRecognition=Recognizer;
   window.Worker=class{postMessage(x){setTimeout(()=>{
    if(x.action==='score-expression')window.audioRequests.push({lesson:x.lesson,transcript:x.transcript,hasAudio:x.samples.length>=8000});
    this.onmessage?.({data:{id:x.id,ok:true,result:x.action==='ready'?{}:{accuracy:.81,fluency:.83,completeness:1,words:[{text:'tea',prob:.52,phones:['iː']},{text:'coffee',prob:.97}]}}});
   },10)}terminate(){}};
  });
  await p.goto(url);
  await p.evaluate(()=>{afterLogin({uid:'expression-mic-fixture',name:'表达测试'});D=ensureData(initialData());go('today');beginSession([0,1]);ses.stage='speaking';itemState().speakingMode='shadow';step();});
  await p.getByRole('button',{name:'跳过评分，去中文转英文'}).click();
  const box=p.getByRole('region',{name:'本地发音评分'}),input=p.locator('[data-pron-transcript]');
  await box.getByRole('button',{name:'加载本地评分'}).click();
  const capture=async()=>{
   await box.getByRole('button',{name:'开始表达评分'}).click();
   const stop=box.getByRole('button',{name:'结束录音'});await stop.waitFor();await p.waitForTimeout(1000);await stop.click();
   await box.getByRole('button',{name:'按这段文字评分'}).waitFor();
   assert.equal(await p.evaluate(()=>window.audioRequests.some(x=>!x.hasAudio)),false);
   assert.ok(await box.getByRole('button',{name:'回听我的录音'}).isVisible());
  };
  await capture();
  assert.equal(await input.inputValue(),"Excuse me, I wanted key, not coffee.");
  assert.equal(await p.evaluate(()=>window.audioRequests.length),0);
  await input.fill("Excuse me, I wanted tea, not coffee.");
  await box.getByRole('button',{name:'按这段文字评分'}).click();
  await box.getByRole('button',{name:'再录一遍'}).waitFor();
  await box.locator('[data-pron-result]').waitFor({state:'visible'});
  assert.match(await box.locator('[data-pron-result]').innerText(),/81 \/ 100[\s\S]*录音与本次文字的对齐程度[\s\S]*tea/);
  assert.match(await box.innerText(),/不判断意思是否答对/);
  assert.equal(await p.locator('[data-audio-id=sentence]').count(),0);
  await p.getByRole('button',{name:'下一步：关键词表达'}).click();
  await p.evaluate(()=>{window.srText=''});
  await capture();assert.equal(await input.inputValue(),'');assert.match(await box.innerText(),/没有转写成功/);
  await input.fill("I would like tea instead of coffee.");
  await box.getByRole('button',{name:'按这段文字评分'}).click();
  await box.getByRole('button',{name:'再录一遍'}).waitFor();
  assert.deepEqual(await p.evaluate(()=>window.audioRequests.map(x=>x.transcript)),["Excuse me, I wanted tea, not coffee.","I would like tea instead of coffee."]);
  assert.equal(await p.locator('[data-audio-id=sentence]').count(),0);
  await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
  assert.ok(await p.getByRole('heading',{name:'参考表达'}).isVisible());
  assert.match(await p.locator('.recap-status').innerText(),/中文转英文[\s\S]*发音 81[\s\S]*关键词表达[\s\S]*发音 81/);
  assert.ok(await p.getByRole('button',{name:'回听我的录音'}).isVisible());
  assert.equal(await p.evaluate(()=>Object.values(D.learn.events).some(e=>e.type==='expression'&&e.automatic)),false);
  assert.deepEqual(errors,[]);
  console.log(width+'px: shared local scoring, correctable recognition, no reference leak, replay, recap and manual fallback passed');
  await p.close();
 }}finally{await b.close();fs.rmSync(folder,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
