'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{
 for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:830},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'speaking-order-fixture',name:'模拟学员'});go('today');D=ensureData(initialData());
   const id=TEACHING_BANK.findIndex(x=>x.spoken.startsWith('The bathroom tap keeps dripping'));
   if(id<0)throw Error('Missing screenshot sentence');
   window.fixtureId=id;beginSession([id,0]);ses.stage='speaking';
   Object.assign(itemState(),{reference:true,exposed:true});step();
  });
  const step=p.locator('.oral-path [aria-current=step]'),answer='The bathroom tap keeps dripping';
  assert.match(await step.innerText(),/模仿跟读/);
  assert.equal(await p.locator('[data-speaking-mode],[data-action=speaking-mode]').count(),0);
  assert.equal(await p.locator('[data-audio-id="sentence"]').count(),1);
  await p.getByRole('button',{name:'跳过评分，去中文转英文'}).click();
  assert.match(await step.innerText(),/中文转英文/);
  assert.match(await p.locator('.wordcard').innerText(),/浴室的龙头一直滴水/);
  const noSpoiler=async()=>{
   assert.equal(await p.locator('[data-audio-id="sentence"],[data-audio-id="recap-sentence"]').count(),0);
   assert.equal(await p.getByRole('heading',{name:'参考表达',exact:true}).count(),0);
   assert.doesNotMatch((await p.locator('#view').innerText()).toLowerCase(),new RegExp(answer.toLowerCase()));
  };
  await noSpoiler();
  await p.getByRole('button',{name:'关键词提示'}).click();await noSpoiler();
  await p.getByText('手动输入或核对识别文字',{exact:true}).click();
  await p.locator('#expression-input').fill('My version of the sentence.');
  await p.getByRole('button',{name:'下一步：关键词表达'}).click();
  assert.match(await step.innerText(),/关键词表达/);await noSpoiler();
  assert.equal(await p.locator('#expression-input').inputValue(),'');
  assert.equal(await p.getByRole('heading',{name:'本句小结'}).count(),0);
  await p.getByRole('button',{name:'上一步'}).click();
  assert.equal(await p.locator('#expression-input').inputValue(),'My version of the sentence.');
  await p.getByRole('button',{name:'下一步：关键词表达'}).click();
  await p.evaluate(()=>{go('today');resume()});
  assert.match(await step.innerText(),/关键词表达/);await noSpoiler();
  await p.getByRole('button',{name:'完成练习，看本句小结'}).click();
  assert.ok(await p.getByRole('heading',{name:'参考表达'}).isVisible());
  assert.match(await p.locator('.recap-card').innerText(),/The bathroom tap keeps dripping/);
  assert.equal(await p.locator('[data-audio-id="recap-sentence"]').count(),1);
  assert.equal(await p.evaluate(()=>D.learn.session.stage),'recap');
  assert.equal(await p.evaluate(()=>eventsFor(fixtureId).filter(e=>e.type==='expression').length),1);
  await p.getByRole('button',{name:/^下一句/}).click();
  assert.match(await p.locator('#view h1').innerText(),/关键词预习/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  // Standalone exercise keeps its original single-exercise flow and eligibility.
  await p.evaluate(()=>beginSession([fixtureId],'独立中文转英文','expression'));
  assert.equal(await p.locator('.oral-path').count(),0);await noSpoiler();
  assert.ok(await p.getByRole('button',{name:'自评：独立表达达意'}).isVisible());
  await p.getByRole('button',{name:'完成练习，查看参考'}).click();
  assert.ok(await p.getByRole('heading',{name:'参考表达'}).isVisible());
  assert.deepEqual(errors,[]);
  console.log(width+'px: ordered stages, no spoilers by text or audio, back/resume, recap and standalone passed');
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
