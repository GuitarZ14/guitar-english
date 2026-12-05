'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const url=process.env.GE_TEST_URL||'http://127.0.0.1:8791/';
const cases={
 fundamentals:{reviews:'复习','chord changes':'和弦转换',Strong:'扎实',efficiently:'高效'},
 generally:{'group rehearsals':'小组','tuning check':'调音检查',quieter:'更安静',examining:'分析','first two bars':'小节',report:'报告',project:'项目','every purchase':'采购'},
 especially:{'lower voice':'声部','holds a long note':'长音','shaded entrance':'遮阴',duet:'二重奏','levels of experience':'经验','recording area':'录音区域'},
 otherwise:{edit:'一次编辑',overwrite:'覆盖',version:'版本',confirm:'确认','in good condition':'状况良好',take:'一遍',complete:'完整',waveform:'波形',organiser:'组织者',torn:'撕破','showed otherwise':'显示并非如此','tells us otherwise':'另有安排'}
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const p=await b.newPage({viewport:{width,height:900},serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(()=>afterLogin({uid:'mock-ipa-deck', name:'模拟学员'}));
   const deck=await p.evaluate(()=>ALL().filter(x=>['word','phrase'].includes(wordEntryKind(x))).map(x=>[x.w,wordIpa(x.w)]));
   assert.equal(deck.length,1202);assert(deck.every(([,ipa])=>ipa.length&&ipa.every(x=>typeof x==='string'&&x.trim()&&!x.includes('/'))));
   assert.deepEqual(await p.evaluate(()=>wordIpa('bass')),['beɪs']);
   assert.deepEqual(await p.evaluate(()=>wordIpa('live')),['laɪv']);
   for(const [head,expected] of Object.entries(cases)){
    await p.evaluate(head=>{D=ensureData(initialData());go('words');startWords('memory',false,[ALL().find(x=>kk(x)===head)]);},head);
    const ipa=p.locator('.wordcard .word-ipa');
    assert.equal(await ipa.isVisible(),true,head);
    if(head==='especially')assert.match(await ipa.innerText(),/ɪˈspɛʃəli/);
    await p.locator('[data-action=word-reveal]').click();
    const words=p.locator('.sense-examples .word-lookup');
    const tips=await words.evaluateAll(els=>els.map(el=>[el.textContent.toLowerCase(),el.dataset.wordTip]));
    for(const [term,meaning] of Object.entries(expected))assert(tips.some(([t,m])=>t===term.toLowerCase()&&m.includes(meaning)),JSON.stringify({head,term,meaning,tips}));
    const first=words.first();await first.scrollIntoViewIfNeeded();
    if(width===1440)await first.hover();else await first.click();
    const tip=p.locator('#word-tooltip');
    assert.equal(await tip.isVisible(),true);
    assert.equal(await p.evaluate(()=>{const r=document.getElementById('word-tooltip').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;}),true);
    await p.keyboard.press('Escape');
    assert.equal(await tip.isVisible(),false);
   }
   for(const mode of ['listening','recall']){
    await p.evaluate(mode=>{go('words');startWords(mode,false,[ALL().find(x=>kk(x)==='especially')]);},mode);
    assert.equal(await p.locator('.wordcard .word-ipa').count(),0);
    await p.locator('[data-action=word-reveal]').click();
    assert.equal(await p.locator('.wordcard .word-ipa').isVisible(),true);
   }
   assert.deepEqual(errors,[]);
   console.log(width+'px: IPA coverage, both reported examples, interactive lookups, and test-answer timing pass.');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
