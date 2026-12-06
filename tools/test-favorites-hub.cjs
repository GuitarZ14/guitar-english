'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,768,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  const original=await p.evaluate(()=>{
   afterLogin({uid:'favorites-hub-fixture',name:'模拟学员'});D=ensureData(initialData());
   D.learn.favorites={
    's:0':{value:true,at:1},
    'w:fixture lookup':{value:true,lookup:'短语注释',at:2},
    ['w:'+kk(ALL()[0])]:{value:true,at:3},
    [exampleKey('An example you saved.')]:{value:true,at:4,example:{en:'An example you saved.',zh:'收藏的例句',source:'例句来源'}},
    [exampleKey('A tutor line.')]:{value:true,at:5,example:{en:'A tutor line.',zh:'外教情景句',source:'外教情景'}},
    'w:previously-unstarred':{value:false,at:6}
   };
   const before=JSON.stringify(D.learn.favorites);save();go('study');return before;
  });
  assert.deepEqual(await p.locator('.study-options strong').allTextContents(),['吉他课堂情景','专项训练']);
  await p.evaluate(()=>go('review'));
  await p.getByRole('button',{name:'我的收藏',exact:true}).click();
  const search=p.getByRole('searchbox',{name:'搜索收藏'}),results=p.locator('#favorite-results'),back=p.locator('#view .return-home-bar button');
  assert.equal(await back.innerText(),'返回复习中心');
  assert.equal(await p.evaluate(()=>document.querySelector('[data-t=review]').getAttribute('aria-selected')),'true');
  assert.equal(await results.locator('article').count(),3);
  assert.match(await results.innerText(),/例句来源/);assert.match(await results.innerText(),/外教情景/);
  await search.fill('收藏的例句');assert.equal(await results.locator('article').count(),1);
  assert.equal(await p.getByRole('button',{name:'练习句库原句'}).count(),0);
  await search.fill('');
  await p.getByRole('button',{name:'练习句库原句'}).click();
  assert.deepEqual(await p.evaluate(()=>ses.ids),[0]);assert.equal(await back.innerText(),'返回我的收藏');
  await back.click();assert.equal(await p.evaluate(()=>tab),'favorites');
  await p.getByRole('button',{name:'单词 2',exact:true}).click();
  assert.equal(await results.locator('article').count(),2);
  await search.fill('短语注释');
  assert.equal(await results.locator('article').count(),1);assert.match(await results.innerText(),/fixture lookup/);
  const stats=await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events]));
  await p.getByRole('button',{name:'开始复习单词'}).click();
  assert.deepEqual(await p.evaluate(()=>ws.ids),['fixture lookup']);assert.equal(await back.innerText(),'返回我的收藏');
  await p.getByRole('button',{name:'显示答案'}).click();
  await p.getByRole('button',{name:'完成复习'}).click();
  assert.equal(await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events])),stats);
  assert.equal(await p.evaluate(()=>JSON.stringify(D.learn.favorites)),original);
  assert.equal(await search.inputValue(),'短语注释');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.reload();await p.evaluate(()=>{afterLogin({uid:'favorites-hub-fixture',name:'模拟学员'});go('study-favorite-words')});
  assert.equal(await p.evaluate(()=>tab),'favorites');assert.match(await results.innerText(),/fixture lookup/);
  await results.locator('article').filter({hasText:'fixture lookup'}).getByRole('button',{name:'取消收藏'}).click();
  assert.equal(await p.getByRole('button',{name:'单词 1',exact:true}).count(),1);
  await p.evaluate(()=>go('study-favorite-sentences'));assert.equal(await back.innerText(),'返回复习中心');
  await results.locator('article').filter({hasText:'A tutor line.'}).getByRole('button',{name:'取消收藏这句'}).click();
  assert.equal(await p.getByRole('button',{name:'句子 2',exact:true}).count(),1);
  assert.deepEqual(errors,[]);console.log(width+'px: one hub, 3 sentence sources, both searches, practice, reload, legacy returns and unstar passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
