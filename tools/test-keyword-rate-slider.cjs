'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8841/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500,serviceWorkers:'block'});const errs=[];
   p.on('pageerror',e=>errs.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'keyword-slider-local',name:'模拟学员'});
    D=ensureData(initialData());D.rate=.5;
    lessonKeywordFix[0]=[['order','点（餐）'],['chicken soup','鸡汤']];
    beginSession([0,1]);
   });
   const bar=p.locator('.keyword-rate-bar'),slider=bar.getByRole('slider',{name:'播放语速'}),output=bar.locator('output');
   const cards=p.locator('.keyword-card');
   assert.equal(await slider.count(),1);
   const dock=p.locator('.return-home-bar.keyword-rate-dock');
   assert.equal(await p.locator('.keyword-rate-dock .keyword-rate-bar').count(),1);
   assert.equal(await dock.getByRole('button',{name:'返回首页'}).count(),1);
   const facing=await dock.evaluate(e=>{
    const [home,speed]=e.children;
    const a=home.getBoundingClientRect(),b=speed.getBoundingClientRect(),c=e.getBoundingClientRect();
    return a.right<b.left&&Math.abs(b.right-c.right)<1&&Math.abs(a.y-b.y)<8;
   });
   assert.equal(facing,true,'return and slider stay on one row');
   await p.setViewportSize({width,height:520});
   await p.evaluate(()=>window.scrollTo(0,Math.max(280,window.scrollY)));
   await p.waitForFunction(()=>window.scrollY>160&&document.querySelector('.keyword-rate-dock').getBoundingClientRect().top<=1);
   assert.ok(await slider.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===el}));
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.setViewportSize({width,height:850});
   assert.equal(await slider.getAttribute('step'),'0.1');
   assert.equal(await slider.getAttribute('min'),'0.5');
   assert.equal(await slider.getAttribute('max'),'1.5');
   assert.equal(await output.innerText(),'0.5×');
   assert.equal(await cards.count(),2);
   assert.equal(await cards.locator('.audio-toggle').count(),2);
   assert.equal(await cards.locator('.audio-loop').count(),2);
   assert.equal(await cards.locator('.audio-rate,.audio-rate-panel').count(),0);
   assert.match(await cards.first().innerText(),/播放发音/);
   await slider.press('ArrowRight');
   assert.equal(await output.innerText(),'0.6×');
   assert.equal(await p.evaluate(()=>D.rate),.6);
   // A real drag updates the visible rate, and writes a shared preference on release.
   const row=await slider.boundingBox();
   await p.mouse.move(row.x+row.width*.12,row.y+row.height/2);await p.mouse.down();
   await p.mouse.move(row.x+row.width*.68,row.y+row.height/2,{steps:5});
   assert.match(await output.innerText(),/^1\.[123]×$/);
   assert.equal(await p.evaluate(()=>D.rate),.6);
   await p.mouse.up();
   const value=Number(await slider.inputValue());
   assert.ok(value>=1.1&&value<=1.3);
   assert.ok(Math.abs(value*10-Math.round(value*10))<1e-6);
   assert.equal(await p.evaluate(()=>D.learn.preferences.rate.value),value);
   const testRate=.7;await slider.press('Home');await slider.press('ArrowRight');await slider.press('ArrowRight');
   assert.equal(await p.evaluate(()=>D.rate),testRate);
   assert.equal(await output.innerText(),'0.7×');
   for(let i=0;i<2;i++){
    const word=i===0?'order':'chicken soup',id=await p.evaluate(w=>HEART_VOCAB_V1[w],word);
    const response=p.waitForResponse(r=>r.url().endsWith('/'+id+'.mp3')&&r.ok());
    await cards.nth(i).locator('.audio-toggle').click();await response;
    await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
    assert.ok(Math.abs(await p.evaluate(()=>audio.media.playbackRate)-testRate/.8)<.0001);
   }
   await cards.first().locator('.audio-loop').click();
   assert.equal(await cards.first().locator('.audio-loop').getAttribute('aria-pressed'),'true');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await p.getByRole('button',{name:'进入意群学习'}).click();
   assert.equal(await p.locator('.keyword-rate-bar').count(),0);
   assert.ok(await p.locator('.audio-rate').count()>0,'other training controls remain available');
   await p.getByRole('button',{name:'上一步'}).click();
   assert.equal(await p.locator('#keyword-rate-value').innerText(),'0.7×');
   await p.evaluate(()=>{go('study');beginSession([0],'专项单句复习')});
   assert.equal(await dock.getByRole('button',{name:'返回首页'}).count(),0);
   assert.equal(await dock.getByRole('slider',{name:'播放语速'}).count(),1);
   assert.deepEqual(errs,[]);
   console.log(width+'px: sticky right toolbar, one drag/keyboard slider, 0.1 step and unchanged audio');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
