'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'../audio/heart-vocab-v1'), ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(dir,'map.js'),'utf8'),ctx);
const map=ctx.window.HEART_VOCAB_V1;
const rows=JSON.parse(fs.readFileSync(path.join(dir,'phrase-onset-corrections-v1.json'),'utf8'));
assert.equal(rows.length,23);
assert.equal(new Set(rows.map(r=>r.phrase)).size,23);
for(const r of rows){
 const data=fs.readFileSync(path.join(dir,r.new+'.mp3'));
 assert(r.phrase.includes(' ')&&!/[.!?]$/.test(r.phrase));
 assert(fs.existsSync(path.join(dir,r.old+'.mp3')));
 assert.equal(map[r.phrase],r.new);
 assert.equal(crypto.createHash('sha256').update(data).digest('hex'),r.checksum);
 assert.equal(r.checksum.slice(0,16),r.new);
 assert(Math.abs(r.originalMs-r.cutMs+r.padMs-r.newMs)<=3,r.phrase);
 assert(r.alignmentAfter<r.alignmentBefore&&r.alignmentAfter<=1.012&&r.voicedBeforeMs>=30,r.phrase);
}
const r=rows.find(r=>r.phrase==='let go of');
assert.equal(r.old,'c96dfb472bb0d4df');assert.equal(r.cutMs,122);
assert.notEqual(map['Try to let go of the idea that every take must be perfect.'],r.new);
console.log(rows.length+' phrase-only audio revisions verified');
