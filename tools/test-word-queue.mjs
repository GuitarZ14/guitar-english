import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const b=await browser(),run=b.evaluate;
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8796/';
const reset='D=ensureData(initialData());activeOwner="guest";wordKind="word";ses=null;ws=null;D.wdifficulty="beginner";';
try{
 await b.call('Network.enable');await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});await b.open(base);
 assert.deepEqual(await run(`[...beginnerWordContent,...beginnerWordSupport].filter(k=>!ALL().some(x=>kk(x)===k&&wordEntryKind(x)==='word'))`),[]);
 for(const theme of ['mix','g','d']){
  for(const mode of ['memory','recall','listening','context']){
   const samples=await run(reset+`D.wtopic=${JSON.stringify(theme)};D.wcount=10;
     Array.from({length:16},()=>trainingWordQueue(${JSON.stringify(mode)}).map(x=>({
       k:kk(x),p:beginnerWordPriority(x),theme:wordTrainingTopic(x),kind:wordEntryKind(x),ex:!!wordExample(x)
     })))`);
   const keys=new Set();
   for(const row of samples){
     assert.equal(row.length,10,theme+' '+mode);
     assert.equal(new Set(row.map(x=>x.k)).size,10);
     assert.ok(row.filter(x=>x.p===0).length>=8,JSON.stringify(row));
     for(const x of row){assert.equal(x.kind,'word');if(theme!=='mix')assert.ok(x.theme&(theme==='g'?1:2));if(mode==='context')assert.ok(x.ex)}
     keys.add(row.map(x=>x.k).join(','));
   }
   assert.ok(keys.size>1);
  }
 }
 const reviews=await run(reset+`const keys=['and','but','chord','pitch','routine','tone','confused','accuracy'];
   keys.forEach((k,i)=>{D.W[k]={s:1,t:i+1}});
   ({keys,rounds:Array.from({length:8},()=>{startWords('memory',true);return ws.ids.slice()})})`);
 for(const row of reviews.rounds)assert.deepEqual(row.slice().sort(),reviews.keys.slice().sort());
 assert.ok(new Set(reviews.rounds.map(x=>x.join(','))).size>1);
 const counts=await run(reset+`['mix','g','d'].map(t=>{D.wtopic=t;D.wcount=30;const q=trainingWordQueue('memory');return [t,q.length,q.filter(x=>beginnerWordPriority(x)===0).length]})`);
 assert.ok(counts.every(([,n,content])=>n===30&&content>=21),JSON.stringify(counts));
 const queued=await run(reset+`D.wtopic='d';D.wcount=10;
    const filler=ALL().filter(x=>wordTrainingDifficulty(x)==='beginner'&&wordEntryKind(x)==='word'&&(wordTrainingTopic(x)&2)&&beginnerWordPriority(x)===2);
    filler.forEach((x,i)=>{D.W[kk(x)]={s:1,t:i+1}});
    ({review:wdue().map(kk),queue:trainingWordQueue('memory').map(x=>[kk(x),!!D.W[kk(x)]])})`);
 assert.ok(queued.review.includes('and'));assert.ok(queued.review.length>=10);
 assert.equal(queued.queue.length,10);
 assert.ok(queued.queue.filter(x=>!x[1]).length>=7);
 const cap=await run(reset+`D.wtopic='d';D.wcount=10;D.goal=10;D.wh[td()]={n:9,r:0};D.W.and={s:1,t:1};D.W.but={s:1,t:2};trainingWordQueue('memory').map(kk)`);
 assert.equal(cap.length,3);assert.ok(cap.includes('and')&&cap.includes('but'));
 await run(reset+`UID='fixture';activeOwner='account:fixture';authGateMode='active';showStudyApp(true);clearWordPause();D.wcount=10;go('today');document.querySelector('.home-page [data-action="word-train"]').click()`);
 const first=await run('ws.ids.slice()');assert.equal(first.length,10);
 for(const width of [1440,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:width<=390});
   assert.ok(await run('document.querySelector(".word-training h1").checkVisibility()&&document.documentElement.scrollWidth<=innerWidth'));
 }
 await run('go("today");document.querySelector(".home-page [data-action=resume-words]").click()');
 assert.deepEqual(await run('ws.ids'),first);
 console.log('PASS: nine study filters and listening mode; varied order, beginner mix, due words, quota, resume and layouts',JSON.stringify(counts));
}finally{await b.close()}
