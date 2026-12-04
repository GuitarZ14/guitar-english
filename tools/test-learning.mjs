// Test actual single-file app functions in a minimal DOM, without CloudBase access.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const elements=new Map(),storage=new Map();
function element(){return {innerHTML:'',textContent:'',hidden:false,value:'',dataset:{},classList:{toggle(){},add(){}},querySelector(){return element()},querySelectorAll(){return []},setAttribute(){},insertAdjacentHTML(){},focus(){},close(){}}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},querySelector(){return element()},querySelectorAll(){return []},addEventListener(){},body:element()};
const context={document,console,Date,Math,JSON,Set,Object,Array,Number,String,Intl,crypto:{randomUUID:()=>Math.random().toString(36).slice(2)},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>0,clearTimeout(){},window:{addEventListener(){},scrollTo(){},speechSynthesis:{cancel(){}}},speechSynthesis:{getVoices(){return []},cancel(){}}};
context.addEventListener=function(){};context.scrollTo=function(){};context.window=context;
vm.createContext(context);vm.runInContext(js,context);
const run=code=>vm.runInContext(code,context);let count=0;
function test(name,fn){fn();count++;console.log('PASS',name)}
function reset(){run('ses=null;ws=null;D=ensureData(initialData());activeOwner="guest";UID=null;DB=null;')}
test('syntax, protected source cardinality and safe new defaults',()=>{assert.equal(run('S.length'),514);assert.equal(run('ALL().length'),1769);assert.equal(run('D.difficulty'),'beginner');assert.equal(run('D.rate'),.8)});
test('word cards match examples to a sense, and missing examples are not guessed',()=>{
 reset();
 const audit=JSON.parse(run(`JSON.stringify(ALL().reduce((a,x)=>{
   const entry=wordSenses(x),n=entry.senses.reduce((sum,y)=>sum+y.examples.length,0);
   if(n)a.covered++;
   if(n>=2)a.multiple++;
   return a;
 },{covered:0,multiple:0}))`));
 assert.ok(audit.covered>0);assert.ok(audit.multiple>0);
 assert.match(run('wordExample({w:"as long as",z:"只要"}).gloss'),/只要/);
 assert.ok(!run('wordExample({w:"as long as",z:"只要"}).e').includes('as long as possible'));
 assert.ok(run('wordSenses({w:"as long as",z:"只要"}).senses.some(s=>s.examples.some(e=>e[0].includes("as long as possible")) )'));
 assert.ok(run('wordSenses({w:"in order to",z:"为了"}).senses.reduce((n,s)=>n+s.examples.length,0)')>=3);
 assert.equal(run('wordExample({w:"Intervals",z:"不可能匹配的释义xxx"})')?.e??null, null);
 assert.equal(run('wordExample({w:"made up no match",z:"占位"})'),null);
 console.log('DICTIONARY_COVERAGE',JSON.stringify(audit));
});
test('legacy data preserved; no inferred independent ability',()=>{run('D=ensureData({start:"2026-01-01",box:{2:{b:5,due:"2026-12-04"}},hist:{"2026-12-01":{n:9,ok:8}},W:{chord:{s:7,t:12345}},wh:{},custom:[],goal:30,rate:.9})');assert.equal(run('D.box[2].due'),'2026-12-04');assert.equal(run('mastery(2).level'),0);assert.equal(run('D.W.chord.t'),12345);assert.equal(run('D.hist["2026-12-01"].n'),9)});
test('all 514 lessons reconstruct spoken English and contain translated chunks and an answer',()=>{
 assert.equal(run('TEACHING_BANK.length'),514);
 assert.equal(run('Object.keys(COMPREHENSION).length'),514);
 run(`TEACHING_BANK.forEach(function(d,id){
   if(!d.c.length || d.c.map(x=>x[0]).join(" ")!==d.spoken || d.spoken!==(d.role?S[id].e.slice(d.role.length+1).trim():S[id].e))throw Error("Bad chunk "+id);
   if(!d.c.every(x=>x[1]) || !d.v.length || !d.p.length || d.examples.length!==2 || !d.note)throw Error("Bad lesson "+id);
   if(d.q.length!==5 || new Set(d.q.slice(1,4)).size!==3 || !/[\\u4e00-\\u9fff]/.test(d.q[0]))throw Error("Bad question "+id);
 })`);
});
test('new sessions use the teaching-bank question, older checkpoints retain their original question',()=>{
 reset();run('beginSession([39],"test");');assert.equal(run('comprehension(39).q'),run('TEACHING_BANK[39].q[0]'));
 run('delete ses.teachingBankVersion;checkpoint();ses=null;resume()');assert.equal(run('comprehension(39).q'),run('COMPREHENSION[39][0]'));
 run('itemState().questionLanguage="en"');assert.equal(run('comprehension(39).q'),run('S[39].q'));
});

