'use strict';
const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8792/';
const path='audio/heart-vocab-v1/3ce3edf8e731ad2f.mp3';
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block',hasTouch:width<500}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const local={localService:true,lang:'en-US',name:'Fixture local English'};
   const remote={localService:false,lang:'en-US',name:'Fixture external English'};
   window.spoken=[];
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:function(t){this.text=t},configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[remote,local],cancel(){},speak(u){
    window.spoken.push({text:u.text,rate:u.rate,local:u.voice?.localService});
    u.onstart?.();setTimeout(()=>u.onend?.(),10);
   }},configurable:true});
  });
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>afterLogin({uid:'mock-tip-user',name:'模拟学员'}));
  const card=async head=>{
   await p.evaluate(word=>{D=ensureData(initialData());go('words');startWords('memory',false,[ALL().find(x=>kk(x)===word)]);},head);
   await p.locator('[data-action=word-reveal]').click();
  };
  await card('articulation');
  const target=p.getByRole('button',{name:'staccato，查看释义'}).first();
  await target.scrollIntoViewIfNeeded();
  if(width===1440) await target.hover(); else await target.tap();
  const pop=p.getByRole('dialog',{name:'staccato'});
  assert.match(await pop.innerText(),/stəˈkɑtoʊ/);assert.match(await pop.innerText(),/断奏/);
  assert.match(await pop.innerText(),/美式示范/);
  await p.evaluate(()=>{window.countBefore=Object.keys(D.learn.events).length;});
  const res=p.waitForResponse(r=>r.url().includes(path)&&r.ok());
  await pop.getByRole('button',{name:/播放.*staccato/}).click();
  assert.equal((await res).ok(),true);
  await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
  assert.equal(await p.evaluate(()=>audio.source.localVoiceOnly),true);
  await p.keyboard.press('Escape');assert.equal(await pop.isVisible(),false);
  assert.equal(await p.evaluate(()=>Object.keys(D.learn.events).length===window.countBefore),true);
  await card('generally');
  await p.getByRole('button',{name:'tuning check，查看释义'}).click();
  const phrase=p.getByRole('dialog',{name:'tuning check'});
  assert.match(await phrase.innerText(),/调音检查/);
  assert.match(await phrase.innerText(),/设备朗读/);
  assert.equal(await phrase.locator('.word-tip-ipa').count(),1);
  await phrase.getByRole('button',{name:/播放.*tuning check/}).click();
  assert.deepEqual(await p.evaluate(()=>window.spoken.at(-1)),{text:'tuning check',rate:.8,local:true});
  assert.equal(await phrase.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}),true);
  await phrase.getByRole('button',{name:'关闭释义'}).click();assert.equal(await phrase.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log(width+'px: glossary IPA, exact staccato recording, local speech fallback, close and viewport PASS');
  await p.close();
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
