'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']});
 try{for(const width of [1440,390,320]){
  const p=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.evaluate(()=>{
   afterLogin({uid:'rank-fixture',name:'模拟学员'});
   D.W={book:{s:9},play:{s:4}};rankNoticeOwner=activeOwner;
   window.rankCalls=[];
   window.reply={data:[{_id:'rank-fixture',nick:'本机昵称',words:12},{_id:'sim-1',nick:'朋友甲',words:19},{_id:'sim-2',nick:'private@example.test',words:8,email:'secret@example.test'}]};
   DB={collection(name){rankCalls.push(['collection',name]);return {
    orderBy(...args){rankCalls.push(['orderBy',...args]);return this},
    limit(...args){rankCalls.push(['limit',...args]);return this},
    get(){rankCalls.push(['get']);return window.rankReject?Promise.reject(Error('mock failure')):Promise.resolve(reply)}
   }}};
   go('profile');
  });
  await p.getByRole('button',{name:/全站学习排行榜/}).click();
  assert.ok(await p.getByRole('heading',{name:'全站学习排行榜',exact:true}).isVisible());
  await p.getByText('3 人上榜').waitFor();
  assert.doesNotMatch(await p.locator('#view').innerText(),/无需加好友|按已学单词数显示|与榜单同步状态分开/);
  const rows=p.locator('#fl .fr');
  assert.match(await rows.first().innerText(),/朋友甲/);
  assert.match(await rows.nth(1).innerText(),/本机昵称（你）/);
  assert.match(await rows.nth(2).innerText(),/学习用户/);
  assert.doesNotMatch(await rows.nth(2).innerText(),/@|secret/);
  assert.match(await p.locator('.rank-own').innerText(),/已学 2 词 · 已掌握 1 词/);
  assert.match(await p.locator('#rank-notice').innerText(),/榜单未更新/);
  const refresh=p.getByRole('button',{name:'刷新榜单',exact:true});
  for(const [fixture,result] of [
   [{data:[]},'暂无榜单记录'],
   [{code:'DATABASE_PERMISSION_DENIED'},'榜单读取失败'],
   [null,'榜单读取失败'],
   ['reject','榜单读取失败']
  ]){
   await p.evaluate(x=>{window.reply=x;window.rankReject=x==='reject'},fixture);
   await refresh.click();
   await p.locator('#fm').filter({hasText:result}).waitFor();
   assert.equal(await rows.count(),0);
   assert.ok(await p.locator('.rank-own').isVisible());
  }
  const calls=await p.evaluate(()=>rankCalls);
  assert.equal(calls.length,20);
  for(let i=0;i<calls.length;i+=4)assert.deepEqual(calls.slice(i,i+4),[['collection','en_progress'],['orderBy','words','desc'],['limit',100],['get']]);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log(width+'px: site-wide ranking, sorted rows, protected nickname, own record, valid empty vs failed read all passed');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
