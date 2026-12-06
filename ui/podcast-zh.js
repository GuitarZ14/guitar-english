(function(){
 'use strict';
 const cache=new Map();
 let coverage;
 function has(episode){
  const slug=key(episode);
  if(!coverage)coverage=fetch('./podcast/zh/coverage.json?v=1',{cache:'no-cache'}).then(r=>{
   if(!r.ok)throw new Error('missing coverage');
   return r.json();
  }).catch(()=>{coverage=null;return {}});
  return coverage.then(data=>data[slug]?.includes(episode.id)===true);
 }
 function key(episode){
  if(episode.topic!=='travel')return 'legacy';
  return /^travel\/(batch-\d{3,})\.js\?v=[a-f0-9]+$/.exec(episode.batch||'')?.[1]||'';
 }
 function load(episode){
  const slug=key(episode);
  if(!slug)return Promise.resolve(null);
  if(!cache.has(slug)){
   const p=fetch('./podcast/zh/'+slug+'.json?v=1',{cache:'no-cache'}).then(r=>{
    if(!r.ok)throw new Error('translation not loaded');return r.json();
   }).catch(e=>{cache.delete(slug);throw e});
   cache.set(slug,p);
  }
  return cache.get(slug).then(data=>data[episode.id]||null);
 }
 function paint(root,episode){
  if(root.dataset.zhBound)return;
  root.dataset.zhBound='1';
  if(!root.open){
   root.addEventListener('toggle',function firstOpen(){
    if(!root.open)return;
    root.removeEventListener('toggle',firstOpen);
    delete root.dataset.zhBound;paint(root,episode);
   });
   return;
  }
  const toggle=root.querySelector('.podcast-zh-toggle');
  const status=root.querySelector('.podcast-zh-status');
  has(episode).then(available=>{
   if(root.isConnected)toggle.hidden=!available;
  });
  let translated=false,shown=false,busy=false;
  const render=()=>{root.classList.toggle('podcast-show-zh',shown);toggle.textContent=shown?'隐藏中文':'显示中文';toggle.setAttribute('aria-pressed',String(shown))};
  toggle.addEventListener('click',async()=>{
   if(busy)return;
   if(translated){shown=!shown;render();return}
   busy=true;toggle.disabled=true;status.textContent='正在加载中文…';
   try{
    const data=await load(episode);
    if(!data)throw new Error('missing episode');
    if(!root.isConnected)return;
    const lines=Array.from(root.querySelectorAll('[data-podcast-line]'));
    const values=lines.map(p=>{const [c,i]=p.dataset.podcastLine.split(':').map(Number);return data[c]?.[i]});
    if(!values.every(x=>typeof x==='string'&&x))throw new Error('missing line');
    for(const [i,item] of lines.entries()){
     const translation=document.createElement('span');
     translation.className='podcast-line-zh';translation.lang='zh-CN';translation.textContent=values[i];
     item.append(translation);
    }
    translated=true;shown=true;status.textContent='';render();
   }catch(_){status.textContent='这集的中文暂时没载入，可再点一次。'}
   finally{busy=false;toggle.disabled=false}
  });
 }
 window.GEPodcastZh={paint,load,has};
})();
