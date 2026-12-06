'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8831/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:800},serviceWorkers:'block'});const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'recap-fixture',name:'模拟学员'});D=ensureData(initialData());beginSession([491,0]);
    ses.stage='test';submitAnswer(0);
   });
   const events=await p.evaluate(()=>Object.keys(D.learn.events).length);
   await p.getByRole('button',{name:'下一步：跟读'}).click();
   await p.evaluate(()=>{
    // Stand in for actual local scores; the real recording path has a separate microphone test.
    window.GEPronunciation.currentArtifacts=()=>({scores:{accuracy:82,fluency:82,completeness:100},blob:null});
    const next=document.querySelector('[data-pron-next]');next.textContent='下一步：中文转英文';
   });
   await p.getByRole('button',{name:'下一步：中文转英文'}).click();
   await p.getByRole('button',{name:'下一步：关键词表达'}).click();
   await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
   const recap=p.locator('.sentence-recap');
   assert.equal(await recap.locator('.recap-banner p').innerText(),'第 1 / 2 句');
   assert.match(await recap.innerText(),/重点词和词组/);
   assert.doesNotMatch(await recap.innerText(),/带走一个重点/);
   assert.match(await recap.innerText(),/hiking/);
   assert.match(await recap.innerText(),/mood/);
   assert.match(await recap.innerText(),/首答正确/);
   assert.match(await recap.innerText(),/整句 82 · 流利 82 · 完整 100/);
   assert.equal(await p.evaluate(()=>ses.i),0);
   assert.equal(await p.evaluate(()=>Object.keys(D.learn.events).length),events+1);
   assert.equal(await p.evaluate(()=>JSON.stringify(D.learn.session).includes('accuracy')),false);
   await recap.getByRole('button',{name:'收藏这句'}).click();
   assert.equal(await p.evaluate(()=>D.learn.favorites['s:491'].value),true);
   await p.evaluate(()=>go('today'));
   await p.getByRole('button',{name:'继续句子训练'}).click();
   assert.equal(await p.getByRole('heading',{name:'本句小结'}).isVisible(),true);
   assert.match(await recap.innerText(),/已完成本地评分/);
   assert.doesNotMatch(await recap.innerText(),/整句 82/);
   await recap.getByRole('button',{name:/^下一句/}).click();
   assert.equal(await p.evaluate(()=>ses.i),1);
   assert.equal(await p.getByRole('heading',{name:'关键词预习'}).isVisible(),true);
   await p.evaluate(()=>{window.GEPronunciation.currentArtifacts=()=>null;ses.stage='speaking';itemState().speakingMode='shadow';step()});
   await p.getByRole('button',{name:'跳过评分，去中文转英文'}).click();
   await p.getByRole('button',{name:'下一步：关键词表达'}).click();
   await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
   assert.match(await recap.innerText(),/未提交理解题/);
   assert.match(await recap.innerText(),/已跳过评分/);
   assert.equal(await p.evaluate(()=>ses.i),1);
   assert.equal(await recap.getByRole('button',{name:/下一句/}).count(),0);
   await recap.getByRole('button',{name:/查看本轮总结/}).click();
   assert.equal(await p.evaluate(()=>ses===null&&D.learn.session===null),true);
   assert.equal(await p.locator('.sentence-recap').count(),0);
   assert.equal(await p.locator('.heading .titleline p').count(),0);
   assert.equal(await p.evaluate(()=>Object.keys(D.learn.events).length),events+2);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log(width+'px: real sentence recap, truthful scoring, one expression event per sentence, resume, next and final report PASS');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
