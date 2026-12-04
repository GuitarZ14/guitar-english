const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8786/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
   const issues=[],media=new Set();
   page.on('pageerror',e=>issues.push(String(e)));
   page.on('response',r=>{if(r.ok()&&r.url().endsWith('.mp3'))media.add(r.url())});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base);
   const totals=await page.evaluate(()=>{
    const clean=t=>t.replace(/^(?:Teacher|Student):\s*/i,'').trim(),all=ALL();
    const texts=new Set([...all.map(x=>x.w),...all.flatMap(x=>wordSenses(x).senses.flatMap(s=>s.examples.map(e=>e[0]))),...S.flatMap(s=>keywords(s).map(x=>x[0]))].map(clean));
    return {cards:all.length,missing:[...texts].filter(t=>!Object.hasOwn(HEART_VOCAB_V1,t)&&!Object.hasOwn(HEART_AUDIO_V1,t)).length,sentences:S.length,rate:D.rate};
   });
   assert.deepEqual(totals,{cards:1769,missing:0,sentences:514,rate:.8});
   const train=async key=>page.evaluate(key=>{tab='words';const x=ALL().find(x=>kk(x)===key);startWords('memory',false,[x]);document.querySelector('[data-action="word-reveal"]').click();},key);
   for(const key of ['bass','tritone substitution']){
    await train(key);
    const player=page.locator('[data-audio-id="word-card"] .audio-toggle');
    await player.click();
    await page.waitForFunction(()=>audio.phase==='playing'&&audio.media.src.includes('/heart-vocab-v1/')&&audio.media.duration>0&&audio.media.playbackRate===1);
    await page.evaluate(()=>stopAudio());
   }
   const buttons=page.locator('.example-audio .audio-toggle');
   assert.equal(await buttons.count(),2);
   for(let i=0;i<2;i++){
    await buttons.nth(i).click();
    await page.waitForFunction(()=>audio.phase==='playing'&&audio.media.src.includes('/heart-vocab-v1/')&&audio.media.duration>2);
    const clip=await page.evaluate(()=>audio.media.src);
    assert(media.has(clip));
    await buttons.nth(i).click();
    await page.waitForFunction(()=>audio.phase==='paused'&&audio.media.paused);
    await buttons.nth(i).click();
    await page.waitForFunction(()=>audio.phase==='playing'&&!audio.media.paused);
    if(i===0)await page.waitForFunction(()=>audio.phase==='ended',null,{timeout:15000});
    await page.evaluate(()=>stopAudio());
   }
   // Regression: the six original examples in the teacher's screenshot each have independent Heart playback.
   await train('otherwise');
   const expected=[
    'Save a copy now; otherwise, the next edit may overwrite your only version.',
    'Please confirm the room number; otherwise, we may wait at different doors.',
    'One chord was late in an otherwise steady performance.',
    'The cover was torn, but the book was otherwise in good condition.',
    'I thought the take was complete, but the waveform showed otherwise.',
    'We will use the small room unless the organiser tells us otherwise.'
   ];
   const rows=page.locator('.word-sense-guide .example-audio');
   assert.deepEqual(await rows.evaluateAll(els=>els.map(el=>el.dataset.audioText)),expected);
   assert.equal(await rows.count(),6);
   for(let i=0;i<expected.length;i++){
    const path=await page.evaluate(t=>'/audio/heart-vocab-v1/'+HEART_VOCAB_V1[t]+'.mp3',expected[i]);
    await rows.nth(i).locator('.audio-toggle').click();
    await page.waitForFunction(p=>audio.phase==='playing'&&audio.usingMedia&&audio.media.src.endsWith(p),path);
    assert.ok(await page.evaluate(()=>audio.media.duration>1));
    await page.evaluate(()=>stopAudio());
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(issues,[]);
   await page.close();
   console.log(width+' PASS: vocabulary, phrase and both examples, 0.8× baseline, pause/resume, no layout overflow');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
