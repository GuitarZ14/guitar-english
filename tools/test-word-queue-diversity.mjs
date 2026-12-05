import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const b=await browser(),run=b.evaluate;
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8796/';
const keys=['afterwards','otherwise','generally','especially','eventually','unfortunately','essentially','particularly','specifically'];
try {
 await b.call('Network.enable');
 await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(base);
 await run(`afterLogin({uid:'mock-diverse-queue',name:'模拟学员'});
  D=ensureData(initialData());D.wtopic='d';D.wdifficulty='practice';wordKind='word';D.wcount=10;go('today');`);
 assert.deepEqual(await run(`${JSON.stringify(keys)}.map(k=>{const x=ALL().find(y=>kk(y)===k);return [plannedWordGroup(x),wordTrainingDifficulty(x),wordTrainingTopic(x)]})`),keys.map(()=>['adverb','practice',2]));
 assert.deepEqual(await run(`['friendly','lovely','lively','ugly','costly','lonely','weekly'].map(w=>plannedWordGroup({w}))`),Array(7).fill('adjective'));
 assert.equal(await run(`plannedWordGroup({w:'unrecognizedly'})`),'other');
 const seeded=await run(`(()=>{
  const sample=(seed)=>trainingWordQueue('memory',seed).map(x=>[kk(x),plannedWordGroup(x),plannedWordFamily(x),wordTrainingDifficulty(x),wordTrainingTopic(x)]);
  return [sample('same'),sample('same'),...Array.from({length:20},(_,i)=>sample('seed:'+i))];
 })()`);
 assert.deepEqual(seeded[0],seeded[1]);
 assert.ok(new Set(seeded.map(row=>row.map(v=>v[0]).join(','))).size>9);
 for(const row of seeded){
  assert.equal(row.length,10);
  assert.equal(new Set(row.map(v=>v[0])).size,10);
  assert.ok(row.every(v=>v[3]==='practice'&&v[4]&2));
  assert.ok(row.filter(v=>v[1]==='adverb').length<=4,JSON.stringify(row));
  assert.ok(row.some(v=>v[1]==='noun')&&row.some(v=>v[1]==='verb'));
  assert.ok(row.every((v,i)=>i===0||v[2]!==row[i-1][2]));
 }
 const fullRounds=await run(`D.wcount=30;Array.from({length:80},(_,i)=>trainingWordQueue('memory','full:'+i).map(x=>[kk(x),plannedWordGroup(x),plannedWordFamily(x)]))`);
 const full=fullRounds[0],a=full.filter(v=>v[1]==='adverb').length;
 const max=Math.ceil(a/(full.length-a+1));
 for(const round of fullRounds){
  assert.equal(round.length,30,'expanded pool fills the requested round');
  const runs=round.map(v=>v[1]==='adverb'?'A':'N').join('').split(/N+/).map(v=>v.length);
  assert.ok(Math.max(...runs)<=max,`adverb runs ${runs}, theoretical bound ${max}`);
 }
 const due=await run(`D.wcount=10;const old=['otherwise','generally','particularly','appreciate','apologize'];old.forEach((k,i)=>D.W[k]={s:1,t:i+1});trainingWordQueue('memory','due').map(kk)`);
 assert.ok(['otherwise','generally','particularly'].every(k=>due.includes(k)));
 assert.ok(!due.includes('apologize')&&!due.includes('appreciate'));
 await run("startPlannedWords('memory')");
 const ids=await run('ws.ids.slice()');
 await run("go('words');resumeWords()");
 assert.deepEqual(await run('ws.ids.slice()'),ids);
 console.log(`PASS seeded and shuffled; groups/families/filters maintained; max ${max} unavoidable adverbs per run in the full ${full.length}-item pool; due priority and resume preserved`);
} finally {await b.close()}
