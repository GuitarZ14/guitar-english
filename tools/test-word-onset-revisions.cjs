'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'../audio/heart-vocab-v1'), ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(dir,'map.js'),'utf8'),ctx);
const rows=JSON.parse(fs.readFileSync(path.join(dir,'word-onset-corrections-v1.json'),'utf8'));
assert.equal(rows.length,56);
for(const r of rows){
 const f=r.new+'.mp3',data=fs.readFileSync(path.join(dir,f));
 assert(data.length>900&&data.length<15000,r.word);
 assert(fs.existsSync(path.join(dir,r.old+'.mp3')));
 assert.equal(ctx.window.HEART_VOCAB_V1[r.word],r.new);
 assert.equal(crypto.createHash('sha256').update(data).digest('hex'),r.checksum);
 assert.equal(Math.abs(r.originalMs-r.cutMs+35-r.newMs)<=2,true,r.word);
 assert(r.cutMs>25&&r.cutMs<300&&r.newMs>320,r.word);
}
for(const w of ['specifically','sound','staccato','fundamentals','scale','generally'])assert(rows.some(r=>r.word===w),w);
assert.notEqual(ctx.window.HEART_VOCAB_V1['specifically'],ctx.window.HEART_VOCAB_V1['specifically speaking']);
console.log('56 word-only, content-addressed audio revisions validated');
