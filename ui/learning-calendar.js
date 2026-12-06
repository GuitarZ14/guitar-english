/* Read-only calendar derived from existing daily word and sentence counters. */
(function(){
 'use strict';
 const activeOwners=new Map();
 const weekdays=['一','二','三','四','五','六','日'];
 function dayValue(x){const n=Number(x);return Number.isFinite(n)&&n>0?Math.floor(n):0}
 function validDay(k){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(k))return false;
  const [y,m,d]=k.split('-').map(Number);
  return y>=1900&&dateKey(new Date(y,m-1,d,12))===k;
 }
 function index(data,today){
  const words=data.wh||{},sentences=data.hist||{},out=new Map();
  new Set(Object.keys(words).concat(Object.keys(sentences))).forEach(function(k){
   if(k>today||!validDay(k))return;
   const w=words[k]||{},s=sentences[k]||{},day={fresh:dayValue(w.n),review:dayValue(w.r),sentences:dayValue(s.n)};
   if(day.fresh+day.review+day.sentences>0)out.set(k,day);
  });
  return out;
 }
 function serial(k){return +k.slice(0,4)*12 + +k.slice(5,7)-1}
 function monthDate(month,day=1){return new Date(Math.floor(month/12),month%12,day,12)}
 function todayLabel(k){return +k.slice(5,7)+' 月 '+ +k.slice(8)+' 日'}
 function state(owner,today,days){
  const latest=serial(today),oldest=Array.from(days.keys()).reduce((lo,k)=>Math.min(lo,serial(k)),latest);
  let v=activeOwners.get(owner);
  if(!v||v.today!==today)v={today,month:latest,selected:today};
  if(v.month<oldest||v.month>latest)v={today,month:latest,selected:today};
  activeOwners.set(owner,v);
  return {v,oldest,latest};
 }
 function render(data,owner,today){
  const days=index(data,today),{v,oldest,latest}=state(owner,today,days),start=monthDate(v.month),month= +dateKey(start).slice(5,7);
  const monthTitle=start.getFullYear()+' 年 '+month+' 月',prefix=dateKey(start).slice(0,7),monthly=Array.from(days.keys()).filter(k=>k.startsWith(prefix+'-'));
  const prev=v.month<=oldest||v.month<=1900*12, next=v.month>=latest;
  const offset=(start.getDay()+6)%7,n=monthDate(v.month+1,0).getDate(), selected=v.selected;
  let cells='<span class="study-cal-spacer" aria-hidden="true"></span>'.repeat(offset);
  for(let i=1;i<=n;i++){
   const k=dateKey(monthDate(v.month,i)),learned=days.get(k),future=k>today,isToday=k===today,picked=k===selected;
   const label=monthTitle+' '+i+' 日'+(isToday?'，今天':'')+'，'+(learned?'有学习记录':future?'未到': '无学习记录');
   cells+='<button class="study-cal-date'+(learned?' has-study':'')+(isToday?' is-today':'')+'" type="button" data-action="study-calendar-day" data-day="'+k+'" aria-label="'+label+'" aria-pressed="'+picked+'"'+(isToday?' aria-current="date"':'')+(future?' disabled':'')+'><span class="study-cal-number">'+i+'</span></button>';
  }
  const d=selected&&days.get(selected);
  const dayLine=selected?(d?'新学 '+d.fresh+' · 复习 '+d.review+' · 句子答题 '+d.sentences:'当天没有计入的学习记录'):'选择日期查看记录';
  return '<div class="study-calendar-body"><div class="study-cal-head"><div><h2 id="study-calendar-title" tabindex="-1">学习日历</h2><p>本月学习 '+monthly.length+' 天</p></div><div class="study-cal-month" aria-label="月份导航"><button type="button" data-action="study-calendar-month" data-step="-1" aria-label="上个月"'+(prev?' disabled':'')+'><span aria-hidden="true">‹</span></button><span aria-live="polite">'+monthTitle+'</span><button type="button" data-action="study-calendar-month" data-step="1" aria-label="下个月"'+(next?' disabled':'')+'><span aria-hidden="true">›</span></button></div></div><div class="study-cal-grid"><div class="study-cal-weekdays" aria-hidden="true">'+weekdays.map(w=>'<span>'+w+'</span>').join('')+'</div><div class="study-cal-dates" role="group" aria-label="'+monthTitle+'学习日期">'+cells+'</div></div><div class="study-cal-foot"><span><i aria-hidden="true"></i>有学习记录</span><span class="study-cal-detail" aria-live="polite">'+(selected?'<b>'+todayLabel(selected)+'</b>　':'')+dayLine+'</span></div></div>';
 }
 function update(action,b,data,owner,today){
  const days=index(data,today),{v,oldest,latest}=state(owner,today,days);
  let selector='';
  if(action==='study-calendar-month'){
   const step=Number(b.dataset.step);if(step!==-1&&step!==1)return;
   const next=v.month+step;if(next<oldest||next>latest)return;
   v.month=next;
   const targetPrefix=dateKey(monthDate(next)).slice(0,7);
   v.selected=next===latest?today:Array.from(days.keys()).filter(k=>k.startsWith(targetPrefix+'-')).sort().pop()||dateKey(monthDate(next));
   selector='[data-step="'+step+'"]:not([disabled])';
  }else if(action==='study-calendar-day'){
   const day=b.dataset.day;if(!validDay(day)||day>today||serial(day)!==v.month)return;
   v.selected=day;selector='[data-day="'+day+'"]';
  }
  const box=document.getElementById('study-calendar-box');
  if(box){box.innerHTML=render(data,owner,today);(box.querySelector(selector)||box.querySelector('#study-calendar-title'))?.focus({preventScroll:true})}
 }
 window.GELearningCalendar={index,render,update};
})();
