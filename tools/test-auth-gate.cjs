const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8794/';
const sdk='https://static.cloudbase.net/cloudbase-js-sdk/2.28.6/cloudbase.full.js';
const fixtures=`
window.cloudbase={init:()=>({
 auth:()=>{
  let cb;
  const user={uid:'account-fixture',email:'student@example.invalid',name:'原有昵称'};
  const session=()=>({data:{session:localStorage.getItem('fixture-auth')?{user}:
     window.fixtureAnon?{user:{id:'anon',is_anonymous:true}}:null}});
  const login=()=>{localStorage.setItem('fixture-auth','1');cb('SIGNED_IN',{user});return {data:{user}}};
  return {
   getSession:async()=>{if(window.fixtureSlow)await new Promise(resolve=>{window.finishCheck=resolve});return session()},
   signInWithPassword:async({password})=>password==='fixture-pass'?login():{error:{message:'邮箱或密码有误'}},
   onAuthStateChange:f=>{cb=f;return {data:{}}},
   signOut:async()=>{localStorage.removeItem('fixture-auth');cb('SIGNED_OUT')},
   signUp:async()=>({data:{verifyOtp:async({token})=>token==='123456'?login():{error:{message:'验证码有误'}}}})
  }
 },
 database:()=>null
})};
`;
const context=async(browser,width,setup='',server='stub')=>{
 const ctx=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block'});
 await ctx.addInitScript(setup);
 await ctx.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base))return r.continue();
   if(url===sdk&&server==='stub')return r.fulfill({contentType:'application/javascript',body:fixtures});
   if(url===sdk&&server==='live')return r.continue();
   return r.abort();
 });
 return ctx;
};
const ready=async(page,locator)=>page.locator(locator).waitFor({state:'visible'});
const closed=async(page)=>{
 assert.ok(await page.locator('#study-app').evaluate(e=>e.hidden&&e.inert));
 assert.equal(await page.locator('#view').innerText().catch(()=>''),'');
 assert.equal(await page.locator('#authmask').isVisible(),true)
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
   for(const width of [1440,390,320]){
     const ctx=await context(browser,width,`
       window.fixtureAnon=true;
       if(!localStorage.getItem('gtrEnglishV1:guest'))localStorage.setItem('gtrEnglishV1:guest',JSON.stringify({custom:[{w:'guest marker',z:'访客数据'}]}));
       if(!localStorage.getItem('gtrEnglishV1:account:account-fixture'))localStorage.setItem('gtrEnglishV1:account:account-fixture',JSON.stringify({learn:{profileName:'保留的个人昵称'},rate:1.2}));
     `);
     const p=await ctx.newPage(),errors=[];
     p.on('pageerror',e=>errors.push(e.message));
     await p.goto(base);await ready(p,'#loginform');await closed(p);
     assert.equal(await p.getByText('以前在这台设备上学过？',{exact:false}).count(),0);
     assert.equal(await p.getByText('用吉他学英语。登录后继续你的学习进度。',{exact:true}).count(),0);
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert.equal(await p.getByRole('button',{name:'首页',exact:true}).count(),0);
     await p.keyboard.press('Escape');await closed(p);
     await p.locator('#lg-u').fill('student@example.invalid');
     await p.locator('#lg-p').fill('bad-pass');
     await p.locator('#loginform button').click();await p.getByText('邮箱或密码有误').waitFor();await closed(p);
     await p.locator('#lg-p').fill('fixture-pass');
     await p.locator('#loginform button').click();await ready(p,'#study-app');
     assert.ok(await p.locator('#authmask').isHidden());
     assert.equal(await p.locator('#lg-p').inputValue(),'');
     assert.deepEqual(await p.evaluate(()=>[D.rate,activeOwner,D.learn.profileName,D.custom.length]),[1.2,'account:account-fixture','保留的个人昵称',0]);
     await p.reload();await ready(p,'#study-app');
     assert.equal(await p.locator('#authmask').isHidden(),true);
     await p.locator('#btnOut').click();await ready(p,'#loginform');await closed(p);
     assert.equal(await p.evaluate(()=>stored(KEY+':guest').custom[0].w),'guest marker');
     await p.locator('#authswitch').click();await ready(p,'#signform');
     assert.equal(await p.locator('#loginform').isHidden(),true);
     await p.locator('#sg-u').fill('新昵称');
     await p.locator('#sg-e').fill('student@example.invalid');
     await p.locator('#sg-p').fill('fixture-pass');
     await p.locator('#sg-send').click();await ready(p,'#sg-c');
     await p.locator('#sg-c').fill('000000');await p.locator('#sg-ok').click();await p.getByText('验证码有误').waitFor();await closed(p);
     await p.locator('#sg-c').fill('123456');await p.locator('#sg-ok').click();await ready(p,'#study-app');
     assert.equal(await p.locator('#sg-p').inputValue(),'');
     assert.deepEqual(errors,[]);await ctx.close();console.log(width+' pass: gated login and OTP, refresh, logout, history preserved');
   }
   const slow=await context(browser,390,'window.fixtureSlow=true');const a=await slow.newPage();await a.goto(base);await closed(a);
   assert.match(await a.locator('#auterr').innerText(),/正在检查/);
   await a.evaluate(()=>window.finishCheck());await ready(a,'#loginform');await closed(a);await slow.close();
   const offline=await context(browser,390,'','blocked');const b=await offline.newPage();await b.goto(base);await ready(b,'#authretry');await closed(b);
   assert.match(await b.locator('#auterr').innerText(),/连不上账号服务/);await offline.close();
   console.log('pass: no first-paint content, fail-closed if SDK is unavailable');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
