import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const b=await browser(),run=b.evaluate;
try{
 await b.call('Network.enable');await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(process.env.GE_TEST_URL);
 await run(`afterLogin({uid:'mock-word-kinds',name:'模拟学员'})`);
 const classification=await run(`Object.fromEntries(["slowly","pick up","out of tune","as long as","chord","time signature","could you speak more slowly","any plans for the weekend","consistency is more important than speed"].map(k=>[k,wordEntryKind(ALL().find(x=>kk(x)===k))]))`);
 assert.deepEqual(Object.values(classification),['word','phrase','phrase','phrase','word','phrase','expression','expression','expression']);
 const counts=await run(`ALL().reduce((a,x)=>(a[wordEntryKind(x)]++,a),{word:0,phrase:0,expression:0})`);
 assert.equal(counts.word+counts.phrase+counts.expression,4201);assert.equal(counts.word,3000);assert.equal(counts.phrase,634);
 for(const width of [1440,390,320]){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
  await run('ses=null;ws=null;D=ensureData(initialData());clearWordPause();wordKind="word";D.wtopic="mix";D.wdifficulty="beginner";D.goal=20;go("today")');
  assert.ok(await run(`[...document.querySelectorAll(".home-page [data-action=word-kind]")].every(x=>x.offsetHeight>=44&&x.checkVisibility())&&document.documentElement.scrollWidth<=innerWidth`));
  assert.ok(await run(`(()=>{const a=document.querySelectorAll(".training-tile");return innerWidth<821||a[0].offsetHeight===a[1].offsetHeight})()`));
  await run('document.querySelector(".home-page [data-action=word-train]").click()');
  assert.ok(await run(`ws.ids.every(k=>wordEntryKind(ALL().find(x=>kk(x)===k))==="word")`));
  await run('ws=null;go("today");document.querySelector(".home-page [data-action=word-kind][data-value=phrase]").click()');
  assert.match(await run('document.querySelector(".home-page [data-action=word-train]").textContent'),/固定词组/);
  assert.ok(await run('!!document.querySelector(".home-page select[aria-label=词组主题]")'));
  await run('D.W["pick up"]={s:1,t:1};D.W["could you speak more slowly"]={s:2,t:1};toggleFavorite("w:could you speak more slowly");document.querySelector(".home-page [data-action=word-train]").click()');
  assert.ok(await run(`ws.ids.includes('pick up')`));
  assert.ok(await run(`ws.ids.every(k=>wordEntryKind(ALL().find(x=>kk(x)===k))==="phrase")`));
  assert.match(await run('document.querySelector(".word-training h1").textContent'),/词组记忆/);
  await run('go("today");document.querySelector(".home-page [data-action=word-kind][data-value=word]").click();document.querySelector(".home-page [data-action=resume-words]").click()');
  assert.equal(await run('ws.kind'),'phrase');
  await run('go("bank");document.querySelector("[data-action=bank-content][data-value=expressions]").click();bankSearch="Could you speak more slowly";bank()');
  assert.match(await run('document.querySelector(".bank-page").innerText'),/Could you speak more slowly/);
  assert.equal(await run('document.querySelector(".bank-page [data-action=favorite]").getAttribute("aria-pressed")'),'true');
  assert.equal(await run('D.W["could you speak more slowly"].s'),2);
  await run('bankSearch="";document.querySelector("[data-action=bank-content][data-value=lessons]").click()');
  assert.match(await run('document.querySelector(".bank-page").innerText'),/共 514 句/);
 }
 const coverage=await run(`["word","phrase"].map(kind=>[kind,["mix","g","d"].map(topic=>["beginner","intermediate","practice"].map(level=>{wordKind=kind;D.wtopic=topic;D.wdifficulty=level;return trainingWordQueue("memory").length}))])`);
 assert.ok(coverage.every(([k,x])=>x.every(xs=>xs.every(n=>n>0))),JSON.stringify(coverage));
 assert.deepEqual(b.errors.filter(e=>!e.startsWith('console.error: [guitar-english auth] 暂时连不上账号服务')),[]);console.log(JSON.stringify({counts,coverage}));
}finally{await b.close()}
