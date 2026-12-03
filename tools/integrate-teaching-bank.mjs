import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const runtime=new URL('../index.html',import.meta.url);
const source=new URL('../design/content-samples/full-bank-deepseek/teaching-bank.json',import.meta.url);
const corrections=new URL('../design/content-samples/full-bank-deepseek/chunk-refinements.json',import.meta.url);
const html=fs.readFileSync(runtime,'utf8');
const bank=JSON.parse(fs.readFileSync(source,'utf8'));
const refinements=JSON.parse(fs.readFileSync(corrections,'utf8'));
const first=html.indexOf('var S=['), end=html.indexOf('\n];',first);
const original=vm.runInNewContext(html.slice(first,end+3)+';S');
const norm=s=>s.trim().replace(/\s+/g,' ');
assert.equal(original.length,514);
assert.equal(bank.sentences.length,514);
assert.equal(new Set(bank.sentences.map(s=>s.sentenceId)).size,514);
const records=bank.sentences.slice().sort((a,b)=>a.sentenceId-b.sentenceId).map((s,i)=>{
  assert.equal(s.sentenceId,i);
  assert.equal(s.sourceEnglish,original[i].e);
  assert.equal(s.sourceChinese,original[i].z);
  assert.equal(s.spokenEnglish,s.role?s.sourceEnglish.slice(s.role.length+1).trim():s.sourceEnglish);
  const pair=x=>{assert.ok(x.en?.trim()&&x.zh?.trim(),i+' missing translation');return [x.en,x.zh]};
  const chunks=refinements[i]||s.chunks.map(pair);
  assert.ok(chunks.length&&(s.spokenEnglish.split(/\s+/).length<=10||chunks.length>1),i+' needs a split');
  assert.equal(norm(chunks.map(c=>c[0]).join(' ')),norm(s.spokenEnglish),i+' cannot reconstruct');
  assert.ok(chunks.every(c=>c[0]?.trim()&&c[1]?.trim()),i+' missing chunk translation');
  const q=s.comprehension;
  assert.ok(q.question?.trim()&&q.explanation?.trim()&&new Set(q.options).size===3&&q.options.length===3&&[0,1,2].includes(q.correctIndex),i+' invalid question');
  assert.ok(s.patternExplanation?.trim()&&s.transferExamples.length===2,i+' missing lesson notes');
  return {cat:s.category,level:s.difficulty,role:s.role,spoken:s.spokenEnglish,zh:s.suggestedChinese,v:s.vocabulary.map(pair),p:s.phrases.map(pair),c:chunks,note:s.patternExplanation,context:s.guitarContext,examples:s.transferExamples.map(pair),q:[q.question,q.options[q.correctIndex],...q.options.filter((_,j)=>j!==q.correctIndex),q.explanation]};
});
// Embed the generated data so local index.html works without fetch/CORS or network.
const block=/\/\* Teaching bank: generated \*\/[\s\S]*?\/\* End teaching bank \*\//;
assert.ok(block.test(html),'Missing generated block markers');
const data=records.map(r=>JSON.stringify(r).replaceAll('<','\\u003c')).join(',\n');
const updated=html.replace(block,()=> '/* Teaching bank: generated */\nvar TEACHING_BANK=[\n'+data+'\n];\n/* End teaching bank */');
if(process.argv.includes('--check'))assert.equal(updated,html,'Run node tools/integrate-teaching-bank.mjs');
else fs.writeFileSync(runtime,updated);
console.log(JSON.stringify({count:records.length,chunked:records.filter(r=>r.c.length>1).length,single:records.filter(r=>r.c.length===1).length,refined:Object.keys(refinements).length}));
