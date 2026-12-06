(function(){
 'use strict';
 const requests=new Map();
 const drafts=new Map();
 let coverage;
 function loadCoverage(){
  if(!coverage)coverage=fetch('./podcast/quiz/coverage.json?v=q1',{cache:'no-cache'}).then(r=>{
   if(!r.ok)throw new Error('coverage');
   return r.json();
  }).catch(()=>{coverage=null;return []});
  return coverage;
 }
 const letters=['A','B','C','D'];
 function quizPath(episode){
  if(['major-dominant','coffee-order','asking-directions'].includes(episode.id))return 'legacy';
  return /^travel\/(batch-\d{3,})\.js\?v=[a-f0-9]+$/.exec(episode.batch||'')?.[1]||'';
 }
 function quizFile(path){
  if(!requests.has(path)){
   const p=fetch('./podcast/quiz/'+path+'.json?v=q1',{cache:'no-cache'}).then(r=>{
    if(!r.ok)throw new Error('quiz file');
    return r.json();
   }).catch(e=>{requests.delete(path);throw e});
   requests.set(path,p);
  }
  return requests.get(path);
 }
 function node(tag,{text,cls,attrs}={}){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(cls)el.className=cls;
  for(const [k,v] of Object.entries(attrs||{}))el.setAttribute(k,v);
  return el;
 }
 const btn=(text,cls,cb)=>{
  const b=node('button',{text,cls,attrs:{type:'button'}});
  b.addEventListener('click',cb);return b;
 };
 function normalize(episode,rows){
  if(!Array.isArray(rows)||rows.length<5)return [];
  const seed=[...episode.id].reduce((x,ch)=>(x*31+ch.charCodeAt(0))>>>0,7);
  return rows.map((row,i)=>{
   if(!Array.isArray(row)||row.length!==7||!row.slice(0,5).every(v=>typeof v==='string'&&v.trim())||new Set(row.slice(1,5)).size!==4)return null;
   const [question,...opts]=row;const correct=(seed+i)%4;
   const options=opts.slice(0,4);options.unshift(...options.splice(4-correct,correct));
   const chapter=episode.chapters?.[row[5]],line=chapter?.lines?.[row[6]];
   if(typeof line?.[1]!=='string')return null;
   return {question,options,correct,evidence:line[1],chapter,ci:row[5],li:row[6]};
  }).filter(Boolean);
 }
 async function mount(root,episode,{loadDetails,replay,owner}){
  const path=quizPath(episode);if(!path)return;
  const ready=await loadCoverage();
  if(!root.isConnected||!ready.includes(path))return;
  root.hidden=false;
  const key=owner+':'+episode.id;
  const head=node('div',{cls:'podcast-quiz-head'});
  const title=node('h3',{text:'听力练习',attrs:{id:'podcast-quiz-title',tabindex:'-1'}});
  const region=node('div',{cls:'podcast-quiz-body',attrs:{hidden:''}});
  const status=node('p',{cls:'podcast-quiz-status',attrs:{role:'status'}});
  const initially=node('span',{cls:'podcast-quiz-count',text:'5 道单选'});
  let quiz=[],answers=[],submitted=false,pending=false;
  function render(){
   region.replaceChildren();
   const fields=node('div',{cls:'podcast-quiz-questions'}),form=node('form',{attrs:{novalidate:''}});
   const score=submitted?quiz.reduce((n,q,i)=>n+(answers[i]===q.correct?1:0),0):null;
   const progress=node('p',{cls:'podcast-quiz-progress',attrs:{role:'status',tabindex:'-1'}});
   const update=()=>{progress.textContent=submitted?'答对 '+score+' / '+quiz.length+' 题':'已选 '+answers.filter(Number.isInteger).length+' / '+quiz.length+' 题'};
   update();form.append(progress);
   const toolbar=node('div',{cls:'podcast-quiz-actions'});
   const replayButton=btn('重听本集','ghost small',replay);
   toolbar.append(replayButton);
   if(submitted)toolbar.append(btn('再做一次','ghost small',()=>{
    answers=Array(quiz.length).fill(null);submitted=false;drafts.set(key,{answers,submitted});render();region.querySelector('input')?.focus();
   }));
   form.append(toolbar);
   quiz.forEach((q,i)=>{
    const box=node('fieldset',{cls:'podcast-quiz-question'});
    box.append(node('legend',{text:(i+1)+'. '+q.question}));
    const group=node('div',{cls:'podcast-quiz-options'});
    q.options.forEach((o,j)=>{
     const label=node('label',{cls:'podcast-quiz-option'});
     if(submitted&&j===q.correct)label.classList.add('is-correct');
     if(submitted&&answers[i]===j&&j!==q.correct)label.classList.add('is-wrong');
     const radio=node('input',{attrs:{type:'radio',name:'pod-quiz-'+i,value:String(j)}});
     radio.checked=answers[i]===j;radio.disabled=submitted;
     radio.addEventListener('change',()=>{answers[i]=j;drafts.set(key,{answers,submitted});update()});
     const choice=node('span',{text:letters[j]+'. '+o});
     label.append(radio,choice);group.append(label);
    });
    box.append(group);
    if(submitted){
     const review=node('div',{cls:'podcast-quiz-review'});
     review.append(node('p',{text:(answers[i]===q.correct?'答对了':'正确选项')+'：'+letters[q.correct]+'. '+q.options[q.correct]}),
      node('blockquote',{text:q.evidence,attrs:{lang:'en'}}));
     box.append(review);
     window.GEPodcastZh?.has(episode).then(yes=>yes?window.GEPodcastZh.load(episode):null).then(data=>{
      if(!review.isConnected||!data?.[q.ci]?.[q.li])return;
      review.append(node('p',{cls:'podcast-quiz-evidence-zh',text:data[q.ci][q.li],attrs:{lang:'zh-CN'}}));
     }).catch(()=>{});
    }
    fields.append(box);
   });
   form.append(fields);
   if(!submitted){
    const submit=node('button',{text:'交卷看解析',cls:'primary',attrs:{type:'submit'}});
    const error=node('p',{cls:'podcast-quiz-error',attrs:{role:'alert'}});
    form.append(error,submit);
    form.addEventListener('submit',event=>{
     event.preventDefault();
     const empty=answers.findIndex(a=>!Number.isInteger(a));
     if(empty!==-1){error.textContent='第 '+(empty+1)+' 题还没选。';fields.children[empty].querySelector('input').focus();return}
     submitted=true;drafts.set(key,{answers,submitted});render();region.querySelector('[role=status]')?.focus();
    });
   }
   region.append(form);
  }
  const toggle=btn('开始答题','ghost small',async()=>{
   if(pending)return;
   if(!region.hidden){region.hidden=true;toggle.textContent='继续答题';toggle.setAttribute('aria-expanded','false');return}
   if(!quiz.length){
    pending=true;toggle.disabled=true;status.textContent='正在加载题目…';
    try{
     const [bank,details]=await Promise.all([quizFile(path),loadDetails()]);
     if(!root.isConnected)return;
     quiz=normalize(details,bank[episode.id]);
     if(quiz.length<5)throw new Error('incomplete quiz');
     const prior=drafts.get(key);answers=prior?.answers?.length===quiz.length?prior.answers.slice():Array(quiz.length).fill(null);
     submitted=prior?.answers?.length===quiz.length&&prior?.submitted===true;
     initially.textContent=quiz.length+' 道单选';
    }catch(_){
     status.textContent='这集的题目暂时没载入。';toggle.textContent='重试';
     quiz=[];return;
    }finally{pending=false;toggle.disabled=false}
   }
   status.textContent='';render();region.hidden=false;toggle.textContent='收起题目';toggle.setAttribute('aria-expanded','true');
   region.querySelector('.podcast-quiz-progress')?.focus({preventScroll:true});
  });
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-controls','podcast-quiz-body');
  region.id='podcast-quiz-body';
  head.append(title,initially,toggle);
  root.replaceChildren(head,status,region);
 }
 window.GEPodcastQuiz={mount};
})();
