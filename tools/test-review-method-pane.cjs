'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,1180,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'review-pane-fixture',name:'模拟学员'});
   D=ensureData(initialData());D.wdifficulty='beginner';D.wtopic='d';D.wcount=10;D.wtravel=false;
   go('review');
  });
  const left=p.locator('.review-main'),pane=p.locator('#review-method-pane'),open=p.getByRole('button',{name:'选择练法',exact:true});
  const reviewMore=left.locator('.review-more');
  if(await reviewMore.count())await reviewMore.locator('summary').click();
  assert.equal(await pane.count(),0);
  const leftWide=await left.evaluate(e=>e.getBoundingClientRect().width);
  await open.click();
  assert.equal(await open.getAttribute('aria-expanded'),'true');
  assert.equal(await p.getByRole('heading',{name:'复习中心',exact:true}).count(),1);
  assert.deepEqual(await pane.locator('.catalog-options strong').allTextContents(),['单词记忆','主动回忆','单词听力','情境应用']);
  const coords=await pane.evaluate(el=>{
   const r=el.getBoundingClientRect(),l=document.querySelector('.review-main').getBoundingClientRect();
   return {side:r.left>l.right,below:r.top>=l.bottom,leftWidth:l.width,horizontalOverflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.equal(coords.horizontalOverflow,false);
  assert.equal(coords.side,width>=1100);
  assert.equal(coords.below,width<1100);
  if(width>=1100)assert.ok(coords.leftWidth<leftWide);
  if(await reviewMore.count())assert.equal(await reviewMore.evaluate(e=>e.open),true);
  await pane.getByRole('combobox',{name:'本轮词量',exact:true}).selectOption('20');
  assert.equal(await pane.getByRole('combobox',{name:'本轮词量',exact:true}).inputValue(),'20');
  await pane.getByRole('button',{name:'固定词组',exact:true}).click();
  await pane.getByRole('combobox',{name:'本轮词组量',exact:true}).waitFor();
  await pane.getByRole('button',{name:'单词',exact:true}).click();
  await p.keyboard.press('Escape');
  assert.equal(await pane.count(),0);
  assert.equal(await open.evaluate(e=>e===document.activeElement),true);
  assert.equal(await open.getAttribute('aria-expanded'),'false');
  await open.click();
  await pane.getByRole('button',{name:/单词记忆/}).click();
  assert.equal(await p.locator('.word-training').count(),1);
  assert.deepEqual(await p.evaluate(()=>[ws.mode,ws.requestedCount,wordsFromReview]),['memory',20,true]);
  await p.getByRole('button',{name:'返回复习中心',exact:true}).click();
  assert.equal(await pane.count(),1);
  assert.ok(await pane.getByRole('button',{name:'继续单词练习',exact:true}).isVisible());
  assert.deepEqual(errors,[]);
  console.log(width+'px: review stays visible, responsive settings pane, persisted settings, close and resume passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
