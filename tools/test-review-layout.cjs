'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,768,390,320]){
  const p=await b.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'review-layout-fixture',name:'模拟学员'});D=ensureData(initialData());
   const a=ALL().filter(x=>wordEntryKind(x)==='word');window.todayKey=kk(a[10]);window.dueKey=kk(a[11]);
   D.W[todayKey]={s:1,t:Date.now()+86400000};D.W[dueKey]={s:1,t:Date.now()-5000};
   D.learn.events['fixture-new']={type:'word',word:todayKey,day:td(),isNew:true,at:Date.now()};
   D.box[0]={b:1,due:td()};go('review');
  });
  const primary=p.locator('.review-primary .linkcard');
  assert.deepEqual(await primary.locator('strong').allTextContents(),['句子复习','单词复习']);
  assert.deepEqual(await primary.locator('.smalltext').allTextContents(),['待复习 1 句','待复习 1 词']);
  const sizes=await primary.evaluateAll(([a,b])=>{
   const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
   return {same:Math.abs(x.width-y.width)<1&&Math.abs(x.height-y.height)<1,lateral:x.right<y.left&&Math.abs(x.top-y.top)<1,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.deepEqual(sizes,{same:true,lateral:true,overflow:false});
  const shortcut=p.getByRole('group',{name:'今日巩固'});
  assert.ok(await shortcut.isVisible());
  assert.ok(await shortcut.evaluate(e=>e.getBoundingClientRect().height<document.querySelector('.review-primary .linkcard').getBoundingClientRect().height));
  assert.deepEqual(await p.locator('.review-secondary strong').allTextContents(),['我的错题','我的收藏']);
  await shortcut.getByRole('button',{name:'复习今天学过的词'}).click();
  assert.equal(await p.evaluate(()=>ws.recentOnly&&ws.ids.join()===todayKey),true);
  await p.getByRole('button',{name:'返回复习中心',exact:true}).click();
  await p.getByRole('button',{name:/单词复习/}).click();
  assert.equal(await p.evaluate(()=>!ws.recentOnly&&ws.ids.join()===dueKey),true);
  await p.getByRole('button',{name:'返回复习中心',exact:true}).click();
  await p.getByRole('button',{name:/句子复习/}).click();
  assert.equal(await p.evaluate(()=>ses.ids.join()==='0'),true);
  await p.getByRole('button',{name:'返回复习中心',exact:true}).click();
  await p.evaluate(()=>{D.W={};D.box={};D.learn.events={};go('review')});
  assert.deepEqual(await primary.locator('.smalltext').allTextContents(),['待复习 0 句','待复习 0 词']);
  assert.equal(await shortcut.count(),0);
  assert.deepEqual(errors,[]);
  console.log(width+'px: equal review tiles, compact today shortcut, separate due queues and return routes passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
