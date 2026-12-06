'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:780},serviceWorkers:'block'});
   const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(url))return r.continue();external.push(u);return r.abort()});
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'song-lesson-fixture',name:'模拟学员'});go('today');
    const id=TEACHING_BANK.findIndex(x=>x.spoken.startsWith("It's been a long day, so I'm a little tired"));
    if(id<0)throw Error('Missing screenshot sentence');
    beginSession([id,0]);
   });
   const example=p.getByRole('region',{name:'歌曲例句'});
   assert.equal(await example.count(),1);assert.equal(await example.isVisible(),true);
   assert.match(await example.locator('.song-line').innerText(),/without you, my friend/);
   assert.match(await example.locator('.song-line').getAttribute('lang'),/^en$/);
   assert.match(await example.innerText(),/It has/);
   const link=example.getByRole('link',{name:/See You Again 官方 MV/});
   assert.equal(await link.getAttribute('href'),'https://www.youtube.com/watch?v=RgKAFK5djSk');
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await example.evaluate(e=>e.closest('.keyword-card').querySelector('h3').textContent.toLowerCase()),"it's been a long day");
   assert.equal(await example.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth}),true);
   assert.equal(await example.evaluate(e=>e.closest('.keyword-card').querySelectorAll('.audio-toggle').length),1);
   assert.equal(external.some(u=>u.includes('youtube.com')),false);
   await p.getByRole('button',{name:'进入意群学习'}).click();assert.equal(await example.count(),0);
   await p.evaluate(()=>{ses.i=1;ses.stage='keywords';step()});assert.equal(await example.count(),0);
   assert.deepEqual(errors,[]);
   console.log(width+'px: exactly one linked song example on the target phrase, no auto fetch, training flow preserved');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
