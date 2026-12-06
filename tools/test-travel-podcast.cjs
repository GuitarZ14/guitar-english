'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:830},timezoneId:'Asia/Shanghai',serviceWorkers:'block'}),errors=[],batchRequests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/travel\/batch-\d+\.js/.test(r.url()))batchRequests.push(r.url())});
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.clock.setFixedTime(new Date('2026-12-06T04:00:00Z'));await p.goto(url);
  await p.evaluate(()=>afterLogin({uid:'travel-podcast-fixture',name:'播客测试'}));
  const ids=await p.evaluate(()=>travelPodcasts().map(x=>x.id));
  assert.ok(ids.length>=10);assert.equal(new Set(ids).size,ids.length);
  const launch=p.getByRole('button',{name:/5 分钟英语播客/});
  assert.match(await launch.innerText(),/转机时间不够/);await launch.click();
  await p.waitForFunction(()=>document.querySelector('#podcast-audio')?.currentTime>.15);
  const audio=p.locator('#podcast-audio');
  assert.ok(await audio.evaluate(x=>x.duration>=226&&x.duration<=310));
  assert.equal(batchRequests.length,0);
  assert.equal(await p.locator('.podcast-episode').count(),10);
  await p.getByRole('button',{name:'下一页',exact:true}).click();
  assert.ok(await p.locator('.podcast-episode').count()>=3);
  await p.getByRole('button',{name:'出国旅行',exact:true}).click();
  await p.getByRole('combobox',{name:'旅行场景'}).selectOption('hotel');
  assert.ok(await p.locator('.podcast-episode').count()>=2);
  await p.getByRole('searchbox',{name:'搜索节目'}).fill('quieter');
  assert.ok(await p.locator('.podcast-episode').count()>=1);
  await p.getByRole('button',{name:/酒店房间太吵/}).click();
  await p.waitForFunction(()=>{const a=document.getElementById('podcast-audio');return a?.dataset.episode==='travel-hotel-night-noise'&&a.currentTime>.15});
  await p.getByRole('combobox',{name:'播客语速'}).selectOption('0.8');
  assert.equal(await audio.evaluate(a=>a.playbackRate),.8);
  assert.equal(batchRequests.length,0);
  await p.getByText('文稿与重点表达',{exact:true}).click();
  await p.getByText('不额外收费',{exact:true}).waitFor();
  assert.equal(batchRequests.length,1);
  await p.getByRole('button',{name:/跳到换个场景自己说/}).click();
  await p.waitForFunction(()=>document.getElementById('podcast-audio').currentTime>120);
  await p.getByRole('searchbox',{name:'搜索节目'}).fill('');
  await p.getByRole('button',{name:'吉他乐理',exact:true}).click();
  await p.getByRole('button',{name:/大七和属七/}).click();
  await p.waitForFunction(()=>{const a=document.getElementById('podcast-audio');return a?.dataset.episode==='major-dominant'&&a.currentTime>.15});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(width===1440){
   await p.evaluate(()=>{
    const base=travelPodcasts()[0];
    window.GE_TRAVEL_PODCAST_INDEX=Array.from({length:1000},(_,i)=>({...base,id:'fixture-'+i,title:'航线目录验证 '+i,english:'Catalog fixture '+i}));
    podcastTopic='travel';podcastGroup='all';podcastQuery='';podcastPageNumber=1;renderPodcastList();
   });
   assert.equal(await p.locator('.podcast-episode').count(),10);
   assert.match(await p.locator('#podcast-pager').innerText(),/1000 集 · 1 \/ 100/);
   await p.getByRole('searchbox',{name:'搜索节目'}).fill('Catalog fixture 999');
   assert.equal(await p.locator('.podcast-episode').count(),1);
  }
  assert.deepEqual(errors,[]);
  console.log(width+'px: browse, search, pagination, MP3 playback, lazy transcript, seek and legacy playback passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
