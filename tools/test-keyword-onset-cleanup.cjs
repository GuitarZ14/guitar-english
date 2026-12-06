'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'../audio/heart-vocab-v1'),ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(dir,'map.js'),'utf8'),ctx);
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'keyword-onset-corrections-v1.json'),'utf8'));
assert.equal(manifest.length,20);assert.equal(new Set(manifest.map(r=>r.term)).size,20);
for(const r of manifest){
 const d=fs.readFileSync(path.join(dir,r.new+'.mp3'));
 assert.equal(crypto.createHash('sha256').update(d).digest('hex'),r.checksum);
 assert.equal(r.checksum.slice(0,16),r.new);
 assert.equal(ctx.window.HEART_VOCAB_V1[r.term],r.new);
 assert(Math.abs(r.originalMs-r.cutMs+r.padMs-r.newMs)<=2,r.term);
 assert(r.alignmentAfter<r.alignmentBefore,r.term);
}
const swimming=manifest.find(r=>r.term==='swimming');
assert.equal(swimming.old,'442e6bd7212b9003');assert.equal(swimming.cutMs,108);
if(!process.env.GE_TEST_URL){console.log('20 content-addressed keyword audio revisions PASS');process.exit(0)}
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  const url=process.env.GE_TEST_URL;
  for(const width of [1440,390]){
   const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block'});const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>{
    afterLogin({uid:'keyword-audio-onset-local',name:'模拟学员'});
    D=ensureData(initialData());D.rate=.7;
    lessonKeywordFix[0]=[['swimming','游泳']];beginSession([0]);
   });
   assert.equal(await p.locator('#keyword-rate-input').inputValue(),'0.7');
   assert.equal(await p.locator('.return-home-bar .keyword-rate-bar').count(),1);
   const res=p.waitForResponse(r=>r.url().endsWith('/'+swimming.new+'.mp3')&&r.ok());
   await p.locator('.keyword-card .audio-toggle').click();await res;
   await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
   assert.equal(await p.evaluate(()=>audio.media.playbackRate),.7/.8);
   assert.deepEqual(errors,[]);
   console.log(width+'px: actual swimming keyword MP3 resolved and played at selected speed');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
