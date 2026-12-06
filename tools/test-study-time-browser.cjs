'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  const values=await p.evaluate(()=>{
   afterLogin({uid:'time-fixture',name:'模拟学员'});D=ensureData(initialData());
   beginSession([0,1]);studyClock.reset();
   let now=Date.now(),focus=true,base=Date.now;
   Date.now=()=>now;document.hasFocus=()=>focus;
   tickStudyTimer(true);now+=1000;tickStudyTimer(false);now+=1000;tickStudyTimer(false);
   const day=studyTotals().today,shown=document.querySelector('[data-study-clock]').textContent;
   focus=false;now+=900;tickStudyTimer(false);now+=12000;tickStudyTimer(false);
   const bg=studyTotals().today;
   focus=true;now+=10;tickStudyTimer(false);now+=1000;tickStudyTimer(false);
   const resumed=studyTotals().today;
   const own=activeOwner,privateFields=Object.keys(publishedRankSummary(UID,NICK));
   switchOwner('guest');const other=studyTotals().today;switchOwner(own);const restored=studyTotals().today;
   rememberPreference('rankStudyTime',true);
   const shared=publishedRankSummary(UID,NICK).studySeconds;
   rememberPreference('rankStudyTime',false);
   const removed=publishedRankSummary(UID,NICK).studySeconds;
   Date.now=base;studyClock.reset();
   window.orders=[];
   DB={collection(col){return {orderBy(name,dir){orders.push([col,name,dir]);return this},limit(){return this},
     get(){return Promise.resolve({data:[{_id:'not-enrolled',nick:'普通用户',words:99},{_id:'enrolled',nick:'时长用户',studySeconds:125,words:40}]})}}}};
   go('friends');
   return {day,shown,bg,resumed,other,restored,shared,removed,privateFields};
  });
  assert.equal(values.day,2);assert.equal(values.shown,'今日 2 秒');assert.equal(values.bg,2);assert.equal(values.resumed,3);
  assert.equal(values.other,0);assert.equal(values.restored,3);assert.equal(values.shared,3);assert.equal(values.removed,undefined);
  assert.ok(!values.privateFields.includes('studySeconds'));
  await p.getByRole('button',{name:'学习时长榜',exact:true}).click();
  await p.getByText('1 人上榜').waitFor();
  assert.match(await p.locator('#fl').innerText(),/时长用户.*累计 2 分 5 秒/s);
  assert.doesNotMatch(await p.locator('#fl').innerText(),/普通用户/);
  assert.match(await p.locator('.rank-own').innerText(),/今日学习 3 秒 · 累计 3 秒/);
  assert.deepEqual(await p.evaluate(()=>orders),[['en_progress','words','desc'],['en_progress','studySeconds','desc']]);
  await p.getByRole('button',{name:'参加时长榜',exact:true}).click();
  assert.ok(await p.getByRole('heading',{name:'参加学习时长榜？'}).isVisible());
  assert.equal(await p.evaluate(()=>D.learn.preferences.rankStudyTime.value),false);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log(width+'px: active timer, focus loss, owner isolation, private default, ranking and consent passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
