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
const summary=vm.runInContext(`(()=>{
 let unique=new Map();
 ALL().forEach((x,i)=>{if(!unique.has(kk(x)))unique.set(kk(x),{x,i});});
 const rows=[...unique.values()].map(({x,i})=>{
  const key=kk(x),entry=wordSenses(x),all=entry.senses.flatMap(s=>s.examples),count=new Set(all.map(e=>e[0])).size;
  const w=key.replace(/[-]/g,' '),prev=S.find(s=>(' '+s.e.toLowerCase().replace(/[^a-z' -]/g,' ').replace(/-/g,' ')+' ').includes(' '+w+' '));
  const oldExample=prev?prev.e:'';
  const oldStatus=!prev?'旧版缺例句':key==='as long as'&&/as long as possible/i.test(oldExample)?'已确认：旧例句义项错配':all.some(e=>e[0]===oldExample)?'旧例可复用':'旧例只按字面匹配，义项未确认';
  return {word:x.w,gloss:x.z,count,status:count===0?'待补例句':count===1?'待补第二例句':'已有至少两句',oldStatus,oldExample,curated:Object.hasOwn(WORD_SENSES,key),rank:i};
 });
 rows.sort((a,b)=>a.count-b.count||a.rank-b.rank);
 return {rows,inputCount:ALL().length};
})()`,ctx);
const {rows,inputCount}=summary;
const counts={inputCount,unique:rows.length,zero:rows.filter(r=>r.count===0).length,one:rows.filter(r=>r.count===1).length,multiple:rows.filter(r=>r.count>=2).length,curated:rows.filter(r=>r.curated).length,oldZero:rows.filter(r=>!r.oldExample).length,confirmedMismatch:rows.filter(r=>r.oldStatus.startsWith('已确认')).length,oldUnverified:rows.filter(r=>r.oldStatus.startsWith('旧例只')).length,examplePairs:rows.reduce((n,r)=>n+r.count,0)};
counts.keywordCards=vm.runInContext(`(()=>{
 const rows=S.map((s,i)=>{
  const old=kwList(s),norm=' '+s.e.toLowerCase().replace(/[^a-z' -]/g,' ')+' ';
  if(!old.length) ALL().forEach(x=>{if(old.length<5&&x.w.length>3&&norm.includes(' '+x.w.toLowerCase()+' '))old.push([x.w.toLowerCase(),x.z])});
  const now=keywords(s);
  return {i,old:old.length,now:now.length,invalid:now.some(x=>!x[0]||!x[1])||new Set(now.map(x=>x[0])).size!==now.length};
 });
 return {scanned:rows.length,oldBelowTwo:rows.filter(x=>x.old<2).length,nowBelowTwo:rows.filter(x=>x.now<2).length,invalid:rows.filter(x=>x.invalid).map(x=>x.i)};
})()`,ctx);
if(process.argv[2]){
 const safe=x=>{let s=String(x);if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const lines=[['词条','当前词库释义','新版可用例句数','下一步','旧版检查','旧版自动例句']];
 rows.forEach(r=>lines.push([r.word,r.gloss,r.count,r.status,r.oldStatus,r.oldExample]));
 fs.writeFileSync(process.argv[2],'\uFEFF'+lines.map(cols=>cols.map(safe).join(',')).join('\r\n')+'\r\n');
}
console.log(JSON.stringify(counts,null,2));
