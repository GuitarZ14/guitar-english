'use strict';
(()=>{
  const workerURL=new URL('worker.js',document.currentScript.src);
  const durationMax=30000;
  let worker=null, readiness=null, next=0, epoch=0, recording=null;
  const pending=new Map();
  const panel=()=>document.querySelector('[data-pronunciation]');
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text)n.textContent=text;
    return n;
  };
  function closeMic(c){
    if(!c)return;
    clearTimeout(c.timer);
    c.stream?.getTracks().forEach(t=>t.stop());
  }
  function failWorker(err){
    worker?.terminate();worker=null;readiness=null;
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(err);}
    pending.clear();
  }
  function engineCall(action,body={},transfer=[]){
    if(!worker){
      worker=new Worker(workerURL);
      worker.onerror=()=>failWorker(new Error('本地评分引擎未能启动，请重试。'));
      worker.onmessage=({data})=>{
        const op=pending.get(data.id);if(!op)return;
        clearTimeout(op.timer);pending.delete(data.id);
        data.ok?op.resolve(data.result):op.reject(new Error(data.message));
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++next,timer=setTimeout(()=>failWorker(new Error('评分等待超时，请检查网络或重试。')),action==='ready'?180000:45000);
      pending.set(id,{resolve,reject,timer});
      worker.postMessage({id,action,...body},transfer);
    });
  }
  function show(p,text,label,phase,disabled=false){
    p.dataset.phase=phase;
    const b=p.querySelector('button');
    b.textContent=label;b.disabled=disabled;
    p.querySelector('[role=status]').textContent=text;
  }
  const soundPractice={
    'aɪ':'先把 /aɪ/ 单独读一遍，从较开的口形滑向 /ɪ/，再放回单词里。',
    'ɪ':'先读短一点、口形放松的 /ɪ/，不要拖成 /iː/，再放回单词里。',
    'iː':'先听示范里的 /iː/，留意舌位较高，再把这个音放回单词里。',
    'θ':'试着让舌尖轻触上下门牙之间，轻轻送气，再放回单词里。',
    'ð':'舌尖轻触上下门牙之间，轻轻发出带振动的声音，再放回单词里。',
    'v':'让上门牙轻碰下唇，边送气边发声，再放回单词里。',
    'ŋ':'用舌后部贴近软腭，让气从鼻子出，不额外补一个 /g/。',
    'ɹ':'先听美音示范，舌尖不要碰到上颚，再把 /ɹ/ 放回单词里。'
  };
  const tokens=text=>String(text).toLowerCase().replace(/’/g,"'").match(/[a-z0-9]+(?:'[a-z0-9]+)*/g)||[];
  function chunkPlayers(p){
    const card=p.parentElement;
    return [...(card.querySelector('[data-pron-chunks]')?.querySelectorAll('.audio-player')||[])];
  }
  function practiceClip(p,word){
    const chunks=chunkPlayers(p),key=word?tokens(word).join(' '):'';
    const found=key?chunks.find(c=>(' '+tokens(c.dataset.audioText).join(' ')+' ').includes(' '+key+' ')):chunks[0];
    const target=found||p.parentElement.querySelector('[data-audio-id="sentence"]');
    return {target,found};
  }
  function showResult(p,r){
    const out=p.querySelector('[data-pron-result]');
    const pct=x=>Math.round(x*100);
    const dl=node('div',null,'pron-metrics');
    for(const [label,value] of [['发音准确度',r.accuracy],['流利度',r.fluency],['完整度',r.completeness]]){
      const m=node('div',null,'pron-metric');
      m.append(node('span',label),node('strong',pct(value)+' / 100'));dl.append(m);
    }
    out.replaceChildren(dl);
    const words=r.words.filter(w=>w.text&&(w.omitted||Number.isFinite(w.prob)));
    const stable=words.filter(w=>!w.omitted&&w.prob>=.85).sort((a,b)=>b.prob-a.prob).slice(0,3);
    const missing=words.filter(w=>w.omitted);
    const weak=words.filter(w=>!w.omitted&&w.prob<.65).sort((a,b)=>a.prob-b.prob);
    const first=missing[0]||weak[0]||null;
    const coach=node('div',null,'pron-coaching');
    const card=(title,value,cls)=>{
      const el=node('section',null,'pron-coach-card '+cls);
      el.append(node('b',title),node('p',value));return el;
    };
    const keep=[r.completeness>=.999?'这句读完整了，没有检出漏词。':''];
    if(stable.length)keep.push(stable.map(w=>w.text).join('、')+' 这几个词读得比较稳。');
    if(!keep.some(Boolean))keep.push(r.completeness>0?'大部分词已有对应录音；先把漏读或不稳的部分补齐。':'这次没找到能可靠点评的强项，换个安静环境再试。');
    coach.append(card('读得好的地方',keep.filter(Boolean).join(''),'keep'));
    let focus, drill;
    if(first?.omitted){
      focus='可能漏读：'+missing.slice(0,3).map(w=>w.text).join('、')+'。先补上 '+first.text+'。';
      drill='先听包含 '+first.text+' 的示范，跟读这小段两遍，再把它放回整句。';
    }else if(first){
      const phone=first.phones?.find(a=>soundPractice[a]),hint=phone?soundPractice[phone]:'先只读 '+first.text+'，听一遍示范、跟读两遍，再连上前后词。';
      focus=first.text+' 的发音相对不稳，建议先练这个词。';
      drill=hint+(phone?' 然后跟着示范读一小段。':'');
    }else if(r.fluency<.9){
      focus='没有定位到明确的错音；下一遍优先练节奏和停顿。';
      drill='跟着分段示范，各意群先读顺，再连起来。意群之间短停一下，组内尽量别逐词断。';
    }else if(r.accuracy<.9){
      focus='暂时没定位具体错音。先对照示范，不必猜哪个音读错了。';
      drill='慢听一段，注意重读的词和词尾，然后原速跟读一遍。';
    }else{
      focus='暂时没有明显需要单独重练的词。';
      drill='听一遍原句，按示范的节奏再读一次，保持词与词之间自然衔接。';
    }
    coach.append(card('这次优先改',focus,'focus'));
    const drillCard=node('section',null,'pron-next-drill');
    drillCard.append(node('b','下一遍怎么练'),node('p',drill));
    const {target,found}=practiceClip(p,first?.text);
    if(target){
      const btn=node('button',found?'听这一段示范':'听整句示范','ghost');btn.type='button';
      btn.addEventListener('click',()=>{
        const d=target.closest('details');if(d)d.open=true;
        target.querySelector('.audio-toggle')?.click();
      });
      drillCard.append(btn);
    }
    out.append(coach,drillCard);
    if(words.length){
      const details=node('details',null,'pron-word-details'),grid=node('div',null,'pron-word-grid');
      details.append(node('summary','查看逐词点评'));
      for(const w of words){
        const label=w.omitted?'可能漏读':w.prob>=.85?'读得稳':w.prob<.65?'建议重练':'可对照示范';
        grid.append(node('span',w.text+' · '+label,'pron-word-score'));
      }
      details.append(grid);out.append(details);
    }
    out.hidden=false;
    const next=p.parentElement.querySelector('[data-pron-next]');
    if(next){next.textContent='下一句';next.setAttribute('aria-label','下一句');}
  }
  function detach(){
    epoch++;
    const c=recording;recording=null;
    if(c&&c.rec.state!=='inactive'){
      c.rec.onstop=null;c.rec.ondataavailable=null;
      try{c.rec.stop();}catch(_){}
    }
    closeMic(c);
  }
  async function pcm(blob){
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!Offline)throw new Error('这个浏览器不支持本地录音处理。');
    const decoded=await new Offline(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    if(!Number.isFinite(decoded.duration)||decoded.duration<.5||decoded.duration>32)throw new Error('录音太短或太长，请重读。');
    const offline=new Offline(1,Math.ceil(decoded.duration*16000),16000),src=offline.createBufferSource();
    src.buffer=decoded;src.connect(offline.destination);src.start();
    const samples=(await offline.startRendering()).getChannelData(0).slice();
    let e=0,peak=0;
    for(const a of samples){e+=a*a;peak=Math.max(peak,Math.abs(a));}
    if(peak<.012||Math.sqrt(e/samples.length)<.002)throw new Error('录音太轻或没有声音，请靠近麦克风再读。');
    return samples;
  }
  function stop(c){
    if(c&&c.rec.state!=='inactive'){try{c.rec.stop();}catch(_){closeMic(c);}}
  }
  async function click(p=panel()){
    if(!p||!p.isConnected)return;
    const phase=p.dataset.phase,token=epoch,alive=()=>epoch===token&&p.isConnected;
    if(phase==='recording'){stop(recording);return;}
    if(phase==='loading'||phase==='scoring'||phase==='permission')return;
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.Worker){
      show(p,'这个浏览器不支持本地录音评分。请用最新版 Chrome 或 Safari，或跳过评分进入下一句。','本地评分不可用','unavailable',true);return;
    }
    if(phase==='initial'||phase==='download-error'){
      show(p,'首次下载本地评分模型，约 75 MB。录音不会上传。','正在加载…','loading',true);
      try{
        readiness ||= engineCall('ready');
        await readiness;
        if(alive())show(p,'已就绪。听完示范后，点一下开始录音。','开始跟读评分','ready');
      }catch(_){
        if(worker)failWorker(new Error('本地模型初始化失败。'));
        if(alive())show(p,'本地模型没能加载。检查网络后重试，也可以先跳过评分。','重试加载','download-error');
      }
      return;
    }
    if(!readiness){show(p,'评分引擎需要重新加载。','加载本地评分','initial');return;}
    p.querySelector('[data-pron-result]').hidden=true;
    show(p,'等待浏览器麦克风授权…','等待麦克风…','permission',true);
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
      if(!alive()){stream.getTracks().forEach(t=>t.stop());return;}
      const rec=new MediaRecorder(stream),chunks=[],c={rec,stream,timer:null};
      recording=c;
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onerror=()=>{
        if(recording!==c)return;
        recording=null;rec.onstop=null;closeMic(c);
        if(alive())show(p,'录音没能完成，请再试一次。','重录','ready');
      };
      rec.onstop=async()=>{
        closeMic(c);
        if(recording===c)recording=null;
        if(!alive())return;
        show(p,'正在这台设备上分析发音…','评分中…','scoring',true);
        try{
          const samples=await pcm(new Blob(chunks,{type:rec.mimeType||chunks[0]?.type||'audio/webm'}));
          if(!alive())return;
          const result=await engineCall('score',{lesson:Number(p.dataset.pronunciation),samples},[samples.buffer]);
          if(!alive())return;
          showResult(p,result);
          show(p,'本地评分已完成。分数供跟读练习参考。','再读一遍','result');
        }catch(e){
          if(alive())show(p,e.message||'没能完成本地评分。','重录','ready');
        }finally{chunks.length=0;}
      };
      rec.start();
      c.timer=setTimeout(()=>stop(c),durationMax);
      show(p,'正在录音。读完后点「结束并评分」，最长 30 秒。','结束并评分','recording');
    }catch(_){
      stream?.getTracks().forEach(t=>t.stop());
      if(alive())show(p,'麦克风未开启。请允许访问后重试，或跳过评分。','重试录音','ready');
    }
  }
  window.GEPronunciation={click,detach};
  window.addEventListener('pagehide',detach);
})();
