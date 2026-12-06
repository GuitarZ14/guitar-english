(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.GEStudyTime=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const IDLE=120000,MAX_GAP=5000,MAX_DAY=90000000;
  const date=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const safeDay=k=>/^\d{4}-\d{2}-\d{2}$/.test(k);
  const safeId=k=>/^[a-z0-9-]{4,64}$/i.test(k)&&!['constructor','prototype'].includes(k);
  const ms=n=>Number.isFinite(n)?Math.max(0,Math.min(MAX_DAY,Math.floor(n))):0;
  function merge(a,b){
    const out=Object.create(null);
    for(const source of [a,b])for(const [day,clients] of Object.entries(source&&typeof source==='object'?source:{})){
      if(!safeDay(day)||!clients||typeof clients!=='object')continue;
      const row=out[day]||(out[day]=Object.create(null));
      for(const [client,value] of Object.entries(clients))if(safeId(client)&&ms(value))row[client]=Math.max(row[client]||0,ms(value));
    }
    return out;
  }
  function add(ledger,client,begin,end){
    if(!safeId(client)||end<=begin||end-begin>MAX_GAP)return 0;
    let total=0;
    while(begin<end){
      const t=new Date(begin),day=date(t);t.setHours(24,0,0,0);
      const stop=Math.min(end,t.getTime()),row=ledger[day]||(ledger[day]=Object.create(null)),before=ms(row[client]);
      row[client]=ms(before+stop-begin);total+=row[client]-before;begin=stop;
    }
    return total;
  }
  function totals(ledger,day){
    let today=0,total=0;
    for(const [key,clients] of Object.entries(ledger||{})){
      if(!safeDay(key)||!clients||typeof clients!=='object')continue;
      const value=Math.min(MAX_DAY,Object.entries(clients).reduce((sum,[id,n])=>sum+(safeId(id)?ms(n):0),0));
      if(key===day)today=value;
      total+=value;
    }
    return {today:Math.floor(today/1000),total:Math.floor(total/1000)};
  }
  function clock(){
    let prev=0,wasActive=false,acted=0;
    return {
      update(now,active,activity=false){
        const start=prev,end=Math.min(now,acted+IDLE);
        const interval=active&&wasActive&&start>0&&end>start&&now-start<=MAX_GAP?[start,end]:null;
        if(!active||!wasActive)acted=active?now:0;
        else if(activity)acted=now;
        prev=now;wasActive=active;return interval;
      },
      reset(){prev=0;wasActive=false;acted=0}
    };
  }
  function format(seconds){
    seconds=Math.max(0,Math.floor(seconds)||0);
    const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
    return ((h?h+' 小时 ':'')+(m?m+' 分 ':'')+(s||(!h&&!m)?s+' 秒':'')).trim();
  }
  return {merge,add,totals,clock,format};
});
