import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';

const b=await browser(),run=b.evaluate;
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8765/';
const button=(action,scope='')=>scope+' [data-action="'+action+'"]';
const click=(a,scope)=>run('document.querySelector('+JSON.stringify(button(a,scope))+').click()');
const sample=() => run(`JSON.stringify({w:D.W,h:wh(),events:D.learn.events,flags:D.learn.wordFlags})`);
try{
 await b.call('Network.enable');await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});await b.open(base);
 // Learn actual cards in a fresh isolated browser: 10 new words, 0 due.
 await run('D=ensureData(initialData());D.goal=10;D.wcount=10;go("words");startPlannedWords("memory")');
 assert.equal(await run('ws.ids.length'),10);
 const learned=await run('ws.ids');
 for(let i=0;i<10;i++){await click('word-reveal');await run('document.querySelector("[data-action=word-rate][data-value=known]").click()')}
 assert.equal(await run('wh().n'),10);assert.equal(await run('wdue().length'),0);
 const baseline=await sample();
 for(const width of [1440,390,320]){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:830,deviceScaleFactor:1,mobile:width<=390});
  for(const tab of ['words','review']){
   await run('go('+JSON.stringify(tab)+')');
   const info=await run(`(()=>{var e=document.querySelector('[data-action=review-today-words]');return {v:e?.checkVisibility(),h:e?.offsetHeight,scroll:document.documentElement.scrollWidth,w:innerWidth,text:e?.textContent}})()`);
   assert.ok(info.v&&info.h>=44&&info.scroll<=info.w,JSON.stringify({width,tab,info}));
   assert.equal(info.text,'复习今天学过的词');
  }
 }
 await click('review-today-words','.review-page');
 assert.deepEqual(await run('ws.ids'),learned);
 assert.match(await run('document.querySelector("#view").innerText'),/不会改变掌握状态或下次复习日期/);
 for(let i=0;i<10;i++){
  await click('word-reveal');
  assert.equal(await run('document.querySelectorAll("[data-action=word-rate]").length'),0);
  await click('review-today-next');
 }
 assert.equal(await run('tab'),'review');assert.equal(await run('ws'),null);assert.equal(await sample(),baseline);
 console.log('PASS 10/10, no due: reachable in vocabulary and review at 1440, 390, 320px, exact cards and no state mutation');

 await run('go("today")');await click('word-train');
 assert.match(await run('document.querySelector("#app-dialog").innerText'),/今日新词已学完/);
 await click('review-today-words','#app-dialog');
 assert.equal(await run('document.querySelector("#app-dialog").open'),false);
 assert.equal(await run('ws.recentOnly'),true);await click('word-exit');assert.equal(await sample(),baseline);
 console.log('PASS exhausted daily goal offers immediate review without changing quota');

 await run('go("words");startWords("recall",false,[ALL().find(x=>kk(x)==="chord")]);ws.draft="keeper";go("words");');
 const pending=await run('pendingWords().round.id');
 await click('review-today-words','.vocabulary-page');await click('word-reveal');await click('review-today-next');await click('return-home');
 assert.equal(await run('pendingWords().round.id'),pending);
 assert.equal(await run('pendingWords().round.draft'),'keeper');
 await click('resume-words');assert.equal(await run('ws.draft'),'keeper');
 console.log('PASS unfinished original word round survives immediate review and returning home');
 assert.equal(b.errors.length,0,b.errors.join('\n'));
}finally{await b.close()}
