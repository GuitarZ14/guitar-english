'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
const songs={63:['in other words','A_83_cGoqao'],95:['just looking','Xy3T8FmyeE8'],449:['on my way to work','EKphgamhPrw'],155:['yesterday','NrgmdOz227I'],488:['umbrella','CvBfHwUxHIk'],492:['getting better','EGlo9LzmOME']};
const revised={'reply':'7a7ccb1f0891e54b','travelling':'2794691ff36caf3d','inbox':'7a6e4799a3acd9ed','please excuse':'40570c711f654b75','late reply':'20c12085473290b7'};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:780},serviceWorkers:'block'});
   const errors=[],remotes=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(url))return r.continue();remotes.push(u);return r.abort()});
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'dec6-content-fixture',name:'模拟学员'});go('today');D=ensureData(initialData());D.rate=.7;
    window.train=id=>{beginSession([id]);ses.stage='keywords';step()};
   });
   for(const [id,[term,vid]] of Object.entries(songs)){
    await p.evaluate(i=>train(Number(i)),id);
    const card=p.getByRole('region',{name:'歌曲例句'});
    assert.equal(await card.count(),1,term);
    assert.equal(await card.isVisible(),true,term);
    assert.equal(await card.evaluate(el=>el.closest('.keyword-card').querySelector(':scope > .row h3').textContent.toLowerCase()),term);
    assert.equal(await card.getByRole('link').getAttribute('href'),'https://www.youtube.com/watch?v='+vid);
   }
   assert.equal(remotes.some(u=>u.includes('youtube.com')),false);
   await p.evaluate(()=>{
    const id=TEACHING_BANK.findIndex(x=>x.spoken.startsWith('The bathroom tap keeps dripping'));if(id<0)throw Error('Missing tap lesson');train(id);
   });
   const tap=p.locator('.keyword-card').filter({has:p.getByRole('heading',{name:'tap',exact:true})});
   assert.equal(await tap.locator(':scope > .row p').innerText(),'水龙头');
   assert.equal(await tap.locator('.keyword-sense-more').count(),1);
   await tap.getByText('更多释义与例句',{exact:true}).click();
   assert.equal(await tap.locator('.sense-block').count(),8);
   assert.equal(await tap.locator('.sense-examples li').count(),12);
   assert.match(await tap.innerText(),/faucet.*轻点屏幕.*吉他点弦.*tap into.*窃听/s);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(await p.evaluate(()=>wordSenses({w:'tap',z:'轻敲',savedLookup:true}).senses.length),8);
   await p.evaluate(()=>{
    const id=TEACHING_BANK.findIndex(x=>x.spoken.startsWith('Please excuse my late reply;'));if(id<0)throw Error('Missing reply lesson');train(id);
   });
   if(width===390){
    for(const [term,id] of Object.entries(revised)){
     const req=p.waitForResponse(r=>r.ok()&&r.url().endsWith('/'+id+'.mp3'));
     await p.locator('.keyword-card').filter({has:p.getByRole('heading',{name:term,exact:true})}).locator('.audio-toggle').click();
     await req;
     await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase),null,{timeout:12000});
     assert.equal(await p.evaluate(()=>audio.media.playbackRate),.7/.8);
    }
   }
   assert.deepEqual(errors,[]);
   console.log(width+'px: six song links; tap sense expansion; lesson flow'+(width===390?'; five live local MP3 players at 0.7×':'')+' passed');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
