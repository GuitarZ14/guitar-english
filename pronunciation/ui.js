'use strict';
(()=>{
  const workerURL=new URL('worker.js?v=free-expression-v1',document.currentScript.src);
  const durationMax=30000;
  let worker=null, readiness=null, engineReady=false, cacheProbe=null, next=0, epoch=0, recording=null, replay=null;
  const pending=new Map(), summaryScores=new WeakMap(), freeRecordings=new WeakMap();
  const isFree=p=>['expression','keywords'].includes(p.dataset.pronunciationMode);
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
    worker?.terminate();worker=null;readiness=null;engineReady=false;
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(err);}
    pending.clear();
  }
  function engineCall(action,body={},transfer=[]){
    if(!worker){
      const current=worker=new Worker(workerURL);
      current.onerror=()=>{if(worker===current)failWorker(new Error('本地评分引擎未能启动，请重试。'));};
      current.onmessage=({data})=>{
        if(worker!==current)return;
        const op=pending.get(data.id);if(!op)return;
        clearTimeout(op.timer);pending.delete(data.id);
        data.ok?op.resolve(data.result):op.reject(new Error(data.message));
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++next,timer=setTimeout(()=>failWorker(new Error('评分等待超时，请检查网络或重试。')),action==='ready'?180000:45000);
      pending.set(id,{resolve,reject,timer});
      try{worker.postMessage({id,action,...body},transfer);}catch(err){failWorker(err);}
    });
  }
  function show(p,text,label,phase,disabled=false){
    p.dataset.phase=phase;
    const b=p.querySelector('[data-action=pron-score]');
    b.textContent=label;b.disabled=disabled;
    b.classList.toggle('primary',phase!=='result');
    b.classList.toggle('ghost',phase==='result');
    p.querySelector('[role=status]').textContent=text;
  }
  const supported=()=>window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder&&window.Worker;
  function readyPanel(p){
    show(p,isFree(p)?'录完可以核对浏览器识别的文字；发音评分在本机完成。':'已就绪。听完示范后，点一下开始录音。',
      isFree(p)?'开始表达评分':'开始跟读评分','ready');
  }
  function initEngine(){
    if(readiness)return readiness;
    const task=Promise.resolve().then(()=>engineCall('ready')).then(
      result=>{if(readiness===task)engineReady=true;return result;},
      err=>{if(readiness===task)failWorker(err);throw err;}
    );
    return readiness=task;
  }
  async function cachedEngine(){
    if(!window.caches)return false;
    cacheProbe ||= (async()=>{
      try{
        if(!await caches.has('ge-pronunciada-en-v1'))return false;
        const cache=await caches.open('ge-pronunciada-en-v1');
        const hits=await Promise.all(['model.onnx','pronunciada-en.bin'].map(name=>cache.match(new URL(name,workerURL))));
        return hits.every(r=>r?.ok);
      }catch(_){return false;}
    })();
    const probe=cacheProbe;
    try{return await probe;}finally{if(cacheProbe===probe)cacheProbe=null;}
  }
  async function loadPanel(p,fromCache=false){
    if(engineReady){readyPanel(p);return;}
    const token=epoch;
    const alive=()=>epoch===token&&p.isConnected&&p.dataset.phase==='loading';
    show(p,fromCache?'正在复用已下载的本地评分模型。录音不会上传。':'首次下载本地评分模型，约 75 MB。录音不会上传。','正在加载…','loading',true);
    try{
      await initEngine();
      if(alive())readyPanel(p);
    }catch(_){
      if(alive())show(p,'本地模型没能加载。检查网络后重试，也可以先跳过评分。','重试加载','download-error');
    }
  }
  async function syncPanel(p=panel()){
    if(!p?.isConnected||!['initial','loading'].includes(p.dataset.phase)||!supported())return;
    if(engineReady){readyPanel(p);return;}
    if(readiness)return loadPanel(p,true);
    if(p.dataset.phase==='loading')show(p,'可加载本地评分模型。录音不会上传。','加载本地评分','initial');
    const token=epoch, cached=await cachedEngine();
    if(epoch!==token||!p.isConnected||p.dataset.phase!=='initial')return;
    if(engineReady)readyPanel(p);
    else if(readiness||cached)return loadPanel(p,true);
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
  function chunkAlignment(p,words){
    const chunks=chunkPlayers(p),groups=chunks.map(c=>tokens(c.dataset.audioText));
    const spoken=words.map(w=>tokens(w.text));
    if(!groups.length||spoken.some(w=>w.length!==1)||groups.flat().join(' ')!==spoken.flat().join(' '))return null;
    return {chunks,which:groups.flatMap((g,i)=>g.map(()=>i))};
  }
  function practiceClip(p,words,word){
    const alignment=chunkAlignment(p,words);
    const found=alignment?.chunks[alignment.which[words.indexOf(word)]];
    return {target:found||p.parentElement.querySelector('[data-audio-id="sentence"]'),found};
  }
  function sequence(p,words){
    const alignment=chunkAlignment(p,words);
    if(!alignment&&!isFree(p))return null;
    const {chunks,which}=alignment||{chunks:[],which:[]};
    let longest=null;
    for(let i=1;i<words.length;i++){
      if(alignment&&which[i]!==which[i-1])continue; // A short break at an intended boundary is normal.
      const left=words[i-1],right=words[i];
      if(left.omitted||right.omitted||!(left.prob>=.75&&right.prob>=.75))continue;
      if(![left.start,left.end,right.start,right.end].every(Number.isFinite)||left.end-left.start<.07||right.end-right.start<.07)continue;
      const gap=right.start-left.end;
      if(gap>=.3&&gap<=3&&(!longest||gap>longest.gap))longest={left,right,gap,chunk:chunks[which[i]]};
    }
    return longest;
  }
  function showResult(p,r){
    const out=p.querySelector('[data-pron-result]'),free=isFree(p);
    const pct=x=>Math.round(x*100);
    if([r.accuracy,r.fluency,r.completeness].every(x=>Number.isFinite(x)&&x>=0&&x<=1))summaryScores.set(p,{accuracy:pct(r.accuracy),fluency:pct(r.fluency),completeness:pct(r.completeness)});
    const dl=node('div',null,'pron-metrics');
    for(const [label,value,note] of [['整句发音',r.accuracy,'不是逐词平均'],['流利度',r.fluency,'语速、停顿和衔接'],['完整度',r.completeness,free?'录音与本次文字的对齐程度':'有没有漏读']]){
      const m=node('div',null,'pron-metric');
      m.append(node('span',label),node('strong',pct(value)+' / 100'),node('small',note));dl.append(m);
    }
    out.replaceChildren(dl);
    if(free)out.append(node('p','只评价这次的发音和流利度，不判断意思是否答对。','pron-note'));
    const words=r.words.filter(w=>w.text&&(w.omitted||Number.isFinite(w.prob)));
    const stable=words.filter(w=>!w.omitted&&w.prob>=.85).sort((a,b)=>b.prob-a.prob).slice(0,3);
    const missing=words.filter(w=>w.omitted);
    const weak=words.filter(w=>!w.omitted&&w.prob<.65).sort((a,b)=>a.prob-b.prob);
    const first=missing[0]||weak[0]||null;
    const allClear=words.length>0&&words.every(w=>!w.omitted&&w.prob>=.85);
    if(allClear)out.append(node('p','逐词都没有检出明显错音，不等于整句满分。整句发音和流利度是另外评估的。','pron-note'));
    const coach=node('div',null,'pron-coaching');
    const card=(title,value,cls)=>{
      const el=node('section',null,'pron-coach-card '+cls);
      el.append(node('b',title),node('p',value));return el;
    };
    const keep=[r.completeness>=.999?(free?'录音与核对过的文字对齐了。':'这句读完整了，没有检出漏词。'):''];
    if(allClear)keep.push('各词都没检出明显错音，不用拆开重练每个词。');
    else if(stable.length)keep.push(stable.map(w=>w.text).join('、')+' 这些词没有检出明显错音。');
    if(!keep.some(Boolean))keep.push(r.completeness>0?'有些词已经读出；先把漏读或不稳的部分补齐。':'这次没找到能可靠点评的强项，换个安静环境再试。');
    coach.append(card('读得好的地方',keep.filter(Boolean).join(''),'keep'));
    let focus='',drill='',targetWord=null,timed=null;
    if(first?.omitted){
      targetWord=first;
      focus=(free?'录音中没有可靠对上：':'可能漏读：')+missing.slice(0,3).map(w=>w.text).join('、')+'。';
      drill=free?'回听 '+first.text+' 前后，确认转写对不对；如果文字没错，再把这几个词连起来说。':'听一下含 '+first.text+' 的示范，再把这个词连同前后词一起读。';
    }else if(first){
      targetWord=first;
      const phone=first.phones?.find(a=>soundPractice[a]);
      focus=first.text+' 是这遍里辨识把握较低的词。';
      drill=phone?(free?'可以单练 ':'可以对照听 ')+first.text+' 的 /'+phone+'/。'+soundPractice[phone]:
       free?'回听 '+first.text+'，把这个词和前后词连起来说一遍。':'先对照示范读 '+first.text+'，再把它连回原句。';
    }else if(r.fluency<.9&&(timed=sequence(p,words))){
      focus='这遍在 '+timed.left.text+' 和 '+timed.right.text+' 之间估计停了 '+timed.gap.toFixed(1)+' 秒。'+(free?'':'这两个词在同一意群。');
      drill=free?'如果不是刻意停顿，把 '+timed.left.text+' '+timed.right.text+' 连起来再说一次。':'跟示范把 '+timed.left.text+' '+timed.right.text+' 连起来读，再放回整段。';
    }else{
      const check=r.accuracy<.9?words.filter(w=>!w.omitted&&w.prob>=.65&&w.prob<.80).sort((a,b)=>a.prob-b.prob)[0]:null;
      if(check){
        targetWord=check;
        focus=check.text+' 可以对照听一下：这遍对这个词的辨识把握不够高，不一定读错了。';
        drill=free?'回听你的录音，留意 '+check.text+'；不需要改成参考答案的说法。':'听完示范，再回听你的录音，对比 '+check.text+'。不用改其他词。';
      }else if(r.completeness<.999){
        focus=free?'这次录音和核对文字没有完全对上。回听时可以核对文字，不能据此判断哪里答错。':'完整度偏低，但这遍没定位到具体漏词。回听录音，对一下有没有读到句尾。';
      }else if(r.fluency<.9){
        focus='流利度还有空间，但这遍没定位到具体停顿。回听时可以留意哪里卡住，不用照固定位置停。';
      }else if(r.accuracy<.9){
        focus='整句发音分还有空间，但这遍没定位到具体错音。不用猜哪个词读错了。';
      }else{
        focus=free?'这遍没发现需要单练的发音，可以继续。':'这遍没发现需要单练的地方，可以继续下一句。';
      }
    }
    coach.append(card(drill?'这次优先改':'本次反馈',focus,'focus'));
    out.append(coach);
    if(drill){
      const drillCard=node('section',null,'pron-next-drill');
      drillCard.append(node('b','下一遍怎么练'),node('p',drill));
      const {target,found}=timed?{target:timed.chunk,found:timed.chunk}:practiceClip(p,words,targetWord);
      if(target){
        const btn=node('button',found?'听这一段示范':'听整句示范','ghost');btn.type='button';
        btn.addEventListener('click',()=>{
          const d=target.closest('details');if(d)d.open=true;
          target.querySelector('.audio-toggle')?.click();
        });
        drillCard.append(btn);
      }
      out.append(drillCard);
    }
    if(words.length){
      const details=node('details',null,'pron-word-details'),grid=node('div',null,'pron-word-grid');
      details.append(node('summary','查看逐词点评'));
      for(const w of words){
        const label=w.omitted?(free?'未可靠对齐':'可能漏读'):w.prob>=.85?'未检出明显错音':w.prob<.65?'建议重练':free?'可回听':'可对照示范';
        grid.append(node('span',w.text+' · '+label,'pron-word-score'));
      }
      details.append(grid);out.append(details);
    }
    out.hidden=false;
    const next=p.parentElement.querySelector('[data-pron-next]');
    if(next){
      const label=next.dataset.nextLabel||'查看本句小结';
      next.textContent=label;next.setAttribute('aria-label',label);
      next.classList.remove('ghost');next.classList.add('primary');
    }
  }
  function pauseReplay(){
    if(replay&&!replay.audio.paused)replay.audio.pause();
  }
  function clearReplay(){
    if(!replay)return;
    const q=replay;replay=null;
    q.audio.pause();q.audio.removeAttribute('src');q.audio.load();
    URL.revokeObjectURL(q.url);
    q.button.hidden=true;q.note.hidden=true;q.button.onclick=null;
  }
  function attachReplay(p,blob){
    if(!p||!blob?.size||!window.URL?.createObjectURL||typeof Audio!=='function')return;
    const button=p.querySelector('[data-pron-replay]'),note=p.querySelector('[data-pron-replay-note]');
    if(!button||!note)return;
    clearReplay();
    const url=URL.createObjectURL(blob);let audio;
    try{audio=new Audio(url);}catch(_){URL.revokeObjectURL(url);return;}
    const q=replay={button,note,url,audio,blob};
    audio.preload='metadata';
    button.hidden=false;note.hidden=false;
    const setStatus=(playing,text)=>{
      if(replay!==q)return;
      button.textContent=playing?'暂停回听':'回听我的录音';
      button.setAttribute('aria-pressed',String(playing));
      note.textContent=text||'仅保留本句最近一次录音，换句或刷新后清除。';
    };
    button.onclick=()=>{
      if(replay!==q||!p.isConnected)return;
      if(!audio.paused){audio.pause();return;}
      if(typeof window.stopAudio==='function')window.stopAudio();
      if(audio.ended)audio.currentTime=0;
      try{Promise.resolve(audio.play()).catch(()=>setStatus(false,'暂时无法回听这段录音，请重试。'));}
      catch(_){setStatus(false,'暂时无法回听这段录音，请重试。');}
    };
    audio.onplaying=()=>setStatus(true,'正在播放你的录音。');
    audio.onpause=()=>setStatus(false);
    audio.onended=()=>setStatus(false);
    audio.onerror=()=>setStatus(false,'这个浏览器无法播放这段录音，请改用 Chrome 或 Safari。');
    setStatus(false);
  }
  function detach(){
    epoch++;clearReplay();
    const c=recording;recording=null;
    if(c&&c.rec.state!=='inactive'){
      c.rec.onstop=null;c.rec.ondataavailable=null;
      try{c.rec.stop();}catch(_){}
    }
    try{c?.speech?.abort();}catch(_){}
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
  function startFreeSpeech(c){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR)return;
    try{
      const sr=new SR();
      c.speech=sr;sr.lang='en-US';sr.interimResults=false;sr.continuous=true;
      c.transcript='';
      c.speechDone=new Promise(resolve=>{
        const finish=()=>resolve(c.transcript);
        sr.onresult=e=>{
          c.transcript=Array.from(e.results).filter(r=>r.isFinal!==false).map(r=>r[0].transcript).join(' ').trim();
        };
        sr.onerror=finish;sr.onend=finish;
      });
      sr.start();
    }catch(_){c.speech=null;c.speechDone=null;}
  }
  async function finishFreeSpeech(c){
    if(!c.speech||!c.speechDone)return '';
    try{c.speech.stop();}catch(_){}
    let timeout;
    try{return await Promise.race([c.speechDone,new Promise(resolve=>{timeout=setTimeout(()=>resolve(c.transcript||''),1600);})]);}
    finally{clearTimeout(timeout);}
  }
  async function scoreTranscript(p=panel()){
    const entry=p&&freeRecordings.get(p),input=p?.querySelector('[data-pron-transcript]'),submit=p?.querySelector('[data-pron-submit]');
    if(!p?.isConnected||!entry||p.dataset.phase==='scoring')return;
    const transcript=input.value.trim(),token=epoch,alive=()=>p.isConnected&&token===epoch;
    if(!/[a-z]/i.test(transcript)||transcript.split(/s+/).length>90){p.querySelector('[role=status]').textContent='请填你实际说的英文，最多 90 个词。';input.focus();return;}
    submit.disabled=true;pauseReplay();
    show(p,'正在本机分析这段表达的发音…','评分中…','scoring',true);
    try{
      const samples=entry.samples.slice();
      const result=await engineCall('score-expression',{lesson:Number(p.dataset.pronunciation),transcript,samples},[samples.buffer]);
      if(!alive())return;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      showResult(p,result);
      show(p,'发音评分已完成。','再录一遍','result');
    }catch(e){
      if(alive())show(p,e.message||'没能评分，请核对文字后重试。','再录一遍','awaiting-text');
    }finally{if(alive())submit.disabled=false;}
  }
  async function click(p=panel()){
    if(!p||!p.isConnected)return;
    const phase=p.dataset.phase,token=epoch,alive=()=>epoch===token&&p.isConnected;
    if(phase==='recording'){stop(recording);return;}
    if(phase==='loading'||phase==='scoring'||phase==='permission')return;
    if(!supported()){
      show(p,'这个浏览器不支持本地录音评分。请用最新版 Chrome 或 Safari，或跳过评分进入下一句。','本地评分不可用','unavailable',true);return;
    }
    if(phase==='initial'||phase==='download-error'||!engineReady)return loadPanel(p);
    pauseReplay();p.querySelector('[data-pron-result]').hidden=true;summaryScores.delete(p);
    freeRecordings.delete(p);if(isFree(p)){p.querySelector('[data-pron-submit]').hidden=true;p.querySelector('.pron-transcript-check').open=false;}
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
        recording=null;rec.onstop=null;try{c.speech?.abort();}catch(_){}closeMic(c);
        if(alive())show(p,'录音没能完成，请再试一次。','重录','ready');
      };
      rec.onstop=async()=>{
        closeMic(c);
        if(recording===c)recording=null;
        if(!alive())return;
        const free=isFree(p),transcriptPromise=free?finishFreeSpeech(c):null;
        show(p,free?'正在准备录音和识别文字…':'正在这台设备上分析发音…',free?'处理中…':'评分中…','scoring',true);
        try{
          const blob=new Blob(chunks,{type:rec.mimeType||chunks[0]?.type||'audio/webm'});
          try{attachReplay(p,blob);}catch(_){} // Replay is optional; never block local scoring.
          const samples=await pcm(blob);
          if(!alive())return;
          if(free){
            const heard=await transcriptPromise;
            if(!alive())return;
            const input=p.querySelector('[data-pron-transcript]');
            input.value=String(heard||'').slice(0,600);
            freeRecordings.set(p,{samples});
            p.querySelector('.pron-transcript-check').open=true;
            p.querySelector('[data-pron-submit]').hidden=false;
            show(p,heard?'看一下浏览器有没有听错，再评分。':'浏览器没有转写成功。可填你实际说的话再评分，或直接进入下一步。','再录一遍','awaiting-text');
            return;
          }
          const result=await engineCall('score',{lesson:Number(p.dataset.pronunciation),samples},[samples.buffer]);
          if(!alive())return;
          showResult(p,result);
          show(p,'本地评分已完成。分数供跟读练习参考。','再读一遍','result');
        }catch(e){
          if(alive())show(p,e.message||'没能完成本地评分。','重录','ready');
        }finally{chunks.length=0;}
      };
      rec.start();clearReplay();
      if(isFree(p))startFreeSpeech(c);
      c.timer=setTimeout(()=>stop(c),durationMax);
      show(p,isFree(p)?'正在录音。说完后点「结束录音」，最长 30 秒。':'正在录音。读完后点「结束并评分」，最长 30 秒。',
        isFree(p)?'结束录音':'结束并评分','recording');
    }catch(_){
      stream?.getTracks().forEach(t=>t.stop());
      if(alive())show(p,'麦克风未开启。请允许访问后重试，或跳过评分。','重试录音','ready');
    }
  }
  function currentArtifacts(p=panel()){
    if(!p)return null;
    const scores=summaryScores.get(p)||null,blob=replay?.button.closest('[data-pronunciation]')===p?replay.blob:null;
    return scores||blob?{scores,blob}:null;
  }
  function mountReplay(p,blob){try{attachReplay(p,blob);}catch(_){}}
  window.GEPronunciation={click,detach,syncPanel,pauseReplay,currentArtifacts,mountReplay,scoreTranscript};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>syncPanel(),{once:true});
  else syncPanel();
  window.addEventListener('pageshow',()=>syncPanel());
  window.addEventListener('pagehide',detach);
})();
