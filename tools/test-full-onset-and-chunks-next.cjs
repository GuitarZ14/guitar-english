'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.join(__dirname,'../audio'),report=require('../audio/full-onset-audit-v1.json');
const ctx={window:{}};for(const d of ['heart-v1','heart-vocab-v1'])vm.runInNewContext(fs.readFileSync(path.join(root,d,'map.js'),'utf8'),ctx);
assert.equal(report.totalUniqueSiteClips,8758);
assert.equal(Object.values(report.status).reduce((a,b)=>a+b,0),report.totalUniqueSiteClips);
assert.equal(Object.values(report.firstSoundGroups).reduce((a,b)=>a+b,0),report.totalUniqueSiteClips);
assert.equal(report.replacements.length,report.status.repaired);
assert.equal(report.replacements.length,102);
assert.ok(report.repairedSoundGroups['stop-affricate']>0);
assert.ok(report.repairedSoundGroups.fricative>0);
for(const e of report.replacements){
 const d=fs.readFileSync(path.join(root,e.d,e.new+'.mp3'));
 assert.equal(crypto.createHash('sha256').update(d).digest('hex'),e.checksum);
 assert.equal(e.checksum.slice(0,16),e.new);assert.ok(e.tailSimilarity>=.93);
 assert.notEqual(e.id,e.new);
 assert.ok(fs.existsSync(path.join(root,e.d,e.id+'.mp3')));
 assert.ok(Math.abs(e.originalMs-e.cut+e.padMs-e.newMs)<=3,e.t);
 if(e.d==='heart-vocab-v1')assert.equal(ctx.window.HEART_VOCAB_V1[e.t],e.new);
 if(e.d==='heart-v1')assert.equal(ctx.window.HEART_AUDIO_V1[e.t],e.new);
}
const phrase=report.replacements.find(x=>x.t==='chicken soup');
const british=report.replacements.find(x=>x.d==='british-vocab-v1');
assert.equal(phrase.ph,'CH');
if(!process.env.GE_TEST_URL){console.log('All 102 encoded replacements and retained originals verified');process.exit(0)}
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  const url=process.env.GE_TEST_URL;
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block'});const err=[];
   p.on('pageerror',e=>err.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'chunks-onset-fixture',name:'模拟学员'});
    const id=TEACHING_BANK.findIndex(x=>x.spoken==='I go swimming twice a week because it helps me relax after work.');
    if(id<0)throw Error('Target sentence missing');
    D=ensureData(initialData());D.rate=.7;
    lessonKeywordFix[id]=[['chicken soup','鸡汤']];
    beginSession([id]);
   });
   const r=p.waitForResponse(r=>r.url().endsWith('/'+phrase.new+'.mp3')&&r.ok());
   await p.locator('.keyword-card .audio-toggle').click();await r;
   await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
   assert.equal(await p.evaluate(()=>audio.media.playbackRate),.7/.8);
   await p.getByRole('button',{name:'进入意群学习'}).click();
   const next=p.getByRole('button',{name:'进入辅助听力',exact:true});
   assert.equal(await next.count(),1);
   assert.equal(await p.locator('.chunk-main .chunk-next').count(),1);
   assert.equal(await p.locator('.training-actions [data-action=next]').count(),0);
   const geom=await next.evaluate(el=>{
    const r=el.getBoundingClientRect(),chunk=document.querySelector('.chunk-main .card').getBoundingClientRect(),side=document.querySelector('.chunk-side').getBoundingClientRect();
    return {after:r.top>=chunk.bottom,left:Math.abs(r.left-chunk.left)<2,beforeSide:r.bottom<=side.top,beside:r.right<side.left,width:r.width,clip:document.documentElement.scrollWidth>innerWidth}
   });
   assert.equal(geom.after,true);assert.equal(geom.left,true);assert.equal(geom.clip,false);
   assert.equal(width===1440?geom.beside:geom.beforeSide,true);
   await next.click();assert.equal(await p.evaluate(()=>ses.stage),'listening');
   assert.equal(await p.getByRole('button',{name:'听懂了，进入理解测试'}).count(),1);
   if(british){
    const u=p.waitForResponse(r=>r.url().endsWith('/'+british.new+'.mp3')&&r.ok());
    await p.evaluate(()=>startAudio({id:'word-audit-uk',locale:'en-GB',segments:['pick up on'],loop:false,notified:false}));await u;
   }
   assert.deepEqual(err,[]);
   console.log(width+'px: non-S correction played, chunk CTA under left list and before right controls / no duplicates PASS');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
