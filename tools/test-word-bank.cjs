'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,768,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block',hasTouch:width<700}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'word-bank-fixture',name:'模拟学员'});D=ensureData(initialData());
   D.wtopic='g';D.wdifficulty='beginner';
   D.custom.push({w:'word-bank-fixture',z:'自有词条'});
  });
  await p.locator(width<701?'.foot [data-t=bank]':'#tabs [data-t=bank]').click();
  assert.equal(await p.getByRole('heading',{name:'词句库',exact:true}).count(),1);
  assert.match(await p.locator('#view').innerText(),/共 514 句/);
  const sent=p.getByRole('button',{name:'句库',exact:true});
  const words=p.getByRole('button',{name:'词库',exact:true});
  assert.equal(await sent.getAttribute('aria-pressed'),'true');
  const boxes=[await words.boundingBox(),await sent.boundingBox()];
  assert.ok(Math.abs(boxes[0].width-boxes[1].width)<1);
  await p.getByRole('button',{name:'常用表达',exact:true}).click();
  assert.match(await p.locator('#view').innerText(),/条表达/);
  await words.click();assert.equal(await words.getAttribute('aria-pressed'),'true');
  const sr=p.getByRole('searchbox',{name:'搜索词库'}),rs=p.locator('#word-bank-results'),row=rs.locator('article.word-bank-row');
  assert.equal(await row.count(),20);
  assert.ok(Number((await rs.getByRole('status').first().innerText()).match(/共 (\d+) 个单词/)[1])>=3001);
  const first=await row.first().innerText();
  await rs.getByRole('button',{name:'下一页',exact:true}).click();assert.notEqual(await row.first().innerText(),first);
  await rs.getByRole('button',{name:'上一页',exact:true}).click();assert.equal(await row.first().innerText(),first);
  await sr.fill('水龙头');assert.match(await rs.innerText(),/tap/);
  await sr.fill('  ＴＡＰ  ');assert.equal(await row.first().locator('b[lang=en]').first().innerText(),'tap');
  assert.equal(await row.first().locator('.accent-ipa-tag').count(),2);
  const snap=await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events,D.wtopic,D.wdifficulty]));
  await row.first().getByRole('button',{name:'tap，释义与例句'}).click();
  assert.ok(await row.first().locator('.sense-block').count()>4);
  assert.ok(await row.first().locator('.sense-examples li').count()>=6);
  await row.first().getByRole('button',{name:'收藏',exact:true}).click();
  assert.equal(await row.first().getByRole('button',{name:'取消收藏',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await row.first().getByRole('button',{name:'tap，释义与例句'}).getAttribute('aria-expanded'),'true');
  await sr.fill('repertoire');
  for(const [accent,path] of [['英式','british-vocab-v1/repertoire.mp3'],['美式','heart-vocab-v1/31d8f52f00ad8e86.mp3']]){
   const request=p.waitForResponse(r=>r.url().endsWith('/audio/'+path)&&r.ok(),{timeout:6000});
   await row.first().getByRole('button',{name:'播放'+accent+'repertoire发音'}).click();
   await request;await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase),null,{timeout:6000});
  }
  await sr.fill('自有词条');assert.equal(await row.count(),1);assert.match(await row.innerText(),/word-bank-fixture/);
  await sr.fill('');await p.getByLabel('词库主题',{exact:true}).selectOption('t');
  assert.ok(await p.evaluate(()=>wordBankEntries().length>100&&wordBankEntries().every(x=>travelWordMap[kk(x)])));
  await p.getByRole('button',{name:'固定词组',exact:true}).click();
  assert.equal(await p.getByLabel('词库主题',{exact:true}).inputValue(),'mix');
  assert.equal(await rs.locator('.accent-ipa').count(),0);
  assert.ok(await p.evaluate(()=>wordBankEntries().every(x=>wordEntryKind(x)==='phrase')));
  await sr.fill('let go of');assert.match(await row.first().innerText(),/let go of/);
  assert.ok(await row.first().getByRole('button',{name:'播放词组 let go of 发音'}).count());
  await sr.fill('something-not-in-lexicon');assert.match(await rs.innerText(),/没有找到匹配的词组/);assert.equal(await rs.getByRole('button',{name:'下一页'}).count(),0);
  assert.equal(await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events,D.wtopic,D.wdifficulty])),snap);
  await sent.click();assert.match(await p.locator('#view').innerText(),/条表达/);
  await p.evaluate(()=>{go('review');go('favorites');favoriteTab='words';render()});
  assert.match(await p.locator('#favorite-results').innerText(),/tap/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(width+'px: scopes, Chinese and English search, pagination, details, shared favorites and unchanged study state passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
