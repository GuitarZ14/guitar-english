'use strict';
const assert = require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), {test}=require('node:test');
const html=fs.readFileSync(process.env.TUTOR_HTML || path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function scenarioFeedbackFrom('), end=html.indexOf('function scenarios(){',start);
assert(start>=0&&end>start);
const code=html.slice(start,end);
function fixture({answer,results=[],entries=[]}) {
 const calls=[],logged=[];
 const s={entries,draft:answer,model:{prompt:async(q,opt)=>{calls.push({q,opt});return JSON.stringify(results.shift());}}};
 const c=vm.createContext({scenarioPractice:s,scenarioIndex:0,tab:'scenarios',SCENARIOS:[['test','TEACHER_ONLY: What kind of music?']],
  scenarioDraft:()=>s.draft,scenarios:()=>{},scenarioFocus:()=>{},scenarioLog:(...x)=>logged.push(x),
  setTimeout,clearTimeout,AbortController,Error,audioUI:()=>'',esc:x=>String(x).replace(/</g,'&lt;')});
 vm.runInContext(code,c);
 return {s,c,calls,logged};
}
test('pop remains the learner’s original word, with a declarative rewrite and no teacher model call',async()=>{
 const f=fixture({answer:'pop',entries:[{question:'TEACHER_ONLY',answer:'I like soft music',next:'What kind of soft music?'}]});
 await f.c.scenarioAITurn(true);
 assert.equal(f.calls.length,0);assert.equal(f.s.feedback.original,'pop');
 assert.equal(f.s.feedback.rewrite,'I like pop music.');
 assert.match(f.c.scenarioHistory(f.s),/你最后说：<\/b>pop/);
});
test('feedback request contains only the last learner answer, not teacher questions or previous learner answers',async()=>{
 const original="I've been playing guitar for 2 years and I enjoying fingerstyle";
 const f=fixture({answer:original,entries:[{question:'TEACHER_ONLY',answer:'EARLIER_ANSWER',next:'TEACHER_FOLLOWUP'}],
   results:[{quote:'playing guitar for 2 years',strength:'The duration is clear.',improve:'Use enjoy instead of enjoying after I.',rewrite:"I've been playing guitar for two years, and I enjoy playing fingerstyle."}]});
 await f.c.scenarioAITurn(true);
 const q=f.calls[0].q;assert.match(q,/I enjoying fingerstyle/);assert.doesNotMatch(q,/TEACHER_ONLY|TEACHER_FOLLOWUP|EARLIER_ANSWER/);
 assert.equal(f.s.feedback.original,original);assert.match(f.s.feedback.rewrite,/I enjoy playing fingerstyle/);
});
for(const bad of [
 {quote:'TEACHER_FOLLOWUP',strength:'Good',improve:'Try again.',rewrite:'I practice at home.'},
 {quote:'practice',strength:'Good',improve:'Try again.',rewrite:'What kind of music do you play?'},
 {quote:'practice',strength:'Good',improve:'Try again.',rewrite:'You practice at home.'},
 {quote:'practice',strength:'Good',improve:'Try again.',rewrite:'I practice 5 hours every day.'},
 {strength:'Good',improve:'Try again.',rewrite:'I practice at home.'}
]) test('does not render unverifiable teacher feedback: '+bad.rewrite,async()=>{
 const f=fixture({answer:'I practice at home',results:[bad]});
 await f.c.scenarioAITurn(true);
 assert.equal(f.s.feedback.original,'I practice at home');assert.equal(f.s.feedback.rewrite,'');
 assert.doesNotMatch(f.c.scenarioHistory(f.s),/更自然的说法/);
});
test('teacher follow-up mode still includes context and asks a question',async()=>{
 const f=fixture({answer:'I play guitar',results:[{next:'How long have you played?'}]});
 await f.c.scenarioAITurn(false);
 assert.match(f.calls[0].q,/TEACHER_ONLY/);assert.equal(f.s.entries[0].next,'How long have you played?');assert.equal(f.s.feedback,undefined);
});
