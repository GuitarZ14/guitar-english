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
  await p.addInitScript((width)=>{
   window.audioRequests=[];window.srEvents=[];window.localState=width===1440?'available':'downloadable';window.srText="Excuse me, I wanted key, not coffee.";
   const Recognizer=class{
    static async available(){return window.localState;}
    static async install(){window.localState='available';return true;}
    start(track){this.track=track;window.srEvents.push({start:true,local:this.processLocally===true,track:track?.readyState||null});}
    stop(){
     window.srEvents.push({stop:true,track:this.track?.readyState||null});
     if(window.srError)this.onerror?.({error:window.srError});
     if(window.srText){const first=[{transcript:window.srText}];first.isFinal=true;this.onresult?.({results:[first]});}
     this.onend?.();
    }
    abort(){this.onend?.();}
   };
   window.SpeechRecognition=Recognizer;window.webkitSpeechRecognition=Recognizer;
   window.coachCalls=[];
   Object.defineProperty(window,'LanguageModel',{configurable:true,value:width===320?undefined:{
    availability:async()=>width===390?'downloadable':'available',
    create:async()=>({
     prompt:async(q,opts)=>{
      if(!opts.responseConstraint)return '{}';
      window.coachCalls.push(q);
      return JSON.stringify({verdict:'suggest',note:'Try this in conversation.',rewrite:'Let me add one more point.'});
     },
     destroy(){}
    })
   }});

   window.Worker=class{postMessage(x){setTimeout(()=>{
    if(x.action==='score-expression')window.audioRequests.push({lesson:x.lesson,transcript:x.transcript,hasAudio:x.samples.length>=8000});
    this.onmessage?.({data:{id:x.id,ok:true,result:x.action==='ready'?{}:{accuracy:.81,fluency:.83,completeness:1,words:window.resultWords||[{text:'tea',prob:.52,phones:['iː']},{text:'coffee',prob:.97}]}}});
   },10)}terminate(){}};
  },width);
  await p.goto(url);
  await p.evaluate(()=>{afterLogin({uid:'expression-mic-fixture',name:'表达测试'});D=ensureData(initialData());go('today');beginSession([0,1]);ses.stage='speaking';itemState().speakingMode='shadow';step();});
  await p.getByRole('button',{name:'跳过评分，去中文转英文'}).click();
  const box=p.getByRole('region',{name:'本地发音评分'}),input=p.locator('[data-pron-transcript]');
  await box.getByRole('button',{name:'加载本地评分'}).click();
  const capture=async(expected=true)=>{
   await box.getByRole('button',{name:/^(开始表达评分|再录一遍)$/}).click();
   const stop=box.getByRole('button',{name:'结束录音'});await stop.waitFor();await p.waitForTimeout(1000);await stop.click();
   await p.waitForFunction(()=>['awaiting-text','ready'].includes(document.querySelector('[data-pronunciation]').dataset.phase));
   assert.equal(await box.getByRole('button',{name:'用本次录音评分'}).isVisible(),expected);
   assert.equal(await p.evaluate(()=>window.audioRequests.some(x=>!x.hasAudio)),false);
   assert.ok(await box.getByRole('button',{name:'回听我的录音'}).isVisible());
  };
  await capture();
  if(width===1440)assert.deepEqual(await p.evaluate(()=>window.srEvents.slice(0,2)),[{start:true,local:true,track:'live'},{stop:true,track:'live'}]);
  assert.equal(await input.inputValue(),"Excuse me, I wanted key, not coffee.");
  assert.equal(await p.evaluate(()=>window.audioRequests.length),0);
  await input.fill("Excuse me, I wanted tea, not coffee.");
  await box.getByRole('button',{name:'用本次录音评分'}).click();
  await box.getByRole('button',{name:'再录一遍'}).waitFor();
  await box.locator('[data-pron-result]').waitFor({state:'visible'});
  assert.match(await box.locator('[data-pron-result]').innerText(),/81 \/ 100[\s\S]*你刚才这样说[\s\S]*I wanted tea[\s\S]*回听这一小段/);
  assert.doesNotMatch(await box.locator('[data-pron-result]').innerText(),/完整度|读得好的地方/);
  assert.match(await box.innerText(),/不判断意思是否答对/);
  assert.equal(await p.locator('[data-audio-id=sentence]').count(),0);
  await p.getByRole('button',{name:'下一步：关键词表达'}).click();
  await p.evaluate(w=>{window.srText='';window.srError=w===390?'network':'';},width);
  await capture(false);
  assert.equal(await input.inputValue(),'');
  if(width===390){
   assert.match(await box.innerText(),/转写连不上/);
   await box.getByRole('button',{name:'安装本机英文转写'}).click();
   assert.match(await box.innerText(),/本机英文转写已安装/);
  }else assert.match(await box.innerText(),/没有识别到本次说的英文/);
  await box.locator('summary').click();
  await input.fill("I would like tea instead of coffee.");
  await p.evaluate(()=>window.GEPronunciation.scoreTranscript());
  assert.equal(await box.locator('[data-pron-result]').isVisible(),false);
  assert.equal(await p.evaluate(()=>window.audioRequests.length),1);
  await p.evaluate(()=>{window.srError="";window.srText="Sorry, I didn't catch your name. Could you say it again?";});
  await capture();
  await input.fill("I would like tea instead of coffee.");
  await box.getByRole('button',{name:'用本次录音评分'}).click();
  assert.match(await box.innerText(),/差别较大/);
  assert.equal(await p.evaluate(()=>window.audioRequests.length),1);
  await input.fill("Sorry, I did'nt catch your name. Could you say it again?");
  await box.getByRole('button',{name:'用本次录音评分'}).click();
  assert.match(await box.innerText(),/「did'nt」改为「didn't」/);
  assert.equal(await p.evaluate(()=>window.audioRequests.length),1);
  await box.getByRole('button',{name:'应用拼写修正并评分'}).click();
  await box.locator('[data-pron-result]').waitFor({state:'visible'});
  assert.deepEqual(await p.evaluate(()=>window.audioRequests.map(x=>x.transcript)),["Excuse me, I wanted tea, not coffee.","Sorry, I didn't catch your name. Could you say it again?"]);
  assert.equal(await p.locator('[data-audio-id=sentence]').count(),0);
  const sampleCue=await box.evaluate(section=>JSON.parse(section.dataset.pronCues)[0]);
  assert.ok(sampleCue);
  await p.evaluate(cue=>{
    window.srText=cue+" and one more thing";
    window.resultWords=window.srText.match(/[a-z0-9]+(?:['’][a-z0-9]+)*/gi).map(text=>({text,prob:.98}));
  },sampleCue);
  await capture();
  await box.getByRole('button',{name:'用本次录音评分'}).click();
  await box.locator('[data-pron-result]').waitFor({state:'visible'});
  assert.equal(await box.locator('.pron-coach-card.keep p').innerText(),sampleCue);
  assert.match(await box.locator('[data-pron-result]').innerText(),/这次用到的提示词/);
  assert.doesNotMatch(await box.locator('[data-pron-result]').innerText(),/你刚才这样说|完整度|读得好的地方/);
  await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
  assert.ok(await p.getByRole('heading',{name:'参考表达'}).isVisible());
  assert.match(await p.locator('.recap-status').innerText(),/中文转英文[\s\S]*发音 81[\s\S]*关键词表达[\s\S]*发音 81/);
  assert.ok(await p.getByRole('button',{name:'回听我的录音'}).isVisible());
  assert.equal(await p.evaluate(()=>Object.values(D.learn.events).some(e=>e.type==='expression'&&e.automatic)),false);
  const opener=p.getByRole('button',{name:'帮我看看怎么说更自然'});
  const initialHistory=await p.evaluate(()=>JSON.stringify(D.learn.events));
  const initialScore=await p.locator('.recap-scores').allTextContents();
  if(width===320){
   assert.equal(await opener.count(),0);
   assert.match(await p.locator('[data-recap-expression-coach]').innerText(),/桌面 Chrome/);
  }else{
   assert.equal(await p.evaluate(()=>window.coachCalls.length),0);
   await opener.click();
   if(width===390){
    await p.getByRole('button',{name:'启用本机模型'}).waitFor();
    assert.equal(await p.evaluate(()=>window.coachCalls.length),0);
    await p.getByRole('button',{name:'启用本机模型'}).click();
   }
   await p.getByRole('button',{name:'收起点评'}).waitFor();
   const box=p.locator('[data-recap-expression-coach]');
   assert.match(await box.innerText(),/Try this in conversation.|本机建议，不计分/);
   const used=await p.evaluate(()=>window.coachCalls);
   assert.equal(used.length,1);
   const data=JSON.parse(used[0].split('\nInput: ').at(-1));
   assert.deepEqual(Object.keys(data),['learnerEnglish']);
   assert.equal(data.learnerEnglish,sampleCue+' and one more thing');
   const scoreAfter=await p.locator('.recap-scores').allTextContents();
   assert.deepEqual(scoreAfter,initialScore);
   assert.equal(await p.evaluate(()=>JSON.stringify(D.learn.events)),initialHistory);
   await p.getByRole('button',{name:'收起点评'}).click();
   assert.equal(await box.locator('.pron-coaching').isVisible(),false);
   await opener.click();
   assert.equal(await p.evaluate(()=>window.coachCalls.length),1);
  }

  assert.deepEqual(errors,[]);
  console.log(width+'px: shared local scoring, correctable recognition, no reference leak, replay, recap, no-speech rejection, unrelated-text rejection and apostrophe retry passed');
  await p.close();
 }}finally{await b.close();fs.rmSync(folder,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
