import assert from 'node:assert/strict';
import {browser} from './browser-harness.mjs';
const b=await browser(), run=b.evaluate;
try{
 await b.call('Network.enable');await b.call('Network.setBlockedURLs',{urls:['*static.cloudbase.net*']});
 await b.open(process.env.GE_TEST_URL);
 const expectations={
  'edit':'一次编辑','overwrite':'覆盖','version':'版本','confirm':'确认','in good condition':'状况良好',
  'take':'一遍','complete':'完整','waveform':'波形','organiser':'组织者','torn':'撕破',
  'showed otherwise':'显示并非如此','tells us otherwise':'另有安排'
 };
 for(const width of [1440,390,320]){
  await b.call('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:width<=390});
  await run('D=ensureData(initialData());go("words");startWords("memory",false,[ALL().find(x=>kk(x)==="otherwise")]);document.querySelector("[data-action=word-reveal]").click()');
  const texts=await run(`[...document.querySelectorAll(".sense-examples .word-lookup")].map(e=>[e.textContent,e.dataset.wordTip])`);
  for(const [k,v] of Object.entries(expectations)){
   const match=texts.find(t=>t[0].toLowerCase()===k);assert.ok(match?.[1].includes(v),JSON.stringify([k,texts]));
  }
  assert.equal(await run(`document.querySelectorAll(".sense-examples li").length`),6);
  const trigger=`[...document.querySelectorAll('.sense-examples .word-lookup')].find(e=>e.textContent==='waveform')`;
  await run(trigger+'.scrollIntoView({block:"center"})');
  if(width===1440){await run(trigger+'.dispatchEvent(new PointerEvent("pointerover",{pointerType:"mouse",bubbles:true}))');}
  else{await run(trigger+'.click()');}
  const visible=await run(`(()=>{let t=document.querySelector("#word-tooltip"),r=t.getBoundingClientRect(); return !t.hidden&&t.textContent.includes("波形")&&r.left>=0&&r.right<=innerWidth})()`);
  assert.equal(visible,true);assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true);
  await run('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  assert.equal(await run('document.querySelector("#word-tooltip").hidden'),true);
 }
 const generic=await run(`lookupText("They confirmed the version before editing the waveform.", "otherwise")`);
 assert.match(generic,/confirmed.*版本|data-word-tip="确认；核实。"[^>]*>confirmed/);
 assert.match(generic,/>editing<\/button>/);assert.match(generic,/>waveform<\/button>/);
 assert.equal(b.errors.length,0,b.errors.join('\n'));console.log('PASS reported otherwise words by sense, two roles of take, inflections, hover, tap, and mobile tooltip bounds');
}finally{await b.close()}
