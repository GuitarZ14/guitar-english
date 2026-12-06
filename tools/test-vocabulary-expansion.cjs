'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8798/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block',hasTouch:width<500});
   const failures=[];
   p.on('pageerror',e=>failures.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{
    const voices=[{lang:'en-US',name:'local-US',localService:true},{lang:'en-GB',name:'local-GB',localService:true},{lang:'en-GB',name:'remote-GB',localService:false}];
    window.voiceFixture=voices;window.spoken=[];
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:function(t){this.text=t},configurable:true});
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>voices,cancel(){},speak(u){window.spoken.push({locale:u.lang,local:u.voice?.localService,rate:u.rate,text:u.text});u.onstart?.();setTimeout(()=>u.onend?.(),20)}},configurable:true});
   });
   await p.goto(url);
   await p.evaluate(()=>{afterLogin({uid:'mock-expansion',name:'模拟学员'});D=ensureData(initialData());go('words')});
   assert.equal(await p.evaluate(()=>builtinWordCount()),3000);
   const counts=await p.evaluate(()=>{
    const all=Array.from(new Map(ALL().filter(x=>wordEntryKind(x)==='word').map(x=>[kk(x),x])).values());
    D.wtopic='d';
    const daily=all.filter(x=>wordTrainingTopic(x)&2).length,dailyPractice=all.filter(x=>(wordTrainingTopic(x)&2)&&wordTrainingDifficulty(x)==='practice').length;
    D.wtravel=true;wordKind='word';D.wcount=30;
    const levels=['beginner','intermediate','practice'].map(level=>{
     D.wdifficulty=level;
     const x=all.filter(x=>!!travelWordMap[kk(x)]&&wordTrainingDifficulty(x)===level);
     const samples=Array.from({length:16},(_,i)=>trainingWordQueue('memory','seed'+i));
     const correct=samples.every(q=>q.length===30&&new Set(q.map(kk)).size===30&&q.every(x=>travelWordMap[kk(x)]&&wordTrainingDifficulty(x)===level));
     return [x.length,correct,samples[0].filter(x=>plannedWordGroup(x)==='adverb').length];
    });
    D=ensureData(initialData());
    return {daily,dailyPractice,levels,ipa:expandedWords.every(x=>x.us.length&&x.uk.length)};
   });
   assert.ok(counts.daily>2400&&counts.dailyPractice>400&&counts.ipa,JSON.stringify(counts));
   assert.ok(counts.levels.every(([n,ok,a])=>n>=80&&ok&&a<=5),JSON.stringify(counts));
   await p.getByLabel('单词主题').selectOption('t');
   assert.equal(await p.evaluate(()=>D.wtravel),true);
   await p.getByRole('button',{name:'固定词组',exact:true}).click();
   assert.equal(await p.getByLabel('词组主题').locator('option[value=t]').count(),0);
   await p.getByRole('button',{name:'单词',exact:true}).click();
   assert.equal(await p.getByLabel('单词主题').inputValue(),'t');
   const card=async(head,mode='memory')=>{
    await p.evaluate(([head,mode])=>{go('words');startWords(mode,false,[ALL().find(x=>kk(x)===head)])},[head,mode]);
   };
   await card('track your progress');
   assert.equal(await p.locator('.wordcard [lang=en-fonipa]').count(),0);
   assert.equal(await p.locator('[data-audio-id="word-card"]').count(),1);
   await card('repertoire');
   assert.equal(await p.locator('.wordcard [lang=en-fonipa]').count(),2);
   const uk=p.waitForResponse(r=>r.url().endsWith('/audio/british-vocab-v1/repertoire.mp3')&&r.ok());
   await p.getByRole('button',{name:'播放英式repertoire发音'}).click();
   await uk;await p.waitForFunction(()=>audio.usingMedia&&['playing','ended'].includes(audio.phase));
   const us=p.waitForResponse(r=>r.url().endsWith('/audio/heart-vocab-v1/31d8f52f00ad8e86.mp3')&&r.ok());
   await p.getByRole('button',{name:'播放美式repertoire发音'}).click();
   await us;await p.waitForFunction(()=>audio.source.locale==='en-US'&&audio.usingMedia&&['playing','ended'].includes(audio.phase));
   assert.equal(await p.evaluate(()=>audio.media.playbackRate),1);
   await card('repertoire','listening');
   assert.equal(await p.locator('.wordcard [lang=en-fonipa]').count(),0);
   await card('pick up on');
   await p.getByRole('button',{name:'显示答案'}).click();
   const lookup=p.getByRole('button',{name:'chorus，查看释义'}).first();
   if(width===1440)await lookup.hover();else await lookup.tap();
   const tip=p.getByRole('dialog',{name:'chorus',exact:true});
   assert.equal(await tip.locator('[lang=en-fonipa]').count(),2);
   assert.match(await tip.innerText(),/副歌/);
   const rp=p.waitForResponse(r=>r.url().endsWith('/audio/british-vocab-v1/chorus.mp3')&&r.ok());
   await tip.getByRole('button',{name:'播放英式chorus发音'}).click();await rp;
   await tip.getByRole('button',{name:'收藏chorus',exact:true}).click();
   assert.equal(await tip.getByRole('button',{name:'取消收藏chorus'}).getAttribute('aria-pressed'),'true');
   await p.keyboard.press('Escape');
   assert.equal(await tip.isVisible(),false);
   const st=await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events]));
   await p.evaluate(()=>go('review'));
   await p.getByRole('button',{name:'我的收藏',exact:true}).click();
   await p.getByRole('button',{name:/^单词 \d+$/}).click();
   assert.match(await p.locator('.collection-page').innerText(),/chorus/);
   assert.match(await p.locator('.collection-page').innerText(),/副歌/);
   await p.getByRole('button',{name:/开始复习/}).click();
   await p.getByRole('button',{name:'显示答案'}).click();
   assert.match(await p.locator('.word-sense-guide').innerText(),/副歌/);
   await p.getByRole('button',{name:'完成复习'}).click();
   assert.equal(await p.evaluate(()=>JSON.stringify([D.W,D.wh,D.learn.events])),st);
   await p.reload();
   await p.evaluate(()=>{afterLogin({uid:'mock-expansion',name:'模拟学员'});go('study-favorite-words')});
   assert.match(await p.locator('.collection-page').innerText(),/chorus/);
   await p.locator('.collection-page').getByRole('button',{name:'取消收藏'}).click();
   assert.match(await p.locator('.collection-page').innerText(),/还没有收藏/);
   // No substitution of another accent if the device lacks the requested voice.
   await card('airport');
   await p.getByRole('button',{name:'播放英式airport发音'}).click();
   assert.deepEqual(await p.evaluate(()=>window.spoken.at(-1)),{locale:'en-GB',local:true,rate:.8,text:'airport'});
   await p.evaluate(()=>window.voiceFixture.splice(1,1));
   await p.waitForFunction(()=>audio.phase==='ended');
   await p.getByRole('button',{name:'播放英式airport发音'}).click();
   assert.match(await p.locator('.accent-audio[data-audio-locale="en-GB"]').innerText(),/未安装可用的英式/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(failures,[]);
   console.log(width+'px PASS '+JSON.stringify(counts));
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
