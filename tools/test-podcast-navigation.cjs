'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{for(const width of [1440,900,390,320]){
  const p=await b.newPage({viewport:{width,height:830},timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);await p.evaluate(()=>afterLogin({uid:'podcast-nav-fixture',name:'导航本地验收'}));
  const homeCard=p.getByRole('button',{name:/5 分钟英语播客/});
  await homeCard.waitFor();
  const nav=p.locator('#tabs [data-t=podcast]');
  if(width>700){
   assert.equal(await nav.isVisible(),true);
   assert.deepEqual(await nav.evaluate(el=>[el.previousElementSibling.textContent.trim(),el.textContent.trim(),el.nextElementSibling.textContent.trim()]),['复习中心','英语播客','词句库']);
   await nav.click();
   await p.getByRole('heading',{name:'5 分钟英语播客'}).waitFor();
   assert.equal(await nav.getAttribute('aria-selected'),'true');
   assert.equal(await p.locator('#tabs [data-t=today]').getAttribute('aria-selected'),'false');
   assert.equal(await p.locator('#podcast-audio').evaluate(a=>a.paused),true);
   await p.getByRole('button',{name:'返回首页'}).click();
   await homeCard.waitFor();
   assert.equal(await nav.getAttribute('aria-selected'),'false');
  }else{
   assert.equal(await nav.isVisible(),false);
   await homeCard.click();
   await p.getByRole('heading',{name:'5 分钟英语播客'}).waitFor();
   assert.equal(await p.locator('.foot [data-t=today]').getAttribute('aria-selected'),'true');
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log(width+'px: navigation, stable selection, and home shortcut verified');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
