'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8821/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const height=width===1440?900:760;
   const p=await b.newPage({viewport:{width,height},timezoneId:'Asia/Shanghai',serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{
    const RealDate=Date,fixed=Date.parse('2026-12-06T09:00:00+08:00');
    window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}};
   });
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'calendar-test-user',name:'模拟学员'});
    D=ensureData(initialData());
    D.hist={'2026-11-05':{n:2,ok:1},'2026-12-04':{n:1,ok:1},'2026-12-06':{n:1},'2026-12-07':{n:8},'2026-11-31':{n:9}};
    D.wh={'2026-12-06':{n:2,r:1},'2026-12-05':{n:0,r:0}};
    go('today');
   });
   assert.match(await p.locator('.home-progress-metrics').innerText(),/3\s*天\s*累计学习天数/);
   const cal=p.locator('#study-calendar-box');
   assert.match(await cal.innerText(),/本月学习 2 天/);
   assert.match(await cal.locator('.study-cal-detail').innerText(),/新学 2 · 复习 1 · 句子答题 1/);
   assert.equal(await cal.locator('[aria-current=date]').getAttribute('data-day'),'2026-12-06');
   assert.equal(await cal.locator('[data-day="2026-12-07"]').isDisabled(),true);
   const raw=await p.evaluate(()=>JSON.stringify(D));
   await cal.getByRole('button',{name:'上个月'}).click();
   assert.match(await cal.innerText(),/2026 年 11 月/);
   assert.match(await cal.innerText(),/本月学习 1 天/);
   assert.equal(await cal.getByRole('button',{name:'上个月'}).isDisabled(),true);
   assert.match(await cal.locator('.study-cal-detail').innerText(),/11 月 5 日.*句子答题 2/);
   await cal.locator('[data-day="2026-11-04"]').click();
   assert.match(await cal.locator('.study-cal-detail').innerText(),/当天没有计入/);
   await cal.getByRole('button',{name:'下个月'}).click();
   assert.equal(await p.evaluate(()=>JSON.stringify(D)),raw);
   await p.evaluate(()=>go('progress'));
   assert.equal(await p.evaluate(()=>tab),'today');
   assert.equal(await p.locator('#home-progress-title').count(),1);
   for(const mode of ['blind','keyword','subtitle']){
    await p.evaluate(mode=>{go('today');beginSession([0]);ses.stage='listening';ses.mode=mode;step();},mode);
    const next=p.getByRole('button',{name:'听懂了，进入理解测试'});
    assert.equal(await next.count(),1);
    assert.equal(await next.evaluate(el=>el.closest('.listening-next').previousElementSibling.dataset.audioId), 'sentence');
    assert.ok(await next.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.height>=52}),width+' '+mode+' '+JSON.stringify(await next.boundingBox()));
    await next.click();
    assert.equal(await p.evaluate(()=>ses.stage),'test');
    assert.equal(await p.evaluate(()=>Object.values(D.learn.events).some(e=>e.type==='answer')),false);
    assert.ok(await p.locator('[data-action=answer]').count()===3);
    await p.evaluate(()=>{itemState().completed.test=true;ses.stage='listening';step()});
    await p.getByRole('button',{name:'下一步：跟读'}).click();
    assert.equal(await p.evaluate(()=>ses.stage),'speaking');
    await p.evaluate(()=>{D.learn.session=null;ses=null});
   }
   // A reviewed first entry and a brand new second entry must start the same way.
   await p.evaluate(()=>{
    D.learn.events.prior={type:'answer',sid:0,round:'previous',first:true,correct:true,mode:'subtitle',listening:true,at:123,day:'2026-11-02'};
    D.difficulty='beginner';D.learn.session=null;go('today');start([0,1]);
   });
   assert.deepEqual(await p.evaluate(()=>[mastery(0).level,ses.i,ses.stage]),[2,0,'keywords']);
   await p.getByRole('button',{name:'进入意群学习'}).click();
   await p.getByRole('button',{name:'进入辅助听力'}).click();
   const round=await p.evaluate(()=>ses.id);
   await p.evaluate(()=>go('today'));
   await p.getByRole('button',{name:'继续句子训练'}).click();
   assert.deepEqual(await p.evaluate(()=>[ses.id,ses.i,ses.stage]),[round,0,'listening']);
   await p.evaluate(()=>nextSentence());
   assert.deepEqual(await p.evaluate(()=>[ses.i,ses.stage]),[1,'keywords']);
   await p.evaluate(()=>go('today'));
   await p.getByRole('button',{name:'开始新一轮'}).click();
   await p.locator('[data-action=dialog-confirm]').click();
   assert.notEqual(await p.evaluate(()=>ses.id),round);
   assert.deepEqual(await p.evaluate(()=>[ses.i,ses.stage]),[0,'keywords']);
   await p.evaluate(()=>{ses=null;D.learn.session=null;D.difficulty='practice';beginSession([0],undefined)});
   assert.equal(await p.evaluate(()=>ses.stage),'keywords');
   await p.evaluate(()=>beginSession([0],'独立盲听验收','blind'));
   assert.deepEqual(await p.evaluate(()=>[ses.stage,ses.mode]),['listening','blind']);
   await p.evaluate(()=>beginSession([0],'主动表达专项','expression'));
   assert.deepEqual(await p.evaluate(()=>[ses.stage,itemState().speakingMode]),['speaking','expression']);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log(width+'px calendar union, navigation, daily detail, no write, three listening paths, due-first, resume and specialist paths PASS');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
