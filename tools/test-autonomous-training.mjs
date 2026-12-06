import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const b=await browser(), run=b.evaluate;
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8796/';
try {
 await b.call('Network.enable');
 await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(base);
 await run(`D=ensureData(initialData());UID='fixture';activeOwner='account:fixture';authGateMode='active';showStudyApp(true);go('today')`);
 const click=selector=>run(`document.querySelector(${JSON.stringify(selector)}).click()`);
 await click('#tabs [data-t=study]');
 assert.deepEqual(await run(`[document.querySelector('main h1').textContent,[...document.querySelectorAll('.study-options strong')].map(x=>x.textContent)]`),['自主训练',['吉他课堂情景','专项训练','收藏单词','收藏句子']]);
 await click('.study-options [data-t=scenarios]');
 assert.equal(await run("document.querySelector('main h1').textContent"),'模拟外教吉他课');
 await click('#tabs [data-t=study]');
 await click('.study-options [data-t=special]');
 assert.equal(await run("document.querySelector('main h1').textContent"),'专项训练');
 await run("go('today');beginSession([0,1,2]);ses.i=1;enterItem();checkpoint();go('study')");
 assert.equal(await run("!!document.querySelector('main [data-action=resume]')"),false);
 await click('#tabs [data-t=today]');
 assert.equal(await run("document.querySelector('main [data-action=resume]').textContent"),'继续句子训练');
 await click('main [data-action=resume]');
 assert.equal(await run('ses.i'),1);
 for(const [label,forced] of [['独立盲听验收','blind'],['主动表达专项','expression'],['薄弱句子专项',null]]){
   await run(`go('today');beginSession([0,1,2],${JSON.stringify(label)},${JSON.stringify(forced)});ses.i=1;enterItem();checkpoint();go('today')`);
   assert.equal(await run("!!document.querySelector('main [data-action=resume]')"),false);
   await click('#tabs [data-t=study]');
   assert.ok(await run("document.querySelector('main').textContent.includes("+JSON.stringify(label)+")"));
   assert.equal(await run("!!document.querySelector('main [data-action=start]')"),false);
   await click('main [data-action=resume]');
   assert.deepEqual(await run('[ses.label,ses.i,ses.forced]'),[label,1,forced]);
 }
 await run("go('today');clearWordPause();D.wcount=10;go('today')");
 await click('main [data-action=word-train]');
 const wordQueue=await run("ws.ids.slice()");
 await click('#tabs [data-t=today]');
 assert.equal(await run("!!document.querySelector('.home-page [data-action=words], .home-page [data-t=review], .home-page .home-review .linkcard')"),false);
 assert.ok(await run("document.querySelector('.home-page .home-review').textContent.includes('累计学习天数')"));
 await click('#tabs [data-t=review]');
 assert.equal(await run("document.querySelector('main h1').textContent"),'复习中心');
 await click('.review-word-tools [data-action=review-method-toggle]');
 assert.equal(await run("document.querySelector('main h1').textContent"),'复习中心');
 assert.equal(await run("document.querySelector('.review-method-pane h2').textContent"),'选择练法');
 assert.deepEqual(await run("[...document.querySelectorAll('.review-method-pane .catalog-options strong')].map(x=>x.textContent)"),['单词记忆','主动回忆','单词听力','情境应用']);
 await click('main [data-action=resume-words]');
 assert.deepEqual(await run("ws.ids"),wordQueue);
 await click('#tabs [data-t=study]');
 assert.equal(await run("document.querySelector('.study-bank-mobile').checkVisibility()"),false);
 for(const width of [1440,768,390,320]){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<=390});
  if(width<=390){
   assert.ok(await run(`(()=>{const n=document.querySelector('.foot [data-t=study]');return n.checkVisibility()&&n.textContent.trim()==='自主训练'&&n.scrollWidth<=n.clientWidth})()`));
   await click('main [data-action=bank]');
   assert.equal(await run("document.querySelector('main h1').textContent"),'句库');
   await click('.foot [data-t=study]');
  }
  assert.ok(await run('document.documentElement.scrollWidth<=innerWidth'));
 }
 console.log('PASS: autonomous training navigation, mobile bank, daily and specialist resume, and paused word practice routes');
} finally {await b.close()}
