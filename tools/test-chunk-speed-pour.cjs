'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'chunk-speed-fixture',name:'模拟学员'});
   D=ensureData(initialData());D.rate=.7;
   const i=TEACHING_BANK.findIndex(x=>x.spoken.includes('supposed to pour this afternoon'));
   if(i<0)throw Error('Missing sentence');
   beginSession([i]);stage('chunks');
   // Replace only runtime playback in the fixture, not route selection.
   window.audioProbe=[];
   window.playHeartClip=(source,clip,directory)=>audioProbe.push({id:source.id,clip,directory,rate:D.rate});
   window.playSystemSpeech=source=>audioProbe.push({id:source.id,rate:D.rate});
   function stage(k){ses.stage=k;step()}
  });
  const slider=p.locator('#keyword-rate-input');
  assert.equal(await slider.count(),1);assert.equal(await slider.inputValue(),'0.7');
  assert.equal(await slider.getAttribute('step'),'0.1');
  assert.equal(await p.locator('.chunk-main .audio-rate,.chunk-side .audio-rate').count(),0);
  assert.equal(await p.locator('.chunk-main .audio-loop,.chunk-side .audio-loop').count(),4);
  const geom=await slider.evaluate(e=>{
   const dock=e.closest('.return-home-bar'),r=e.getBoundingClientRect(),d=dock.getBoundingClientRect();
   return {inside:r.right<=d.right&&r.left>=d.left,sticky:getComputedStyle(dock).position,overflow:document.documentElement.scrollWidth>innerWidth}
  });
  assert.deepEqual(geom,{inside:true,sticky:'sticky',overflow:false});
  await slider.focus();await slider.press('ArrowRight');assert.equal(await slider.inputValue(),'0.8');
  for(const id of ['chunk:0','chunk-original','chunk-sequence'])await p.locator('[data-audio-id="'+id+'"] .audio-toggle').click();
  assert.deepEqual((await p.evaluate(()=>audioProbe)).map(x=>[x.id,x.rate]),[['chunk:0',.8],['chunk-original',.8],['chunk-sequence',.8]]);
  await p.getByRole('button',{name:'pour，查看释义',exact:true}).click();
  const tip=p.locator('.word-tooltip');await tip.waitFor();
  assert.match(await tip.innerText(),/\/pɔː\/.*\/pɔːr\//s);
  for(const locale of ['en-GB','en-US']){
   await tip.locator('[data-audio-locale="'+locale+'"] .audio-toggle').click();
  }
  const probe=(await p.evaluate(()=>audioProbe)).slice(-2).map(x=>[x.directory,x.clip,x.rate]);
  assert.deepEqual(probe,[['british-vocab-v1','a9fe92b2ee2a07cc',.8],['heart-vocab-v1','a9ec8b71fbec9aa8',.8]]);
  for(const [dir,clip] of probe)assert.ok((await p.request.get(new URL('audio/'+dir+'/'+clip+'.mp3',url).href)).ok());
  await p.evaluate(()=>{ses.stage='keywords';step()});
  assert.equal(await slider.inputValue(),'0.8');
  assert.deepEqual(errors,[]);
  console.log(width+'px: shared speed, keyword carryover, individual/full/sequential plays, UK/US pour passed');
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
