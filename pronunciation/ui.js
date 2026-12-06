'use strict';
(()=>{
  const workerURL=new URL('worker.js?v=free-expression-v1',document.currentScript.src);
  const durationMax=30000;
  let worker=null, readiness=null, engineReady=false, cacheProbe=null, next=0, epoch=0, recording=null, replay=null;
  const pending=new Map(), summaryScores=new WeakMap(), freeRecordings=new WeakMap(), observedInputs=new WeakSet();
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
  function freeCoach(p,words,r,transcript,card,out){
    const mode=p.dataset.pronunciationMode;
    const timed=r.fluency<.92?sequence(p,words):null;
    const review=words.filter(w=>w.omitted||w.prob<.65);
    const coach=node('div',null,'pron-coaching');
    if(mode==='expression'){
      const said=transcript.trim();
      coach.append(card('你刚才这样说',said,'keep'));
      if(timed){
        coach.append(card('哪里可以说得更顺',
          '你在 '+timed.left.text+' 和 '+timed.right.text+' 之间停了约 '+timed.gap.toFixed(1)+' 秒。回听一下；如果不是有意停顿，下一遍把这两个词连起来。','focus'));
      }else if(review.length){
        const word=review[0],idx=words.indexOf(word);
        const phrase=words.slice(Math.max(0,idx-1),idx+2).map(w=>w.text).join(' ');
        coach.append(card('回听这一小段','「'+phrase+'」里的 '+word.text+' 没有可靠听清。先回听核对，再保留自己的说法重说这一段。','focus'));
      }else{
        const check=p.dataset.pronPrompt?.trim();
        coach.append(card('和中文题意对照',check?'「'+check+'」里的意思都说到了吗？到本句小结再对照另一种说法。':'到本句小结再对照题意，不用和示范逐词一样。','focus'));
      }
    }else{
      let raw=[];
      try{raw=JSON.parse(p.dataset.pronCues||'[]');}catch(_){}
      const cues=Array.isArray(raw)?raw.filter(x=>typeof x==='string'&&tokens(x).length).slice(0,4):[];
      const spoken=words.flatMap(w=>w.omitted||w.prob<.65?['']:tokens(w.text));
      const contains=cue=>{const parts=tokens(cue);return spoken.some((_,i)=>parts.every((t,j)=>t===spoken[i+j]));};
      if(cues.length){
        const used=cues.filter(contains),other=cues.filter(c=>!used.includes(c));
        coach.append(card('这次用到的提示词',used.length?used.join('、'):'没听出和屏幕上提示词一致的说法。','keep'));
        coach.append(card(other.length?'下一遍试试这个词':'换个说法再练',
          other.length?'没有可靠对上：'+other.join('、')+'。换了词形或同义词也可能匹配不到；如果你原本想用其中一个，试着把 '+other[0]+' 放进自己的句子。':
          '提示词都用到了。下一遍可以保留这些词，换一种句子开头，不用背示范。','focus'));
      }else{
        coach.append(card('用自己的话说',transcript.trim(),'keep'));
      }
      const cueWords=new Set(cues.flatMap(tokens));
      const weakCue=review.find(w=>tokens(w.text).some(t=>cueWords.has(t)));
      if(weakCue)coach.append(card('这个提示词值得回听',weakCue.text+' 在录音里不够清楚，回听它前后几秒，再把它放回你的句子。','focus'));
    }
    out.append(coach);
  }
  function showResult(p,r,transcript=''){
    const out=p.querySelector('[data-pron-result]'),free=isFree(p);
    const pct=x=>Math.round(x*100);
    if([r.accuracy,r.fluency,r.completeness].every(x=>Number.isFinite(x)&&x>=0&&x<=1))summaryScores.set(p,{accuracy:pct(r.accuracy),fluency:pct(r.fluency),completeness:pct(r.completeness)});
    const dl=node('div',null,free?'pron-metrics pron-metrics-free':'pron-metrics');
    const metrics=[['整句发音',r.accuracy,'不是逐词平均'],['流利度',r.fluency,'语速、停顿和衔接']];
    if(!free)metrics.push(['完整度',r.completeness,'有没有漏读']);
    for(const [label,value,note] of metrics){
      const m=node('div',null,'pron-metric');
      m.append(node('span',label),node('strong',pct(value)+' / 100'),node('small',note));dl.append(m);
    }
    out.replaceChildren(dl);
    if(free)out.append(node('p','分数只评录音的发音和流利度，不判断意思是否答对。','pron-note'));
    const words=r.words.filter(w=>w.text&&(w.omitted||Number.isFinite(w.prob)));
    const stable=words.filter(w=>!w.omitted&&w.prob>=.85).sort((a,b)=>b.prob-a.prob).slice(0,3);
    const missing=words.filter(w=>w.omitted);
    const weak=words.filter(w=>!w.omitted&&w.prob<.65).sort((a,b)=>a.prob-b.prob);
    const first=missing[0]||weak[0]||null;
    const allClear=words.length>0&&words.every(w=>!w.omitted&&w.prob>=.85);
    if(!free&&allClear)out.append(node('p','逐词都没有检出明显错音，不等于整句满分。整句发音和流利度是另外评估的。','pron-note'));
    const coach=node('div',null,'pron-coaching');
    const card=(title,value,cls)=>{
      const el=node('section',null,'pron-coach-card '+cls);
      el.append(node('b',title),node('p',value));return el;
    };
    if(free)freeCoach(p,words,r,transcript,card,out);
    else{
      const keep=[r.completeness>=.999?'这句读完整了，没有检出漏词。':''];
      if(allClear)keep.push('各词都没检出明显错音，不用拆开重练每个词。');
      else if(stable.length)keep.push(stable.map(w=>w.text).join('、')+' 这些词没有检出明显错音。');
      if(!keep.some(Boolean))keep.push(r.completeness>0?'有些词已经读出；先把漏读或不稳的部分补齐。':'这次没找到能可靠点评的强项，换个安静环境再试。');
      coach.append(card('读得好的地方',keep.filter(Boolean).join(''),'keep'));
      let focus='',drill='',targetWord=null,timed=null;
      if(first?.omitted){
        targetWord=first;
        focus='可能漏读：'+missing.slice(0,3).map(w=>w.text).join('、')+'。';
        drill='听一下含 '+first.text+' 的示范，再把这个词连同前后词一起读。';
      }else if(first){
        targetWord=first;
        const phone=first.phones?.find(a=>soundPractice[a]);
        focus=first.text+' 是这遍里辨识把握较低的词。';
        drill=phone?'可以对照听 '+first.text+' 的 /'+phone+'/。'+soundPractice[phone]:
         '先对照示范读 '+first.text+'，再把它连回原句。';
      }else if(r.fluency<.9&&(timed=sequence(p,words))){
        focus='这遍在 '+timed.left.text+' 和 '+timed.right.text+' 之间估计停了 '+timed.gap.toFixed(1)+' 秒。这两个词在同一意群。';
        drill='跟示范把 '+timed.left.text+' '+timed.right.text+' 连起来读，再放回整段。';
      }else{
        const check=r.accuracy<.9?words.filter(w=>!w.omitted&&w.prob>=.65&&w.prob<.80).sort((a,b)=>a.prob-b.prob)[0]:null;
        if(check){
          targetWord=check;
          focus=check.text+' 可以对照听一下：这遍对这个词的辨识把握不够高，不一定读错了。';
          drill='听完示范，再回听你的录音，对比 '+check.text+'。不用改其他词。';
        }else if(r.completeness<.999){
          focus='完整度偏低，但这遍没定位到具体漏词。回听录音，对一下有没有读到句尾。';
        }else if(r.fluency<.9){
          focus='流利度还有空间，但这遍没定位到具体停顿。回听时可以留意哪里卡住，不用照固定位置停。';
        }else if(r.accuracy<.9){
          focus='整句发音分还有空间，但这遍没定位到具体错音。不用猜哪个词读错了。';
        }else{
          focus='这遍没发现需要单练的地方，可以继续。';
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
  const speechClass=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
  const localSpeechOptions={langs:['en-US'],processLocally:true};
  async function localSpeechState(SR){
    if(typeof SR?.available!=='function'||typeof SR?.install!=='function')return 'unavailable';
    let timer;
    try{return await Promise.race([SR.available(localSpeechOptions),new Promise(resolve=>{timer=setTimeout(()=>resolve('unavailable'),600);})]);}
    catch(_){return 'unavailable';}
    finally{clearTimeout(timer);}
  }
  function startFreeSpeech(c,SR,useLocal){
    if(!SR){c.speechError='unsupported';return;}
    try{
      const sr=new SR();
      c.speech=sr;sr.lang='en-US';sr.interimResults=true;sr.continuous=true;
      if(useLocal)sr.processLocally=true;
      c.transcript='';
      c.speechDone=new Promise(resolve=>{
        sr.onresult=e=>{
          c.transcript=Array.from(e.results).filter(r=>r.isFinal!==false).map(r=>r[0].transcript).join(' ').trim();
        };
        sr.onerror=e=>{c.speechError=e.error||'unknown';resolve(c.transcript);};
        sr.onend=()=>resolve(c.transcript);
      });
      const desktopChrome=/Chrome\/(\d+)/.exec(navigator.userAgent);
      const sharesTrack=!!desktopChrome&&Number(desktopChrome[1])>=135&&!/Android|Mobile/.test(navigator.userAgent);
      if(sharesTrack||useLocal){
        const track=c.stream.getAudioTracks()[0];
        sr.start(track);
      }else sr.start();
    }catch(_){c.speech=null;c.speechDone=null;c.speechError='start';}
  }
  async function finishFreeSpeech(c){
    if(!c.speech||!c.speechDone)return '';
    try{c.speech.stop();}catch(_){}
    let timeout;
    try{return await Promise.race([c.speechDone,new Promise(resolve=>{timeout=setTimeout(()=>{
      c.speechError||='timeout';
      try{c.speech.abort();}catch(_){}
      resolve(c.transcript||'');
    },4500);})]);}
    finally{clearTimeout(timeout);closeMic(c);}
  }
  function clearLocalSpeechOption(p){p.querySelector('[data-pron-local-speech]')?.remove();}
  function offerLocalSpeech(p,SR){
    clearLocalSpeechOption(p);
    const button=node('button','安装本机英文转写','secondary');
    button.type='button';button.dataset.pronLocalSpeech='';
    p.querySelector('.pron-controls').append(button);
    button.onclick=async()=>{
      button.disabled=true;
      button.textContent='正在安装英语语言包…';
      try{
        if(!await SR.install(localSpeechOptions))throw new Error();
        if(!button.isConnected)return;
        clearLocalSpeechOption(p);
        if(p.dataset.phase==='ready')show(p,'本机英文转写已安装。再录一遍试试。','再录一遍','ready');
      }catch(_){
        if(!button.isConnected)return;
        button.disabled=false;
        button.textContent='重试安装本机英文转写';
        if(p.dataset.phase==='ready')show(p,'英语语言包没安装成功。请检查网络后重试。','再录一遍','ready');
      }
    };
  }
  function speechFailure(error){
    if(error==='network')return '浏览器英文转写连不上。录音可以回听。';
    if(error==='not-allowed'||error==='service-not-allowed')return '浏览器不允许英文转写。录音可以回听。';
    if(error==='audio-capture')return '英文转写没接到麦克风声音。请确认浏览器选对了麦克风。';
    if(['unsupported','start','language-not-supported','language-unavailable'].includes(error))return '这个浏览器没有启动英文转写。录音可以回听。';
    if(error==='timeout')return '英文转写等太久，没有返回文字。录音可以回听。';
    return '没有识别到本次说的英文。可回听、再录一遍，或进入下一步。';
  }
  const apostropheFixes=new Map(
    ['aren','couldn','didn','doesn','don','hadn','hasn','haven','isn','mightn','mustn',
      'needn','shan','shouldn','wasn','weren','won','wouldn','can']
    .map(stem=>[stem.slice(0,-1)+"'nt",stem+"'t"])
  );
  function fixApostrophes(text){
    const changes=new Map();
    const corrected=text.replace(/\b[a-z]+['’][a-z]+\b/gi,word=>{
      const fix=apostropheFixes.get(word.toLowerCase().replace(/’/g,"'"));
      if(!fix)return word;
      const changed=word===word.toUpperCase()?fix.toUpperCase():/^[A-Z]/.test(word)?fix[0].toUpperCase()+fix.slice(1):fix;
      changes.set(word,changed);
      return changed;
    });
    return {corrected,changes};
  }
  function matchesHeard(heard,transcript){
    const expected=tokens(fixApostrophes(heard).corrected),actual=tokens(transcript);
    if(!expected.length||!actual.length)return false;
    // Ordered overlap lets users fix recognition mistakes without scoring unrelated typed text.
    const row=new Uint8Array(actual.length+1);
    for(const word of expected){
      let diag=0;
      for(let j=1;j<=actual.length;j++){
        const previous=row[j];
        row[j]=word===actual[j-1]?diag+1:Math.max(previous,row[j-1]);
        diag=previous;
      }
    }
    return row[actual.length]>=Math.ceil(Math.max(expected.length,actual.length)*2/3);
  }
  function clearTranscriptFix(p){p.querySelector('[data-pron-fix]')?.remove();}
  function offerTranscriptFix(p,input,submit,original,fix){
    const replacements=[...fix.changes].map(([from,to])=>`「${from}」改为「${to}」`).join('，');
    show(p,`拼写建议：${replacements}。改完可用原录音评分。`,'再录一遍','awaiting-text');
    const button=node('button','应用拼写修正并评分','secondary');
    button.type='button';button.dataset.pronFix='';
    submit.before(button);
    button.onclick=()=>{
      if(!p.isConnected||input.value.trim()!==original){button.remove();return;}
      input.value=fix.corrected;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      submit.focus();
      void scoreTranscript(p);
    };
    button.focus();
  }
  async function scoreTranscript(p=panel()){
    const entry=p&&freeRecordings.get(p),input=p?.querySelector('[data-pron-transcript]'),submit=p?.querySelector('[data-pron-submit]');
    if(!p?.isConnected||!input||!submit||p.dataset.phase==='scoring')return;
    clearTranscriptFix(p);
    p.querySelector('[data-pron-result]').hidden=true;
    summaryScores.delete(p);
    if(!entry?.heard){
      show(p,'没有识别到本次说的英文。仅输入文字不能评发音，可以再录一遍或进入下一步。','再录一遍','ready');
      submit.hidden=true;
      return;
    }
    const transcript=input.value.trim(),token=epoch,alive=()=>p.isConnected&&token===epoch;
    if(!/[a-z]/i.test(transcript)||transcript.split(/\s+/).length>90){p.querySelector('[role=status]').textContent='请填你实际说的英文，最多 90 个词。';input.focus();return;}
    const fix=fixApostrophes(transcript);
    if(fix.changes.size){offerTranscriptFix(p,input,submit,transcript,fix);return;}
    if(!matchesHeard(entry.heard,transcript)){
      show(p,'这段文字和本次录音识别到的内容差别较大。请核对实际说的话，或再录一遍。','再录一遍','awaiting-text');
      input.focus();return;
    }
    submit.disabled=true;input.readOnly=true;pauseReplay();
    show(p,'正在本机分析这段表达的发音…','评分中…','scoring',true);
    try{
      const samples=entry.samples.slice();
      const result=await engineCall('score-expression',{lesson:Number(p.dataset.pronunciation),transcript,samples},[samples.buffer]);
      if(!alive())return;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      showResult(p,result,transcript);
      entry.confirmedExpression=transcript;
      show(p,'发音评分已完成。','再录一遍','result');
    }catch(e){
      if(alive())show(p,e.message||'没能评分，请核对文字后重试。','再录一遍','awaiting-text');
    }finally{if(alive()){submit.disabled=false;input.readOnly=false;}}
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
    pauseReplay();
    if(typeof window.stopAudio==='function')window.stopAudio();
    p.querySelector('[data-pron-result]').hidden=true;summaryScores.delete(p);
    freeRecordings.delete(p);if(isFree(p)){clearTranscriptFix(p);clearLocalSpeechOption(p);p.querySelector('[data-pron-submit]').hidden=true;p.querySelector('.pron-transcript-check').open=false;p.querySelector('[data-pron-transcript]').value='';}
    show(p,'等待浏览器麦克风授权…','等待麦克风…','permission',true);
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
      if(!alive()){stream.getTracks().forEach(t=>t.stop());return;}
      const freeMode=isFree(p),SR=freeMode?speechClass():null;
      const localState=freeMode?await localSpeechState(SR):'unavailable';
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
        clearTimeout(c.timer);
        if(!alive()){if(recording===c)recording=null;try{c.speech?.abort();}catch(_){}closeMic(c);return;}
        const free=isFree(p);
        const transcriptPromise=free?finishFreeSpeech(c).finally(()=>closeMic(c)):null;
        if(!free)closeMic(c);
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
            const recognized=String(heard||'').slice(0,600).trim();
            const canScore=tokens(recognized).some(word=>/[a-z]/i.test(word));
            input.value=recognized;
            if(canScore){
              freeRecordings.set(p,{samples,heard:recognized});
              if(!observedInputs.has(input)){
                observedInputs.add(input);
                input.addEventListener('input',()=>{
                  clearTranscriptFix(p);
                  p.querySelector('[data-pron-result]').hidden=true;summaryScores.delete(p);
                });
              }
            }
            p.querySelector('.pron-transcript-check').open=canScore;
            p.querySelector('[data-pron-submit]').hidden=!canScore;
            show(p,canScore?'核对浏览器识别的英文，再用本次录音评分。':speechFailure(c.speechError),'再录一遍',canScore?'awaiting-text':'ready');
            if(!canScore&&['downloadable','downloading'].includes(localState))offerLocalSpeech(p,SR);
            return;
          }
          const result=await engineCall('score',{lesson:Number(p.dataset.pronunciation),samples},[samples.buffer]);
          if(!alive())return;
          showResult(p,result);
          show(p,'本地评分已完成。分数供跟读练习参考。','再读一遍','result');
        }catch(e){
          if(alive())show(p,e.message||'没能完成本地评分。','重录','ready');
        }finally{if(recording===c)recording=null;chunks.length=0;}
      };
      rec.start();clearReplay();
      if(freeMode)startFreeSpeech(c,SR,localState==='available');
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
    const confirmedExpression=scores&&isFree(p)?freeRecordings.get(p)?.confirmedExpression||'':'';
    return scores||blob?{scores,blob,confirmedExpression}:null;
  }
  function mountReplay(p,blob){try{attachReplay(p,blob);}catch(_){}}
  window.GEPronunciation={click,detach,syncPanel,pauseReplay,currentArtifacts,mountReplay,scoreTranscript};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>syncPanel(),{once:true});
  else syncPanel();
  window.addEventListener('pageshow',()=>syncPanel());
  window.addEventListener('pagehide',detach);
})();