test('shadowing compares transcript locally and never grades pronunciation',()=>{
 const text='the solo is played over the same cold progressions as the verse';
 const diffs=JSON.stringify(run('shadowCheck(TEACHING_BANK[39].spoken,'+JSON.stringify(text)+')'));
 assert.equal(diffs,'[["chord","cold"],["progression","progressions"]]');
 assert.match(run('shadowFeedback("Play a chord.","PLAY A CHORD!")'),/识别文字与原句一致/);
 assert.match(run('shadowFeedback("Play a chord.","Play chord")'),/未识别到「a」/);
 assert.match(run('shadowFeedback("Play a chord.","Play a good chord")'),/多识别出「good」/);
 assert.match(run('shadowFeedback("Play a chord.","play the chord")'),/不是发音评分/);
});
test('beginner new sentence starts with keywords, then chunks, never forced blind',()=>{reset();run('beginSession([2],"test");nextStage();nextStage()');assert.equal(run('ses.stage'),'listening');assert.equal(run('ses.mode'),'subtitle');assert.equal(run('mastery(2).level'),1)});
test('audio completion required for assisted listening evidence',()=>{run('ses.stage="test";submitAnswer(0)');assert.equal(run('mastery(2).level'),1);assert.equal(run('D.hist[td()].n'),1)});
test('unique events and retry do not inflate first-attempt history',()=>{const n=run('Object.keys(D.learn.events).length');run('submitAnswer(0)');assert.equal(run('Object.keys(D.learn.events).length'),n);run('itemState().retrying=true;submitAnswer(0)');assert.equal(run('D.hist[td()].n'),1);assert.equal(run('Object.values(D.learn.events).filter(e=>e.type==="answer"&&e.first).length'),1)});
test('subtitle and keyword count one learned sentence in a round',()=>{run('ses.mode="keyword";itemState().heard.keyword=true;submitAnswer(0)');assert.equal(run('D.hist[td()].n'),1);assert.equal(run('Object.values(D.learn.events).filter(e=>e.type==="answer"&&e.first).length'),2);assert.equal(run('D.box[2].b'),1);assert.equal(run('D.box[2].due'),run('tomorrow(1)'))});
test('wrong answer schedules exactly tomorrow without rewriting unrelated dates',()=>{reset();run('D.box[3]={b:4,due:"2027-02-01"};beginSession([2],"复习");ses.stage="test";submitAnswer(1)');assert.equal(run('D.box[2].due'),run('tomorrow(1)'));assert.equal(run('D.box[3].due'),'2027-02-01')});
test('review includes due items outside current topic',()=>{run('D.stopic="d";D.box[2].due=td()');assert.ok(run('due().includes(2)'))});
test('hint or source exposure disqualifies independent blind score',()=>{reset();run('beginSession([2],"test","blind");itemState().heard.blind=true;handleAction("hint");ses.stage="test";submitAnswer(0)');assert.equal(run('Object.values(D.learn.events).find(e=>e.type==="answer").independent'),false);assert.equal(run('mastery(2).level'),0)});
test('two distinct independent rounds promote L2 to L3; same-round retry does not',()=>{reset();run('eventOnce({id:"base",type:"foundation",sid:2});beginSession([2],"assist");ses.stage="test";ses.mode="subtitle";itemState().heard.subtitle=true;submitAnswer(0)');assert.equal(run('mastery(2).level'),2);run('D.learn.session=null;beginSession([2],"blind","blind");itemState().heard.blind=true;ses.stage="test";submitAnswer(0)');assert.equal(run('mastery(2).level'),2);run('itemState().retrying=true;submitAnswer(0)');assert.equal(run('mastery(2).level'),2);run('D.learn.session=null;beginSession([2],"blind","blind");itemState().heard.blind=true;ses.stage="test";submitAnswer(0)');assert.equal(run('mastery(2).level'),3)});
test('L4 requires explicit no-reference self-assessment after L3',()=>{run('eventOnce({id:"fake-expression",type:"expression",sid:2,accepted:false,noReference:true})');assert.equal(run('mastery(2).level'),3);run('eventOnce({id:"accepted-expression",type:"expression",sid:2,accepted:true,noReference:true,method:"manual-self-assessment"})');assert.equal(run('mastery(2).level'),4)});
test('relearning resets capability, simple preference never grants ability',()=>{run('eventOnce({id:"easy",type:"difficulty",sid:2,value:"easy"})');assert.equal(run('mastery(2).level'),4);run('eventOnce({id:"reset",type:"difficulty",sid:2,value:"relearn"})');assert.equal(run('mastery(2).level'),0)});
test('checkpoint restores round, hints, submitted answers and cursor',()=>{reset();run('beginSession([2,3],"test");itemState().hint=2;ses.stage="test";submitAnswer(1);var sessionId=ses.id;checkpoint();ses=null;resume()');assert.equal(run('ses.id'),run('sessionId'));assert.equal(run('itemState().hint'),2);assert.equal(run('itemState().results.subtitle.correct'),false);const n=run('D.hist[td()].n');run('submitAnswer(0)');assert.equal(run('D.hist[td()].n'),n)});
test('keyword and standalone word learning share original key and do not overwrite existing due',()=>{reset();run('beginSession([2],"test");var key=keywords(S[2])[0][0];D.W[key]={s:5,t:123456};addWordFromSentence(0,"unknown",true)');assert.equal(run('D.W[key].t'),123456);assert.equal(run('Object.keys(D.W).length'),1)});
test('every one of the 514 keyword previews has at least two distinct context-based entries',()=>{
 run(`S.forEach(function(s,id){const v=keywords(s);if(v.length<2||v.length>5||new Set(v.map(x=>x[0])).size!==v.length||v.some(x=>!x[0]||!x[1]))throw Error("Invalid keywords: "+id)})`);
});
test('hiking and mood get contextual keyword cards; explicit add works without a preexisting dictionary term',()=>{
 reset();run('beginSession([491],"徒步关键词");');
 assert.deepEqual(JSON.parse(run('JSON.stringify(keywords(S[491]).map(x=>x[0]))')),['hiking','mood','done wonders for']);
 assert.match(run('keywordsUI(S[491])'),/心情；情绪/);assert.doesNotMatch(run('keywordsUI(S[491])'),/想知道/);
 run('addWordFromSentence(1,"unknown",true);addWordFromSentence(1,"unknown",true);');
 assert.equal(run('ALL().filter(x=>kk(x)==="mood").length'),1);assert.ok(run('D.W.mood'));
});
test('word scheduling preserves legacy intervals and deduplicates event',()=>{reset();run('var x=ALL()[0];scheduleWord(x,"unknown","word1")');assert.equal(run('D.W.note.s'),0);assert.ok(run('D.W.note.t>Date.now()'));run('scheduleWord(x,"known","word1")');assert.equal(run('D.W.note.s'),0);assert.equal(run('D.wh[td()].n'),1)});
test('account isolation guest/A/B survives switches and reload without automatic guest import',()=>{reset();storage.clear();run('D.W.note={s:2,t:123};save();switchOwner("account:A");D.W.chord={s:3,t:456};save();switchOwner("account:B")');assert.equal(run('Object.keys(D.W).length'),0);run('switchOwner("guest")');assert.equal(run('D.W.note.t'),123);assert.equal(run('D.W.chord'),undefined);run('switchOwner("account:A")');assert.equal(run('D.W.chord.t'),456);run('load()');assert.equal(run('activeOwner'),'guest');assert.equal(run('D.W.note.t'),123)});
test('header and profile share the personal nickname, never the login email',()=>{
 reset();run('cloudbase={};CB={};UID="sample-id";activeOwner="account:sample-id";NICK="test@example.com";acct();profile()');
 assert.match(elements.get('acct').innerHTML,/Guitar English 学员/);
 assert.doesNotMatch(elements.get('acct').innerHTML,/@example/);
 run('document.getElementById("profile-name").value="RainyZ"');
 run('handleAction("profile-save")');
 assert.match(elements.get('acct').innerHTML,/RainyZ/);
 assert.match(elements.get('view').innerHTML,/RainyZ/);
 run('NICK="注册昵称";D.learn.profileName="";acct()');
 assert.match(elements.get('acct').innerHTML,/注册昵称/);
 run('UID=null;switchOwner("guest");acct()');
 assert.match(elements.get('acct').innerHTML,/未登录/);
 assert.doesNotMatch(elements.get('acct').innerHTML,/RainyZ|注册昵称/);
 run('CB=null;cloudbase=undefined');
});
test('sync merges events once; preserves due dates, word keys, baseline history and completed-session tombstone',()=>{reset();run('D.hist["2026-01-01"]={n:10,ok:7};D.learn.legacyHist=clone(D.hist);var a=clone(D),b=clone(D);a.learn.events.x={id:"x",type:"answer",first:true,round:"r",sid:2,day:td(),correct:true,at:1};b.learn.events.x=clone(a.learn.events.x);b.learn.events.y={id:"y",type:"answer",first:true,round:"r2",sid:3,day:td(),correct:false,at:2};a.W.note={s:2,t:111,updatedAt:1};b.W.note={s:3,t:222,updatedAt:2};a.learn.session={ids:[2],i:0};a.learn.sessionAt=1;b.learn.session=null;b.learn.sessionAt=2;D=mergeData(a,b)');assert.equal(run('D.hist[td()].n'),2);assert.equal(run('D.hist["2026-01-01"].n'),10);assert.equal(run('D.W.note.t'),222);assert.equal(run('D.learn.session'),null);run('D=mergeData(D,b)');assert.equal(run('D.hist[td()].n'),2)});
test('two consecutive errors lower ability and prefer foundation without granting manual easy credit',()=>{
 reset();run('eventOnce({id:"f",type:"foundation",sid:2});eventOnce({id:"s",type:"answer",sid:2,round:"r",first:true,mode:"subtitle",correct:true,listening:true});eventOnce({id:"w1",type:"answer",sid:2,round:"r1",first:true,mode:"blind",correct:false});eventOnce({id:"w2",type:"answer",sid:2,round:"r2",first:true,mode:"blind",correct:false});beginSession([2],"test")');
 assert.equal(run('mastery(2).level'),1);assert.equal(run('mastery(2).weak'),true);assert.equal(run('ses.stage'),'keywords');
});
test('reference exposure followed by expression mode cannot become independent speaking',()=>{
 reset();run('beginSession([2],"test");ses.stage="speaking";step();handleAction("speaking-mode",{dataset:{value:"expression"}})');assert.equal(run('itemState().reference'),true);
});
test('history rebuild is idempotent across repeated sync and two listening modes',()=>{
 reset();run('eventOnce({id:"h1",type:"answer",sid:2,round:"one",first:true,mode:"subtitle",correct:true});eventOnce({id:"h2",type:"answer",sid:2,round:"one",first:true,mode:"keyword",correct:true});var saved=clone(D);D=mergeData(D,saved);D=mergeData(D,saved)');assert.equal(run('D.hist[td()].n'),1);
});
test('completed session cannot be resurrected by a newer stale checkpoint from another device',()=>{
 reset();run('var a=clone(D),b=clone(D);a.learn.session={id:"finished",ids:[2],i:0};a.learn.sessionAt=100;b.learn.completedSessions.finished=50;b.learn.sessionAt=50;D=mergeData(a,b)');assert.equal(run('D.learn.session'),null);
});
test('per-setting timestamps survive a more recent unrelated study event',()=>{
 reset();run('var a=clone(D),b=clone(D);a.rate=.7;a.learn.preferences.rate={value:.7,at:100};a.updatedAt=100;b.rate=1;b.learn.preferences.rate={value:1,at:50};b.updatedAt=200;D=mergeData(a,b)');assert.equal(run('D.rate'),.7);
});
test('additional counts written by an older client are preserved during merge',()=>{
 reset();run('eventOnce({id:"new-client",type:"answer",sid:2,round:"r",first:true,mode:"subtitle",correct:true});var oldClient=clone(D);oldClient.hist[td()].n+=2;oldClient.hist[td()].ok+=1;oldClient.wh[td()]={n:3,r:4};D=mergeData(D,oldClient)');assert.equal(run('D.hist[td()].n'),3);assert.equal(run('D.hist[td()].ok'),2);assert.equal(run('D.wh[td()].n'),3);run('D=mergeData(D,oldClient)');assert.equal(run('D.hist[td()].n'),3);
});
test('all original vocabulary arrays and complete protected sentence objects unchanged from main',()=>{
 const original=execFileSync('git',['show','origin/main:index.html'],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
 const arrays=h=>[...h.matchAll(/var (BASE|MORE[0-9]*)=\("([\s\S]*?)"\)\.split\(";"\)/g)].map(x=>[x[1],x[2]]);
 assert.deepEqual(arrays(html),arrays(original));
 const sentences=h=>{const a=h.indexOf('var S=['),b=h.indexOf('\n];',a);return JSON.parse(JSON.stringify(vm.runInNewContext(h.slice(a,b+3)+';S')))};
 assert.deepEqual(sentences(html),sentences(original));
});
// Auth and writes here use an in-memory adapter, never a real CloudBase account.
function checkCloudFixture(setup){
 reset();run(`UID="test";activeOwner="account:test";NICK="Testing";
 var cloudDocument=null,writes=0,createCalls=0,rankWrites=0,conflict=null,forceRace=false,rankError=false,readError=false,switchDuringRead=false,queries=[],scopedReads=[],directReads=0,directDenied=false,oldSaves=[],skipCreateAck=false,phantomCreate=false;
 function fixtureRow(){return {data:cloudDocument?[Object.assign({},cloudDocument)]:[]}}
 DB={command:{exists:function(flag){return {exists:flag}}},collection:function(name){return {
  doc:function(id){if(id!=="test")throw Error("Cross-account query");return {
   get:async function(){directReads++;return directDenied?{code:"DATABASE_PERMISSION_DENIED",message:"Permission denied"}:fixtureRow()},
   create:async function(data){createCalls++;if(data._id!==id)throw Error("Explicit record ID missing from JSON");if(phantomCreate)return {};if(conflict&&forceRace&&!cloudDocument){cloudDocument=conflict;return {code:"DATABASE_DUPLICATE_KEY",message:"already exists"}}
     if(cloudDocument)throw Error("Duplicate key");cloudDocument=Object.assign({_id:id},data);writes++;return skipCreateAck?{}:{id:id}},
   set:async function(){if(name!=="en_progress")throw Error("Unsafe full document write");rankWrites++;return rankError?{code:"INVALID_ACTION"}:{}}
  }},
  where:function(condition){return {limit:function(n){if(n!==21)throw Error("Unexpected data scope");return this},get:async function(){
   scopedReads.push(condition);if(switchDuringRead)activeOwner="guest";
   if(readError)return {code:"DATABASE_PERMISSION_DENIED",message:"Permission denied"};
   if(Object.keys(condition).length!==1||condition.uid!=="test")throw Error("Owner condition missing or stripped");
   return {data:oldSaves.concat(cloudDocument&&cloudDocument.uid==="test"?[Object.assign({},cloudDocument)]:[])};
  },update:async function(data){queries.push(condition);
   if(conflict&&!forceRace){cloudDocument=conflict;conflict=null;return {updated:0}}
   if(condition._id!==cloudDocument._id||("uid" in condition&&condition.uid!==cloudDocument.uid))return {updated:0};
   if(typeof condition.ts==="object"?("ts" in cloudDocument):condition.ts!==cloudDocument.ts)return {updated:0};
   writes++;cloudDocument=Object.assign({},cloudDocument,data);return {updated:1}
  }}}
 }}};
 function makeRow(event, ts){var d=ensureData(initialData());d.learn.events[event]={id:event,type:"foundation",sid:3,at:1};var row={_id:"test",uid:"test",json:JSON.stringify(d)};if(ts!==undefined)row.ts=ts;return row}
 eventOnce({id:"local",type:"foundation",sid:2});`+setup)
}
async function checkAsync(name,setup,assertions){
 checkCloudFixture(setup);await run('flushSync()');assertions();count++;console.log('PASS',name);
}
await checkAsync('new account creates one document at its fixed ID without a browser transaction','',()=>{
 assert.equal(run('createCalls'),1);assert.equal(run('writes'),1);assert.equal(run('cloudDocument._id'),'test');
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events.local.type'),'foundation');
});
await checkAsync('version conflict retries and merges learning records from both devices','cloudDocument=makeRow("older",1);conflict=makeRow("concurrent",2);',()=>{
 assert.equal(run('queries.length'),2);assert.equal(run('queries[1].ts'),2);assert.equal(run('queries[1].uid'),'test');assert.equal(run('writes'),1);
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events.concurrent.type'),'foundation');
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events.local.type'),'foundation');
});
await checkAsync('concurrent first save merges after create-only conflict','conflict=makeRow("first-on-other-device",5);forceRace=true;',()=>{
 assert.equal(run('createCalls'),1);assert.equal(run('queries.length'),1);
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events["first-on-other-device"].type'),'foundation');
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events.local.type'),'foundation');
});
await checkAsync('legacy documents without a timestamp are updated with an absent-field condition','cloudDocument=makeRow("legacy");',()=>{
 assert.equal(run('queries[0].ts.exists'),false);assert.equal(run('writes'),1);
 assert.equal(run('JSON.parse(cloudDocument.json).learn.events.legacy.type'),'foundation');
});
await checkAsync('leaderboard status stays inside friends; ordinary sync confirmation expires','rankError=true;tab="today";',()=>{
 assert.equal(run('writes'),1);assert.equal(run('rankWrites'),1);
 assert.equal(elements.get('syncmsg').textContent,'学习记录已同步。');
 assert.equal(elements.get('rank-notice').hidden,true);
 run('tab="friends";showRankNotice()');
 assert.match(elements.get('rank-notice').textContent,/好友榜上的个人进度暂未更新/);
 assert.equal(elements.get('rank-notice').hidden,false);
 run('UID="other";activeOwner="account:other";showRankNotice()');
 assert.equal(elements.get('rank-notice').hidden,true);
 run('UID="test";activeOwner="account:test";tab="today";');
 const original=context.setTimeout;
 try {
  let close,delay;
  context.setTimeout=(cb,ms)=>{close=cb;delay=ms;return 7;};
  run('syncMsg("学习记录已同步。")');
  assert.equal(delay,3000);
  close();assert.equal(elements.get('syncmsg').hidden,true);
 }finally{context.setTimeout=original;}
});
await checkAsync('permission errors do not trigger a create or erase local records','readError=true;',()=>{
 assert.equal(run('createCalls'),0);assert.equal(run('writes'),0);assert.ok(run('D.learn.events.local'));assert.match(elements.get('syncmsg').textContent,/本机记录已保留/);
});
await checkAsync('switching accounts during an in-flight read stops cloud writes','switchDuringRead=true;',()=>{
 assert.equal(run('createCalls'),0);assert.equal(run('writes'),0);assert.equal(run('rankWrites'),0);
});
await checkAsync('malformed existing data cannot be overwritten','cloudDocument=makeRow("legacy",1);cloudDocument.json="{";',()=>{
 assert.equal(run('writes'),0);assert.equal(run('cloudDocument.json'),'{');assert.ok(run('D.learn.events.local'));
});
await checkAsync('modern progress uses only the signed-in account filter','cloudDocument=makeRow("remote",2);directDenied=true;',()=>{
 assert.equal(run('directReads'),0);assert.equal(run('scopedReads[0].uid'),'test');assert.equal(run('writes'),1);
 assert.ok(run('JSON.parse(cloudDocument.json).learn.events.remote'));
});
await checkAsync('an occupied legacy ID cannot be overwritten when direct read is denied','cloudDocument=makeRow("legacy-locked",2);delete cloudDocument.uid;directDenied=true;',()=>{
 assert.equal(run('writes'),0);assert.ok(run('JSON.parse(cloudDocument.json).learn.events["legacy-locked"]'));
 assert.ok(run('D.learn.events.local'));
});
checkCloudFixture('cloudDocument=makeRow("remote",2);directDenied=true;');await run('syncAccount()');
assert.equal(run('directReads'),0);assert.ok(run('D.learn.events.remote'));count++;console.log('PASS login reads with current account scope before attempting writes');
await checkAsync('reconcile a same-owner automatic-ID save into the fixed ID without deleting it','var old=makeRow("old-auto",3);old._id="auto-id";oldSaves=[old];skipCreateAck=true;',()=>{
 assert.equal(run('writes'),1);assert.equal(run('directReads'),0);assert.equal(run('oldSaves[0]._id'),'auto-id');
 assert.ok(run('JSON.parse(cloudDocument.json).learn.events["old-auto"]'));assert.match(elements.get('syncmsg').textContent,/学习记录已同步/);
});
await checkAsync('missing save receipt is not success without a matching read-back','phantomCreate=true;',()=>{
 assert.equal(run('writes'),0);assert.equal(run('createCalls'),1);assert.match(elements.get('syncmsg').textContent,/云端未确认/);
});
await checkAsync('never reads or merges a record returned for another uid','var old=makeRow("foreign",2);old.uid="other";oldSaves=[old];',()=>{
 assert.equal(run('writes'),0);assert.equal(run('createCalls'),0);assert.ok(!run('D.learn.events.foreign'));
});
console.log(`${count} learning tests passed`);
