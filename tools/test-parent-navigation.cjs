'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:800},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);await p.evaluate(()=>{
   afterLogin({uid:'parent-nav-fixture',name:'模拟学员'});D=ensureData(initialData());D.box[0]={b:1,due:td()};
  });
  const back=p.locator('#view .return-home-bar > button');
  for(const root of ['today','study','review','bank','progress','profile']){
   await p.evaluate(t=>go(t),root);assert.equal(await back.count(),0,root);
  }
  await p.evaluate(()=>go('review'));
  assert.doesNotMatch(await p.locator('#view').innerText(),/复习主题|单词专项练法|选择练法/);
  await p.getByRole('button',{name:/我的错题/}).click();
  assert.equal(await back.innerText(),'返回复习中心');await back.click();
  assert.equal(await p.evaluate(()=>tab),'review');
  const edges=[
   ['review','favorites','返回复习中心'],['study','special','返回自主训练'],
   ['study','scenarios','返回自主训练'],['special','scenarios','返回专项训练'],
   ['study','study-favorite-words','返回自主训练'],['study','study-favorite-sentences','返回自主训练'],
   ['today','plan','返回首页'],['progress','plan','返回学习进度'],
   ['profile','settings','返回我的'],['profile','friends','返回我的'],['profile','about','返回我的'],['profile','data','返回我的'],
   ['review','words','返回复习中心'],['today','words','返回首页'],['today','setup','返回首页']
  ];
  for(const [from,dest,label] of edges){
   await p.evaluate(([a,c])=>{go(a);go(c)},[from,dest]);assert.equal(await back.count(),1,dest);
   assert.equal((await back.innerText()).trim(),label,dest);await back.click();assert.equal(await p.evaluate(()=>tab),from,dest);
  }
  for(const [from,label] of [['review','返回复习中心'],['bank','返回句库'],['mistakes','返回我的错题'],['favorites','返回我的收藏'],['special','返回专项训练']]){
   await p.evaluate(x=>{go(x);beginSession([0],'单句学习')},from);
   assert.equal(await back.innerText(),label);
   await p.evaluate(()=>{go('today');resume()});assert.equal(await back.innerText(),label);
   await p.evaluate(()=>done());assert.equal(await back.innerText(),label);
   await back.click();assert.equal(await p.evaluate(()=>tab),from);
  }
  await p.evaluate(()=>{go('review');openWordTodaySummary()});assert.equal(await back.innerText(),'返回复习中心');await back.click();
  await p.evaluate(()=>{go('review');startWords('memory',false,ALL().slice(0,1))});assert.equal(await back.innerText(),'返回复习中心');await back.click();
  await p.evaluate(()=>{go('mistakes');startWords('memory',false,ALL().slice(0,1))});assert.equal(await back.innerText(),'返回我的错题');await back.click();
  assert.equal(await p.evaluate(()=>tab),'mistakes');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(width+'px: six roots unchanged, child exits, two removed panels, training resume and summaries passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
