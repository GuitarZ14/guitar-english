'use strict';
const GEFreeTarget=(()=>{
 const phonemes={AA:'ɑ',AE:'æ',AH:'ə',AO:'ɔ',AW:'aʊ',AY:'aɪ',EH:'ɛ',ER:'ɜ˞',EY:'eɪ',IH:'ɪ',IY:'i',OW:'oʊ',OY:'ɔɪ',UH:'ʊ',UW:'u',B:'b',CH:'tʃ',D:'d',DH:'ð',F:'f',G:'g',HH:'h',JH:'dʒ',K:'k',L:'l',M:'m',N:'n',NG:'ŋ',P:'p',R:'ɹ',S:'s',SH:'ʃ',T:'t',TH:'θ',V:'v',W:'w',Y:'j',Z:'z',ZH:'ʒ'};
 const token=/[A-Za-z]+(?:['’][A-Za-z]+)*|[0-9]+/g;
 let index;
 function parse(text){
  const dict=new Map();
  for(const line of text.split('\n')){const span=line.indexOf(' ');if(span>0)dict.set(line.slice(0,span),line.slice(span+1))}
  return dict;
 }
 async function dictionary(load){
  if(!index)index=(async()=>{
   const response=await load();
   const bytes=new Uint8Array(await response.arrayBuffer());
   let data;
   if(bytes[0]===0x1f&&bytes[1]===0x8b){
    if(typeof DecompressionStream!=='function')throw new Error('这个浏览器暂不支持本地表达评分，请换新版 Chrome 或 Safari。');
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    data=await new Response(stream).text();
   }else data=new TextDecoder().decode(bytes);
   const result=parse(data);
   if(result.size<100000)throw new Error('本地发音词典未能加载，请重试。');
   return result;
  })().catch(e=>{index=null;throw e;});
  return index;
 }
 function syllables(entry){
  const items=entry.split(' ').map(v=>{const base=v.replace(/[012]$/,''),stress=/[012]$/.test(v)?Number(v.slice(-1)):null;
   const ipa=v==='AH1'||v==='AH2'?'ə':phonemes[base];
   if(!ipa)return null;
   return {stress,phone:{ipa,nucleus:stress!==null,alts:[],tense:null,length:null}};
  });
  if(items.some(v=>!v))return null;
  const peaks=items.flatMap((v,i)=>v.stress!==null?[i]:[]);
  if(!peaks.length)return null;
  let start=0;
  return peaks.map((peak,i)=>{
   const next=peaks[i+1];
   const end=next==null?items.length:Math.max(peak+1,next-1);
   const out={text:'',stress:items[peak].stress,tone:null,tone_lexical:null,tone_alts:[],phones:items.slice(start,end).map(x=>x.phone)};
   start=end;return out;
  });
 }
 function fromText(text,dict,fallback=new Map()){
  const words=[],unknown=new Set();
  for(const m of text.matchAll(token)){
   const word=m[0],key=word.toLowerCase().replace(/’/g,"'"),entry=dict.get(key);
   const pronunciation=(entry&&syllables(entry))||fallback.get(key);
   if(!pronunciation){unknown.add(word);continue;}
   words.push({text:word,char_span:[m.index,m.index+word.length],syllables:pronunciation});
  }
  if(unknown.size){throw new Error('词典暂未收录：'+Array.from(unknown).slice(0,4).join('、')+'。可以核对拼写，或跳过本次评分。');}
  if(!words.length)throw new Error('请先核对你实际说的英文。');
  return {format:'pronunciada-target',version:1,lang:'en',text,warnings:[],words};
 }
 return {dictionary,fromText};
})();
