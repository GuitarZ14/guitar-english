'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const rows=require('../audio/heart-vocab-v1/phrase-onset-corrections-v1.json');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8811/';
const line='Try to let go of the idea that every take must be perfect.';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block',hasTouch:width<500}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{afterLogin({uid:'mock-saved-examples',name:'模拟学员'});D=ensureData(initialData());go('words');startWords('memory',false,[ALL().find(x=>kk(x)==='let go of')])});
   assert.equal(await p.locator('.wordcard [lang=en-fonipa]').count(),0);
   const r=rows.find(r=>r.phrase==='let go of');
   const audio=p.waitForResponse(x=>x.url().endsWith('/audio/heart-vocab-v1/'+r.new+'.mp3')&&x.ok());
   await p.getByRole('button',{name:'播放词组发音',exact:true}).click();
   await audio;await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
   assert.equal(await p.evaluate(()=>audio.media.playbackRate),1);
   await p.getByRole('button',{name:'显示答案'}).click();
   const stats=await p.evaluate(()=>JSON.stringify(D.learn.events));
   const ex=p.locator('.sense-examples li').filter({hasText:line});
   assert.equal(await ex.count(),1);
   const other=p.locator('.sense-examples li').filter({hasNotText:line}).first();
   assert.ok(await other.getByRole('button',{name:'收藏这句'}).count());
   await ex.getByRole('button',{name:'收藏这句'}).click();
   assert.equal(await ex.getByRole('button',{name:'取消收藏这句'}).getAttribute('aria-pressed'),'true');
   assert.equal(await other.getByRole('button',{name:'收藏这句'}).getAttribute('aria-pressed'),'false');
   assert.equal(await p.evaluate(()=>JSON.stringify(D.learn.events)),stats);
   await p.evaluate(()=>go('review'));
   await p.getByRole('button',{name:'我的收藏',exact:true}).click();
   await p.getByRole('button',{name:/^句子 \d+$/}).click();
   const results=p.locator('#favorite-results');
   assert.match(await results.innerText(),/every take must be perfect/);
   assert.match(await results.innerText(),/每一遍录音都必须完美/);
   assert.match(await results.innerText(),/let go of/);
   const search=p.getByRole('searchbox',{name:'搜索收藏'});
   await search.fill('nonsenseword');assert.match(await results.innerText(),/没有找到/);
   await search.fill('perfect');assert.equal(await results.locator('.saved-sentence-card').count(),1);
   const media=p.waitForResponse(x=>x.url().includes('/audio/heart-vocab-v1/')&&x.ok());
   await results.getByRole('button',{name:'播放例句 1 发音'}).click();await media;
   await p.reload();
   await p.evaluate(()=>{afterLogin({uid:'mock-saved-examples',name:'模拟学员'});go('study-favorite-sentences')});
   assert.match(await results.innerText(),/every take must be perfect/);
   assert.equal(await p.evaluate(()=>JSON.stringify(D.learn.events)),stats);
   await results.getByRole('button',{name:'取消收藏这句'}).click();
   assert.match(await results.innerText(),/还没有收藏/);
   // Normal lesson training keeps the same stable favorite ID as the existing sentence bank.
   await p.evaluate(()=>{go('today');beginSession([0]);ses.stage='keywords';step()});
   const star=p.locator('.sentence').getByRole('button',{name:'收藏这句'});
   await star.click();
   assert.equal(await p.evaluate(()=>D.learn.favorites['s:0'].value),true);
   await p.evaluate(()=>go('study-favorite-sentences'));
   assert.match(await results.innerText(),/句库/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log(width+'px: phrase correction MP3, example stars, bilingual search, reload, and existing sentence IDs PASS');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
