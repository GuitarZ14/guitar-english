import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const elem=()=>({innerHTML:'',textContent:'',hidden:false,value:'',style:{},dataset:{},classList:{toggle(){},add(){}},querySelector(){return elem()},querySelectorAll(){return []},setAttribute(){},removeAttribute(){},insertAdjacentHTML(){},focus(){}});
const nodes=new Map();
const document={body:elem(),getElementById(id){if(!nodes.has(id))nodes.set(id,elem());return nodes.get(id)},querySelector:elem,querySelectorAll(){return []},addEventListener(){}};
const storage=new Map();
const ctx={document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},console,setTimeout:()=>0,clearTimeout(){},addEventListener(){},scrollTo(){},speechSynthesis:{getVoices:()=>[],cancel(){}}};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(script,ctx);
const {out:examples,roman}=vm.runInContext(String.raw`(()=>{
  const out=[],seen=new Set();
  ALL().forEach(x=>{const head=x.w;wordSenses(x).senses.forEach(s=>s.examples.forEach(ex=>{const id=head+'|'+ex[0];if(!seen.has(id)){seen.add(id);out.push({kind:'example',head,e:ex[0],zh:ex[1],marked:[...lookupText(ex[0],head).matchAll(/>([^<>]+)<\/button>/g)].map(m=>m[1])});}}));});
  S.forEach(s=>out.push({kind:'sentence',head:'',e:s.e,zh:s.z,marked:[...lookupText(s.e).matchAll(/>([^<>]+)<\/button>/g)].map(m=>m[1])}));
  TEACHING_BANK.forEach(s=>out.push({kind:'teaching',head:'',e:s.spoken,zh:s.zh,marked:[...lookupText(s.spoken).matchAll(/>([^<>]+)<\/button>/g)].map(m=>m[1])}));
  const roman=Array.from(new Set(out.flatMap(r=>r.marked))).map(term=>{const t=term.replaceAll('&#39;',"'").replaceAll('&amp;','&').replaceAll('&quot;','"');return [t,wordTipIpa(t)]});
 return {out,roman};
})()`,ctx);
const missingPronunciations=roman.filter(([,reading])=>!reading.length).map(([term])=>term);
if(missingPronunciations.length)throw Error('Missing glossary IPA: '+missingPronunciations.join(', '));
const metrics={lookupTermsWithIpa:roman.length};
for(const kind of ['example','sentence','teaching']){
 const rows=examples.filter(r=>r.kind===kind),counts=rows.map(r=>r.marked.length);
 metrics[kind]={lines:rows.length,empty:counts.filter(n=>!n).length,annotations:counts.reduce((a,b)=>a+b,0)};
}
if(metrics.sentence.empty||metrics.teaching.empty||metrics.example.empty>0||metrics.example.annotations<15000)throw Error('Gloss coverage regressed: '+JSON.stringify(metrics));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(examples));
console.log(JSON.stringify(metrics,null,2));
