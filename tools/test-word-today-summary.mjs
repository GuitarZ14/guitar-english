import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';

const b=await browser(),run=b.evaluate;
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8765/';
const click=(action,where='')=>run(`document.querySelector(${JSON.stringify(where+' [data-action="'+action+'"]')}).click()`);
const list=()=>run(`Array.from(document.querySelectorAll('.word-today-list li'),row=>Array.from(row.children,x=>x.textContent))`);
const snapshot=()=>run('JSON.stringify([D.W,D.learn.events,D.learn.wordFlags,wh()])');
const finish=async n=>{
 for(let i=0;i<n;i++){
  await click('word-reveal');
  await run('document.querySelector("[data-action=word-rate][data-value=known]").click()');
 }
};
try {
 await b.call('Network.enable');
 await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(base);
 await run("afterLogin({uid:'mock-today-words',name:'模拟学员'})");
 await run(`D=ensureData(initialData());D.goal=10;D.wcount=10;go('words');
   scheduleWord(ALL().find(x=>kk(x)==='chord'),'known','yesterday');
   D.learn.events.yesterday.day=dateKey(new Date(Date.now()-86400000));
   scheduleWord(ALL().find(x=>kk(x)==='intonation'),'known','keyword');
   D.learn.events.keyword.mode='keyword';
   D.W.chord.t=Date.now()+86400000;D.W.intonation.t=Date.now()+86400000;
   startPlannedWords('memory');`);
 const first=await run('ws.ids');
 assert.equal(first.length,10);
 await finish(first.length);
 assert.equal(await run('tab'),'word-today-summary');
 assert.equal(await run('document.activeElement.textContent'),'今日词表');
 assert.deepEqual(await list(),await run(`(${JSON.stringify(first)}).map(id=>{const x=ALL().find(y=>kk(y)===id);return[x.w,x.z]})`));
 const once=await snapshot();
 await click('word-summary-back');
 await click('word-summary-open','.vocabulary-page');
 assert.equal(await snapshot(),once);
 await click('word-summary-back');
 // A second planned round may mix a repeated due item and new items; the summary only lists the repeat once.
 await run(`var firstToday=${JSON.stringify(first)};D.W[firstToday[0]].t=Date.now()-1;startPlannedWords('memory');`);
 const second=await run('ws.ids');
 assert.ok(second.includes(first[0]));
 assert.ok(second.some(id=>!first.includes(id)));
 await finish(second.length);
 const combined=[...new Set([...first,...second])];
 assert.deepEqual(await list(),await run(`(${JSON.stringify(combined)}).map(id=>{const x=ALL().find(y=>kk(y)===id);return[x.w,x.z]})`));
 assert.equal(await run('wh().r'),1);
 const twice=await snapshot();
 for(const [width,columns] of [[1440,5],[1100,4],[800,3],[390,2],[320,2]]){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:830,deviceScaleFactor:1,mobile:width<=390});
  const layout=await run(`(()=>{
   const cards=[...document.querySelectorAll('.word-today-list li')];
   const firstRow=cards.filter(el=>el.offsetTop===cards[0].offsetTop);
   const firstWord=cards[0].querySelector('strong'),oldText=firstWord.textContent;
   firstWord.textContent='longword'.repeat(12);
   const wraps=firstWord.scrollWidth<=firstWord.clientWidth&&firstWord.offsetHeight>parseFloat(getComputedStyle(firstWord).lineHeight);
   firstWord.textContent=oldText;
   return {columns:firstRow.length,wraps,overflow:document.documentElement.scrollWidth>innerWidth};
  })()`);
  assert.deepEqual(layout,{columns,wraps:true,overflow:false},`grid at ${width}px`);
 }
 await click('word-summary-back');
 await click('review-today-words','.vocabulary-page');
 await finishRecent();
 assert.equal(await run('tab'),'words');
 assert.equal(await snapshot(),twice);
 await run('go("review")');
 await click('word-summary-open','.review-page');
 await click('word-summary-back');
 assert.equal(await run('tab'),'review');
 await run('go("words");startPlannedWords("memory")');
 await click('word-exit');
 assert.equal(await run('tab'),'words');
 assert.equal(await snapshot(),twice);
 await run('wordKind="phrase";startPlannedWords("memory")');
 const phrases=await run('ws.ids');
 assert.ok(phrases.length);
 await finish(phrases.length);
 assert.equal(await run('tab'),'word-today-summary');
 assert.equal((await list()).length,new Set(combined.concat(phrases)).size);
 assert.match(await run('document.querySelector(".word-today-summary .titleline p").textContent'),/条词组或表达/);
 // The harness blocks live auth; only its expected connection notice may be logged.
 assert.deepEqual(b.errors.filter(error=>!error.startsWith('console.error: [guitar-english auth] 暂时连不上账号服务')),[]);
 console.log('PASS daily auto-summary; merged words and meanings; date and keyword exclusion; mobile; re-open, review, and exit preserve stats');
} finally {await b.close()}
async function finishRecent(){
 const n=await run('ws.ids.length');
 for(let i=0;i<n;i++){await click('word-reveal');await click('review-today-next')}
}
