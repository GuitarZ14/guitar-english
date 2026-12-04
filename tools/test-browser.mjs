import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const output=process.env.GE_EVIDENCE_DIR||'/tmp/guitar-english-acceptance';fs.mkdirSync(output,{recursive:true});
const base=process.env.GE_TEST_URL||'http://127.0.0.1:8765/';
const b=await browser(),checks=[],layouts=[];
const run=b.evaluate;
const click=action=>run(`document.querySelector('[data-action="${action}"]').click()`);
const reset='ses=null;ws=null;UID=null;DB=null;D=ensureData(initialData());tab="today";';
async function check(name,fn){await fn();checks.push({name,result:'passed'});console.log('PASS',name)}
try{
 await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await b.call('Network.enable');await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(base);
 await check('real Chrome loads root, brand and all navigation',async()=>{assert.equal(await run('S.length'),514);assert.equal(await run('document.querySelectorAll("#tabs button").length'),6);assert.equal(await run('getComputedStyle(document.body).backgroundColor'),'rgb(247, 242, 232)')});
 await check('all non-home routes and training stages expose a home button that safely resumes',async()=>{
  const routes=['study','setup','words','review','mistakes','favorites','bank','progress','plan','profile','settings','scenarios','special','about','data','friends'];
  for(const width of [1440,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
   for(const route of routes){
    await run('go('+JSON.stringify(route)+')');
    assert.ok(await run('(()=>{const t=document.querySelector(".return-home");return t?.checkVisibility()&&t.offsetHeight>=44&&t.getBoundingClientRect().right<=innerWidth})()'),route+' '+width);
   }
   for(const stage of ['keywords','chunks','listening','test','speaking']){
    await run(reset+'beginSession([39],"导航测试");ses.stage='+JSON.stringify(stage)+';step()');
    assert.equal(await run('document.querySelectorAll(".return-home").length'),1,stage);
    const round=await run('ses.id');await click('return-home');
    assert.equal(await run('tab'),'today');assert.equal(await run('document.querySelectorAll(".return-home").length'),0);
    assert.equal(await run('document.activeElement.tagName'),'H1');
    await click('resume');assert.equal(await run('ses.id'),round);assert.equal(await run('ses.stage'),stage);
   }
  }
  await run(reset+'go("words");startWords("recall",false,ALL().slice(0,2));ws.i=1;ws.draft="draft word";wordStep()');
  const original=await run('ws.id');await click('return-home');assert.equal(await run('tab'),'today');
  await b.open(base);await click('resume-words');assert.equal(await run('ws.id'),original);
  assert.equal(await run('ws.i'),1);assert.equal(await run('ws.draft'),'draft word');await click('return-home');
  await b.open(new URL('v2/',base).href);
  assert.ok(await run('document.querySelector("a.beta-home").checkVisibility()'));
  await run('document.querySelector("a.beta-home").click()');await b.open(base);
  await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await run(reset+'clearWordPause();home()');
 });
 await check('renaming in My profile updates the login strip immediately without showing an email',async()=>{
  await run(reset+'cloudbase={};CB={};UID="fixture";activeOwner="account:fixture";NICK="fixture@example.invalid";acct();go("profile")');
  assert.match(await run('document.getElementById("acct").innerText'),/Guitar English 学员/);
  await click('edit-profile');
  await run('document.querySelector("#profile-name").value="RainyZ"');
  await click('profile-save');
  assert.match(await run('document.getElementById("acct").innerText'),/RainyZ/);
  assert.doesNotMatch(await run('document.getElementById("acct").innerText'),/fixture@example/);
  await run('UID=null;switchOwner("guest");acct();CB=null;delete window.cloudbase');
 });
 await check('homepage gives words and sentences equal size and keyboard order on desktop and mobile',async()=>{
  for(const width of [1440,1024,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
   await run(reset+'clearWordPause();home()');
   const info=await run(`Array.from(document.querySelectorAll('.training-tile')).map(el=>{const box=el.getBoundingClientRect(),primary=el.querySelector('.primary'),labels=[...el.querySelectorAll('select')].map(x=>x.getAttribute('aria-label'));return {x:box.x,y:box.y,w:box.width,h:box.height,title:el.querySelector('h2').textContent,primary:primary.getBoundingClientRect().width,labels}})`);
   assert.deepEqual(info.map(x=>x.title),['单词训练','句子训练']);
   assert.equal(info[0].w,info[1].w);assert.equal(info[0].h,info[1].h);assert.equal(info[0].primary,info[1].primary);
   assert.deepEqual(info[0].labels,['单词主题','单词难度','单词数量']);assert.deepEqual(info[1].labels,['句子主题','句子难度','句子数量']);
   assert.ok(width>820?info[0].x<info[1].x&&info[0].y===info[1].y:info[0].y<info[1].y&&info[0].x===info[1].x);
   await run('beginSession([2,3],"首页断点");go("today")');
   assert.equal(await run('document.querySelector("[data-action=resume]").textContent'),'继续句子训练');
   assert.ok(await run('(()=>{const [w,s]=document.querySelectorAll(".training-tile");return w.offsetHeight===s.offsetHeight})()'));
  }
  await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 });
 await check('separate homepage settings persist and govern actual word and sentence practice',async()=>{
  const pick=(key,value)=>run(`(()=>{const s=document.querySelector('[data-training-pref="${key}"]');s.value='${value}';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await run(reset+'clearWordPause();home()');
  for(const [k,v] of Object.entries({'word-topic':'d','word-difficulty':'practice','word-count':'10',topic:'g',difficulty:'intermediate',count:'12'}))await pick(k,v);
  assert.equal(await run('document.activeElement.dataset.trainingPref'),'count');
  assert.deepEqual(await run('[D.wtopic,D.wdifficulty,D.wcount,D.stopic,D.difficulty,D.scount,D.goal]'),['d','practice',10,'g','intermediate',12,30]);
  await b.open(base);
  assert.deepEqual(await run('Array.from(document.querySelectorAll(".training-tile select")).map(x=>x.value)'),['d','practice','10','g','intermediate','12']);
  await click('word-train');
  assert.equal(await run('ws.ids.length'),10);assert.equal(await run('ws.mode'),'memory');
  assert.ok(await run('ws.ids.every(k=>{const w=ALL().find(x=>kk(x)===k);return (wordTrainingTopic(w)&2)&&wordTrainingDifficulty(w)==="practice"})'));
  const id=await run('ws.id');await click('return-home');await click('resume-words');assert.equal(await run('ws.id'),id);await click('return-home');
  await click('start');assert.equal(await run('ses.ids.length'),12);assert.equal(await run('ses.difficulty'),'intermediate');assert.ok(await run('ses.ids.every(i=>S[i].t==="g")'));
  await run(reset+'clearWordPause();home()');
 });
 await check('word filters preserve four modes, daily new-word goals and unfiltered review',async()=>{
  await run(reset+'clearWordPause();D.wtopic="d";D.wdifficulty="beginner";D.wcount=10;D.goal=10;go("words")');
  for(const a of ['word-memory','word-recall','word-listening','word-context'])assert.equal(await run(`document.querySelectorAll('[data-t="${a}"]').length`),1);
  const themeCounts=await run('["g","d","mix"].map(t=>["beginner","intermediate","practice"].map(level=>{D.wtopic=t;D.wdifficulty=level;return trainingWordQueue("memory").length}))');
  assert.ok(themeCounts.flat().every(n=>n===10),JSON.stringify(themeCounts));
  assert.equal(await run('D.goal=30;D.wcount=20;trainingWordQueue("memory").length'),20);
  await run('D.goal=10;D.wtopic="d";D.wdifficulty="practice";D.W.note={s:1,t:1};wh().n=9');
  assert.equal(await run('trainingWordQueue("memory").length'),1);
  assert.ok(await run('!trainingWordQueue("memory").some(x=>kk(x)==="note")'));
  await run('startWords("memory",true)');assert.deepEqual(await run('ws.ids'),['note']);
  await run(reset+'clearWordPause();home()');
 });
 await check('desktop click starts beginner with keywords; keyword/chunk controls are wired',async()=>{await run(reset+'home()');const bounds=await run('(()=>{let r=document.querySelector("[data-action=start]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');await b.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...bounds});await b.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...bounds});assert.equal(await run('ses.stage'),'keywords');await run(reset+'beginSession([2],"浏览器验收")');await click('next');assert.equal(await run('ses.stage'),'chunks');await run('handleAction("subtitles",{dataset:{value:"none"}})');assert.equal(await run('document.querySelector("#view").innerText.includes(S[2].e)'),false);await click('next');assert.equal(await run('ses.mode'),'subtitle')});
 await check('514 lessons surface in the main sentence bank; screenshot sentence has three chunks',async()=>{
  await run(reset+'go("bank");var x=document.getElementById("bank-search");x.value="The solo is played over";x.dispatchEvent(new Event("input",{bubbles:true}));');
  const details='[data-bank-lesson="39"]';
  assert.equal(await run('document.querySelectorAll('+JSON.stringify(details)+').length'),1);
  await run('document.querySelector('+JSON.stringify(details+' summary')+').click()');
  assert.ok(await run('document.querySelector('+JSON.stringify(details)+').innerText.includes("举一反三")'));
  await click('single');await click('next');
  assert.equal(await run('document.querySelectorAll("[data-chunk-row]").length'),3);
  assert.ok(await run('!document.getElementById("view").innerText.includes("待补充")'));
  await click('next');
 });
 await check('listening modes are visible above the player and Next is paired with Back at desktop and mobile widths',async()=>{
  for(const width of [1440,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
   await run(reset+'beginSession([39],"试听");nextStage();nextStage()');
   for(const mode of ['subtitle','keyword','blind']){
    await run('document.querySelector("[data-action=mode][data-value='+mode+']").click()');
    const state=await run(`(()=>{const m=document.querySelector('.listening-selector'),p=document.querySelector('[data-audio-id=sentence]'),btn=document.querySelector('.training-actions [data-action=test]'),h=document.querySelector(ses.mode==='blind'?'.listening-help':'.listening-support>.card'),buttons=[...m.querySelectorAll('button')];return {count:buttons.length,visible:buttons.every(x=>x.checkVisibility()&&x.offsetHeight>=44&&x.offsetWidth>=44),active:buttons.find(x=>x.getAttribute('aria-pressed')==='true').dataset.value,above:m.getBoundingClientRect().bottom<=p.getBoundingClientRect().top,below:btn.getBoundingClientRect().top>=h.getBoundingClientRect().bottom,width:btn.offsetWidth,duplicate:document.querySelectorAll('[data-action=test]').length,questions:document.querySelectorAll('[data-action=answer]').length,sameRow:!!btn.parentElement.querySelector('[data-action=back]')}})()`);
    assert.equal(state.count,3);assert.equal(state.active,mode);assert.ok(state.visible&&state.above&&state.below,JSON.stringify(state));
    assert.equal(state.duplicate,1);assert.equal(state.questions,0);assert.ok(state.sameRow);assert.ok(state.width<=220);
   }
   await click('test');assert.equal(await run('ses.stage'),'test');
  }
  await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await run(reset+'beginSession([2],"恢复测试入口");nextStage();nextStage()');
 });
 await check('four sequential hints, wrong answer, retry and refresh preserve first submission',async()=>{for(let i=0;i<4;i++)await click('hint');assert.equal(await run('itemState().hint'),4);await click('test');await run('Array.from(document.querySelectorAll("[data-action=answer]")).find(x=>+x.dataset.value===1).click()');assert.equal(await run('D.hist[td()].n'),1);assert.equal(await run('Object.values(D.learn.events).find(e=>e.type==="answer").independent'),false);await click('retry');await run('Array.from(document.querySelectorAll("[data-action=answer]")).find(x=>+x.dataset.value===0).click()');assert.equal(await run('D.hist[td()].n'),1);const round=await run('ses.id');await b.open(base);await click('resume');assert.equal(await run('ses.id'),round);assert.equal(await run('itemState().hint'),4);assert.equal(await run('D.hist[td()].n'),1);assert.equal(await run('itemState().results.subtitle.correct'),false);assert.equal(await run('D.box[2].due'),await run('tomorrow(1)'))});
 await check('one understanding quiz leads directly to speaking and report',async()=>{await click('to-speaking');assert.equal(await run('ses.stage'),'speaking');assert.equal(await run('document.querySelectorAll("[data-action=answer]").length'),0);await click('speaking-manual');assert.equal(await run('D.learn.session'),null);assert.equal(await run('D.hist[td()].n'),1);assert.ok((await run('document.querySelector("#view").innerText')).includes('训练已完成'))});
 await check('search, favorites, global due review, vocabulary modes, import and settings',async()=>{await run('go("bank");var input=document.getElementById("bank-search");input.value="慢慢弹这个和弦";input.dispatchEvent(new Event("input",{bubbles:true}))');assert.equal(await run('document.querySelectorAll("[data-action=single]").length'),1);await click('favorite');await run('go("favorites")');assert.ok((await run('document.querySelector("#view").innerText')).includes('Play the chord slowly'));await run('D.stopic="d";D.box[2].due=td();go("review")');await run('document.querySelector("[data-t=review-sentences]").click()');assert.equal(await run('ses.ids[0]'),2);await run('go("words");document.getElementById("word-import").value="test phrase,测试词组\\nnote,重复词";handleAction("word-import")');assert.ok(await run('D.custom.some(x=>x.w==="test phrase")'));assert.equal(await run('ALL().filter(x=>kk(x)==="note").length'),1);for(const mode of ['memory','recall','listening','context']){await run(`ses=null;ws=null;startWords('${mode}',false,[ALL()[0]])`);assert.equal(await run('ws.mode'),mode);await click('word-reveal');await run('document.querySelector("[data-action=word-rate][data-value=known]").click()')}await run('go("settings");handleAction("difficulty",{dataset:{value:"intermediate"}})');assert.equal(await run('D.difficulty'),'intermediate')});
 await check('word cards show the right meanings and several examples only after reveal',async()=>{
  for(const width of [1440,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
   await run(reset+'startWords("memory",false,[ALL().find(x=>kk(x)==="as long as")])');
   assert.equal(await run('document.querySelector(".word-sense-guide")'),null);
   await click('word-reveal');
   const record=await run(`(()=>{const g=document.querySelector('.word-sense-guide');return {groups:[...g.querySelectorAll('.sense-block')].map(e=>e.innerText),overflow:document.documentElement.scrollWidth>innerWidth}})()`);
   assert.ok(!record.overflow);assert.ok(record.groups.length>=2);assert.match(record.groups[0],/只要/);
   assert.doesNotMatch(record.groups[0],/as long as possible/);assert.ok(record.groups.slice(1).some(x=>x.includes('as long as possible')));
   await run(reset+'startWords("memory",false,[ALL().find(x=>kk(x)==="in order to")])');await click('word-reveal');
   assert.ok(await run('document.querySelectorAll(".sense-examples li").length')>=3);
   await run(reset+'startWords("context",false,[ALL().find(x=>kk(x)==="as long as")])');
   assert.ok(await run('ws.choices.some(x=>kk(x)==="as long as"&&x.z.includes("只要"))'));
   assert.doesNotMatch(await run('document.querySelector(".wordcard").innerText'),/as long as possible/);
  }
  await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await run(reset+'home()');
 });
 await check('vocabulary example audio leaves room for readable text at desktop and phone widths',async()=>{
  for(const width of [1440,390,320]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<=390});
   await run(reset+'startWords("memory",false,[ALL().find(x=>kk(x)==="otherwise")])');await click('word-reveal');
   const rows=await run(`[...document.querySelectorAll('.example-audio-line')].map(row=>{
    const [text,player]=row.children,t=text.getBoundingClientRect(),p=player.getBoundingClientRect(),r=row.getBoundingClientRect(),button=player.querySelector('button').getBoundingClientRect();
    return {fits: t.width>=r.width-54&&t.height<180&&t.right<=p.left&&button.right<=r.right+.5,buttonWidth:button.width,text:text.textContent};
   })`);
   assert.equal(rows.length,6);assert.match(rows[0].text,/Save a copy now/);
   for(const row of rows){assert.ok(row.fits,width+'px: '+row.text);assert.equal(row.buttonWidth,44)}
   assert.ok(await run('document.documentElement.scrollWidth<=innerWidth'));
  }
  await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await run(reset+'home()');
 });
 await check('audio failure is visible; no microphone and text fallback do not grant automatic ability',async()=>{await run(reset+'beginSession([2],"音频异常");ses.stage="speaking";step();audioFailure()');assert.equal(await run('document.querySelector(".audio-error").hidden'),false);await run('window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;recognize()');assert.equal(await run('document.getElementById("recognition-feedback").hidden'),false);await click('speaking-manual');assert.equal(await run('Object.values(D.learn.events).find(e=>e.type==="expression").automatic'),false)});
 await check('mock recognition flags the two uncertain words without issuing a pronunciation score',async()=>{
  await run(reset+`beginSession([39],"跟读核对");ses.stage="speaking";step();
   window.SpeechRecognition=function(){this.start=()=>{this.onresult({results:[[{transcript:'the solo is played over the same cold progressions as the verse'}]]});this.onend()};this.abort=()=>{}};`);
  await click('recognize');
  const text=await run('document.getElementById("recognition-feedback").textContent');
  assert.match(text,/「chord」被识别为「cold」/);assert.match(text,/「progression」被识别为「progressions」/);
  assert.match(text,/不是发音评分/);
  assert.equal(await run('Object.values(D.learn.events).filter(e=>e.type==="expression").length'),0);
  await run('delete window.SpeechRecognition');
 });
 await check('accuracy opens a precise inline gloss on mouse hover, keyboard focus and mobile tap',async()=>{
  const setup=reset+'startWords("memory",false,[ALL().find(x=>kk(x)==="at the beginning")]);ws.revealed=true;wordStep()';
  const find='[data-word-tip*="准确性"]';
  await run(setup);
  assert.ok(await run('Array.from(document.querySelectorAll(".sense-examples li")).some(e=>e.innerText.includes("at the beginning, because accuracy always comes first."))'));
  const p=await run(`(()=>{const e=document.querySelector(${JSON.stringify(find)});e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await b.call('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
  assert.match(await run('document.querySelector("#word-tooltip").innerText'),/准确性.*弹得准/);
  await b.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});
  assert.equal(await run('document.querySelector("#word-tooltip").hidden'),true);
  await run(`document.querySelector(${JSON.stringify(find)}).focus()`);
  assert.equal(await run('document.querySelector("#word-tooltip").hidden'),false);
  await run('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  assert.equal(await run('document.querySelector("#word-tooltip").hidden'),true);
  await b.call('Emulation.setDeviceMetricsOverride',{width:320,height:800,deviceScaleFactor:1,mobile:true});
  await b.call('Emulation.setTouchEmulationEnabled',{enabled:true});await run(setup);
  const t=await run(`(()=>{const e=document.querySelector(${JSON.stringify(find)});e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await b.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[t]});
  await b.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await run('(()=>{const t=document.getElementById("word-tooltip");const r=t.getBoundingClientRect();return !t.hidden&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()'));
  assert.equal(await run('Object.keys(D.learn.events).length'),0);
  await run('go("today")');assert.equal(await run('document.getElementById("word-tooltip").hidden'),true);
  await b.call('Emulation.setTouchEmulationEnabled',{enabled:false});await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await run('clearWordPause()');
 });
 // Detailed play/pause/loop/rate/native checks live in test-audio-player.mjs.
 await check('shared player route cancellation preserves the learning flow',async()=>{await run(reset+'beginSession([2],"audio");nextStage();nextStage()');assert.equal(await run('document.querySelectorAll(".audio-player").length'),1);await run('go("today")');assert.equal(await run('audio.source'),null);assert.equal(await run('audio.state'),'已停止')});
 await check('in-session difficulty, manual relearning and scenario text practice',async()=>{
  await run(reset+'beginSession([2],"调节难度");document.querySelector("#view details").open=true;');
  await run('handleAction("difficulty",{dataset:{value:"intermediate"}})');assert.equal(await run('ses.difficulty'),'intermediate');
  await click('difficulty-hard');assert.equal(await run('ses.stage'),'keywords');assert.equal(await run('mastery(2).level'),0);
  await run('go("scenarios");document.getElementById("scenario-input").value="Could you slow down, please?";handleAction("scenario-finish")');assert.equal(await run('Object.values(D.learn.events).filter(x=>x.type==="scenario").length'),1);await click('dialog-close');
 });
 await check('mobile touch starts training and hides bottom navigation',async()=>{
  await b.call('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true});await b.call('Emulation.setTouchEmulationEnabled',{enabled:true});await run(reset+'home();document.querySelector("[data-action=start]").scrollIntoView({block:"center"})');
  const point=await run('(()=>{const r=document.querySelector("[data-action=start]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await b.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await b.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await b.sleep(100);assert.equal(await run('ses.stage'),'keywords');assert.equal(await run('getComputedStyle(document.querySelector(".foot")).display'),'none');
 });
 await check('reopening an answered listening question restores feedback without duplicate scoring',async()=>{
  for(const mode of ['keyword','blind']){
   await run(reset+`beginSession([2],"已答听力回归");ses.mode="${mode}";ses.stage="listening";step()`);
   await run('Array.from(document.querySelectorAll("[data-action=answer]")).find(x=>Number(x.dataset.value)===1).click()');
   assert.equal(await run('ses.stage'),'test');
   const first=await run('JSON.stringify(itemState().results[ses.mode])');
   const history=await run('JSON.stringify(D.hist)');
   for(const viaMode of [false,true]){
    if(viaMode)await run(`handleAction("mode",{dataset:{value:"${mode}"}})`);else await click('back');
    assert.equal(await run('ses.stage'),'listening');
    await run('Array.from(document.querySelectorAll("[data-action=answer]")).find(x=>Number(x.dataset.value)===0).click()');
    assert.equal(await run('ses.stage'),'test');
    assert.equal(await run('document.querySelectorAll("[data-action=answer]:disabled").length'),3);
    assert.equal(await run('JSON.stringify(itemState().results[ses.mode])'),first);
    assert.equal(await run('JSON.stringify(D.hist)'),history);
    assert.equal(await run('Object.values(D.learn.events).filter(e=>e.type==="answer").length'),1);
   }
  }
 });
 const states=[
 ['01-home','home()'],['02-study-center','go("study")'],['03-training-setup','beginSession([2,3],"断点示例");go("setup")'],
 ['04-keyword-preview','beginSession([2,3],"布局验收")'],['05-phrase-chunks','beginSession([2],"布局验收");nextStage()'],['06-subtitle-listening','beginSession([2],"布局验收");nextStage();nextStage()'],
 ['07-keyword-hints','beginSession([2],"布局验收");ses.stage="listening";ses.mode="keyword";itemState().hint=2;step()'],['08-blind-listening','beginSession([2],"布局验收","blind")'],
 ['09-comprehension-correct','beginSession([2],"布局验收");ses.stage="test";submitAnswer(0)'],['10-comprehension-retry','beginSession([2],"布局验收");ses.stage="test";submitAnswer(1)'],
 ['11-speaking','beginSession([2],"布局验收");ses.stage="speaking";step()'],['12-training-report','beginSession([2],"布局验收");ses.stage="test";submitAnswer(0);done()'],
 ['13-vocabulary-modes','words()'],['14-vocabulary-card','startWords("memory",false,[ALL()[0]]);ws.revealed=true;wordStep()'],
 ['15-review-center','D.box[2]={b:0,due:td()};D.W.note={s:0,t:1};go("review")'],['16-mistakes','eventOnce({id:"fixture",type:"answer",sid:2,first:true,correct:false,round:"fixture",mode:"subtitle"});go("mistakes")'],
 ['17-sentence-library','bankSearch="";bankPage=0;go("bank")'],['18-favorites','D.learn.favorites["s:2"]={value:true,at:1};go("favorites")'],['19-study-plan','go("plan")'],['20-learning-progress','go("progress")'],['21-classroom-dialogue','go("scenarios")'],['22-profile','go("profile")'],['23-settings','go("settings")'],['24-review-empty','go("review")'],
 ['25-active-recall','startWords("recall",false,[ALL()[0]])'],['26-vocabulary-listening','startWords("listening",false,[ALL()[0]])'],['27-vocabulary-context','startWords("context",false,[ALL()[0]])'],
 ['28-sentence-review','D.box[2]={b:0,due:td()};beginSession(due(),"到期句子复习");nextStage();nextStage()'],['29-word-review','D.W.note={s:0,t:1};startWords("memory",true)'],['30-active-expression','beginSession([2],"表达","expression")'],['31-pause-session','beginSession([2],"暂停");pause()'],['32-audio-unavailable','beginSession([2],"设备异常");ses.stage="listening";step();audioFailure()']
 ];
 for(const width of (process.env.GE_ONLY_FLOWS?[]:[320,375,390,768,1024,1440])){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<701});
  for(const [id,setup]of states){
   await run(`document.getElementById('app-dialog').close();${reset}${setup}`);
   const metrics=await run(`({overflow:document.documentElement.scrollWidth>innerWidth,scrollWidth:document.documentElement.scrollWidth,width:innerWidth,smallTargets:[...document.querySelectorAll('button,input,select')].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden'&&(e.getBoundingClientRect().width<(e.matches('.word-lookup')?23.9:43.9)||e.getBoundingClientRect().height<(e.matches('.word-lookup')?23.9:43.9))).map(e=>({text:e.innerText.slice(0,30),w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})),focus:document.body.classList.contains('training'),navVisible:getComputedStyle(document.querySelector('.foot')).display!=='none'})`);
   if(width<=390){
    await run('window.scrollTo(0,document.documentElement.scrollHeight)');
    const bottom=await run(`(()=>{const controls=[...document.querySelectorAll('#view button')].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().height>0);const last=controls[controls.length-1];const overlay=document.querySelector(document.body.classList.contains('training')?'#speedbar':'.foot');return {last:last?last.getBoundingClientRect().bottom:0,overlay:overlay&&getComputedStyle(overlay).display!=='none'?overlay.getBoundingClientRect().top:innerHeight}})()`);
    assert.ok(bottom.last<=bottom.overlay+1, id+' bottom control overlaps fixed navigation at '+width+': '+JSON.stringify(bottom));await run('window.scrollTo(0,0)');
   }
   layouts.push({id,width,...metrics});
   if(width===390||width===1440)await b.screenshot(path.join(output,`${width}-${id}.png`));
  }
  console.log('LAYOUT',width,'32 states checked');
 }
 fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify({checks,layouts,exceptions:b.errors,fixture:'Isolated temporary Chrome profile; synthetic learning/audio fixtures only. No cloud writes; no physical mobile/audio acceptance.'},null,2));
 assert.equal(layouts.filter(x=>x.overflow).length,0,JSON.stringify(layouts.filter(x=>x.overflow)));
 assert.equal(layouts.filter(x=>x.width<=390&&x.smallTargets.length).length,0,JSON.stringify(layouts.filter(x=>x.width<=390&&x.smallTargets.length)));
 assert.equal(b.errors.length,0,JSON.stringify(b.errors));
 console.log(`${checks.length} browser flows; ${layouts.length} responsive states; no overflow, no runtime exceptions; screenshots: ${output}`);
}finally{await b.close()}
