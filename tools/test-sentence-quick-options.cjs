'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:780},serviceWorkers:'block'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'quick-options-fixture',name:'模拟学员'});
    D=ensureData(initialData());window.quickSid=TEACHING_BANK.findIndex(x=>x.spoken.startsWith('Would Wednesday morning work for you?'));
    if(quickSid<0)throw Error('Missing screenshot sentence');
    beginSession([quickSid,0]);
   });
   const opts=p.locator('.sentence-quick-options'),trigger=opts.locator('summary'),panel=opts.locator('.sentence-quick-panel');
   assert.equal(await p.locator('.heading .sentence-quick-options').count(),1);
   assert.equal(await p.getByText('本句难度与复习安排',{exact:true}).count(),0);
   assert.equal(await panel.isVisible(),false);
   await trigger.focus();await trigger.press('Enter');
   assert.equal(await panel.isVisible(),true);
   const geom=await panel.evaluate(el=>{
    const p=el.getBoundingClientRect(),parent=el.closest('.heading').getBoundingClientRect();
    return {inside:p.left>=0&&p.right<=innerWidth&&p.bottom<=innerHeight,top:parent.top<240,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.deepEqual(geom,{inside:true,top:true,overflow:false});
   await p.keyboard.press('Escape');assert.equal(await panel.isVisible(),false);
   assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
   await trigger.click();await p.locator('.heading h1').click();assert.equal(await panel.isVisible(),false);
   await trigger.click();const diff=panel.locator('[data-action=difficulty]:not([aria-pressed=true])').last();
   const value=await diff.getAttribute('data-value');await diff.click();
   assert.equal(await p.evaluate(()=>ses.difficulty),value);
   assert.equal(await p.evaluate(()=>D.rate===DIFFICULTIES[ses.difficulty].rate),true);
   await trigger.click();await panel.getByRole('button',{name:'太简单，去听力',exact:true}).click();
   assert.deepEqual(await p.evaluate(()=>[ses.stage,ses.mode]),['listening','keyword']);
   await trigger.click();await panel.getByRole('button',{name:'有点难，回关键词',exact:true}).click();
   assert.equal(await p.evaluate(()=>ses.stage),'keywords');
   await p.getByRole('button',{name:'进入意群学习',exact:true}).click();
   await trigger.click();await panel.getByRole('button',{name:'从关键词重学',exact:true}).click();
   assert.equal(await p.evaluate(()=>ses.stage),'keywords');
   await trigger.click();await panel.getByRole('button',{name:'明天复习',exact:true}).click();
   assert.deepEqual(await p.evaluate(()=>[ses.i,D.box[quickSid].due===tomorrow(1),due().includes(quickSid)]),[1,true,false]);
   assert.deepEqual(errors,[]);
   console.log(width+'px: header placement, no overflow, keyboard dismissal, four actions and tomorrow scheduling passed');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
