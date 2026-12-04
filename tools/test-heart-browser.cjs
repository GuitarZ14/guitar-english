const assert = require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8761/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
 for(const width of [1440, 390]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  let mediaRequests=0;
  page.on('response',r=>{if(r.url().endsWith('.mp3')&&r.ok())mediaRequests++});
  await page.goto(base);
  await page.evaluate(()=>{
   const hook=document.createElement('div');hook.id='voice-test';document.body.prepend(hook);
   hook.innerHTML=audioUI({id:'heart-test',text:TEACHING_BANK[0].spoken,label:'整句示范',proof:false});
   window.testFinished=0;
  });
  const root=page.locator('#voice-test');
  const player=root.locator('.audio-player'),button=root.locator('.audio-toggle');
  await button.click();
  await page.waitForFunction(()=>audio.phase==='playing'&&audio.usingMedia);
  assert.deepEqual(await page.evaluate(()=>[D.rate,audio.media.playbackRate,audio.media.preservesPitch]),[.8,1,true]);
  assert.ok(await page.evaluate(()=>audio.media.duration>.5));
  await button.click();
  await page.waitForFunction(()=>audio.phase==='paused'&&audio.media.paused);
  const paused=await page.evaluate(()=>audio.media.currentTime);
  await page.waitForTimeout(300);
  assert.ok(Math.abs(paused-await page.evaluate(()=>audio.media.currentTime))<.15);
  await button.click();
  await page.waitForFunction(()=>audio.phase==='playing'&&!audio.media.paused);
  await page.waitForFunction(()=>audio.phase==='ended',{},{timeout:15000});
  assert.equal(await player.getAttribute('data-phase'),'ended');
  await button.click();
  await page.waitForFunction(()=>audio.phase==='playing'&&audio.media.currentTime<1.5);
  await page.evaluate(()=>setSpeed(1));
  await page.waitForFunction(()=>audio.phase==='playing'&&audio.media.playbackRate===1.25);
  await page.evaluate(()=>stopAudio());
  await page.waitForFunction(()=>audio.media.paused&&audio.phase==='idle');
  assert.ok(mediaRequests>=1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{
   D.rate=.8;beginSession([0],'Heart acceptance');ses.stage='speaking';itemState().speakingMode='shadow';step();
  });
  const shadow=page.locator('[data-audio-id="sentence"]').getByRole('button',{name:'播放整句示范',exact:true});
  await shadow.click();
  await page.waitForFunction(()=>audio.usingMedia&&audio.phase==='playing');
  await page.waitForFunction(()=>audio.phase==='ended',{},{timeout:15000});
  assert.equal(await page.evaluate(()=>itemState().heard[ses.mode]),true);
  if(process.env.GE_HEART_FULL==='1'){
   const id=await page.evaluate(()=>TEACHING_BANK.findIndex(d=>d.c.length===2));
   await page.evaluate(id=>{beginSession([id],'Heart chunks');ses.stage='chunks';step()},id);
   await page.locator('[data-audio-id="chunk-sequence"] .audio-toggle').click();
   await page.waitForFunction(()=>audio.phase==='playing'&&audio.usingMedia&&audio.current===0);
   await page.waitForFunction(()=>audio.phase==='playing'&&audio.usingMedia&&audio.current===1,{},{timeout:15000});
   await page.waitForFunction(()=>audio.phase==='ended',{},{timeout:15000});
  }
  await page.close();
  console.log(width+' PASS: Heart MP3, 0.8 baseline, pause/resume, ended, replay, speed and actual shadow practice');
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
