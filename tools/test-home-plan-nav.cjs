'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8837/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,850,390,320]){
   const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'home-navigation-fixture',name:'模拟学员'});D=ensureData(initialData());D.wh[td()]={n:3,r:1};go('today');
   });
   const hl=async group=>{
    assert.deepEqual(await p.evaluate(()=>['#tabs','.foot'].map(sel=>document.querySelector(sel+' [aria-selected=true]')?.dataset.t)),[group,group]);
   };
   await hl('today');
   const left=p.locator('.learning-overview .study-totals');
   assert.equal(await left.locator(':scope > .card').count(),2);
   assert.match(await left.locator(':scope > .card').first().innerText(),/1\s*累计学习天数/);
   assert.equal(await left.locator(':scope > .card').last().locator('.week span').count(),12);
   assert.equal(await left.locator('.week').evaluate(x=>getComputedStyle(x).gridTemplateColumns.split(' ').length),4);
   assert.equal(await left.locator('.week .current').innerText(),'1');
   const boxes=await p.evaluate(()=>{
    const [num,plan]=[...document.querySelector('.study-totals').children].map(x=>x.getBoundingClientRect().toJSON()),cal=document.getElementById('study-calendar-box').getBoundingClientRect().toJSON();
    return {num,plan,cal,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.equal(boxes.overflow,false);
   assert.ok(Math.abs(boxes.num.width-boxes.plan.width)<1&&boxes.plan.top>boxes.num.bottom);
   if(width===1440)assert.ok(boxes.cal.left>boxes.num.right&&Math.abs(boxes.cal.top-boxes.num.top)<1);
   else assert.ok(boxes.cal.top>boxes.plan.bottom);
   await left.getByRole('button',{name:/12 周学习计划/}).click();
   await hl('today');
   await p.getByRole('button',{name:'返回首页'}).click();
   await p.locator('.home-page [data-action=start]').click();
   await hl('today');
   assert.equal(await p.getByRole('heading',{name:'关键词预习'}).isVisible(),true);
   await p.getByRole('button',{name:'进入意群学习'}).click();
   await hl('today');
   await p.getByRole('button',{name:'返回首页'}).click();
   await p.getByRole('button',{name:'继续句子训练'}).click();
   assert.equal(await p.getByRole('heading',{name:'意群拆解'}).isVisible(),true);
   await hl('today');
   await p.evaluate(()=>{ses.ids=[ses.ids[0]];ses.stage='speaking';itemState().speakingMode='shadow';step()});
   await p.getByRole('button',{name:'跳过评分，查看本句小结'}).click();
   await hl('today');
   await p.getByRole('button',{name:/查看本轮总结/}).click();
   await hl('today');
   assert.equal(await p.getByRole('heading',{name:'训练完成'}).isVisible(),true);
   await p.evaluate(()=>{go('study');beginSession([0],'独立盲听验收','blind')});
   await hl('study');
   assert.equal(await p.getByRole('button',{name:'返回首页'}).count(),0);
   await p.evaluate(()=>{go('progress');go('plan')});
   await hl('progress');
   assert.deepEqual(errors,[]);
   console.log(width+'px: approved plan under totals, calendar, home start/resume/recap/report, independent training and plan routes PASS');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
