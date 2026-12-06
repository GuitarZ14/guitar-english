'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
const audio={'send':'6996948fefcb17b1','fix':'c589e4410ffca909','send someone':'aeeb3998849717fa','fix it':'ba11ce6223790b3c'};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:430,height:850},serviceWorkers:'block'});
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'duplicate-kw-fixture',name:'模拟学员'});
   D=ensureData(initialData());D.rate=.7;
   window.fixLesson=TEACHING_BANK.findIndex(x=>x.spoken==='Could you send someone to fix it?');
   if(fixLesson<0)throw Error('Missing lesson');
   beginSession([fixLesson]);
  });
  const cards=p.locator('.keyword-card');
  assert.deepEqual(await cards.locator(':scope > .row:first-child h3').allTextContents(),Object.keys(audio));
  assert.equal(await p.locator('.lesson-notes').count(),0,'no second copy of the four words');
  for(const [term,asset] of Object.entries(audio)){
   const response=p.waitForResponse(r=>r.url().endsWith('/'+asset+'.mp3')&&r.ok());
   await cards.filter({has:p.getByRole('heading',{name:term,exact:true})}).locator('.audio-toggle').click();
   await response;
   await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
   assert.ok(Math.abs(await p.evaluate(()=>audio.media.playbackRate)-.7/.8)<.0001);
  }
  await p.evaluate(()=>{
   TEACHING_BANK[fixLesson].p.push(['sample extra phrase','独有释义'],['sample extra phrase','独有释义'],['fix it','不同用法'],['a sixth phrase','额外短语'],['a sixth phrase','额外短语']);
   step();
  });
  const extra=p.locator('.lesson-notes');await extra.getByText('更多词汇和短语',{exact:true}).click();
  assert.deepEqual(await extra.locator('li').allTextContents(),['fix it · 不同用法','a sixth phrase · 额外短语']);
  assert.equal(await p.evaluate(()=>lessonNotes(fixLesson,'bank').includes('派遣')),true);
  console.log('Four screenshot clips played at 0.7×; repeated notes hidden, distinct entries and bank retained');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
