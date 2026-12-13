/* Exact English chunk + its existing Heart file ID. Times in ms, before replay padding.
   No inferred boundaries or speech-synthesis substitute for an original clip. */
(function (global) {
  'use strict';
  const catalog = {
    "d5eb738559143669": {"text": "I hope it stays like this for the weekend.", "cues": [{"text": "hope it", "type": "link", "from": 294, "to": 689, "sounds": "[hoʊ.pɪt]", "note": "hope 末尾的 /p/ 直接接 it 的 /ɪ/，中间不停。别刻意把 /p/ 读成 /b/。"}, {"text": "for", "type": "weak", "from": 1470, "to": 2405, "sounds": "/fɚ/", "note": "听 for the weekend。for 轻轻带过，重音落在 weekend 上。"}]},
    "f50fa677e9f4bc43": {"text": "Lovely weather today, isn't it?", "cues": [{"text": "isn't it", "type": "link", "from": 1560, "to": 2235, "sounds": "", "note": "把 isn’t it 当成一个小节奏。听两个词怎样连在一起，中间别加停顿。"}]},
    "647dc1283cd6a32b": {"text": "I hope it didn't cause trouble.", "cues": [{"text": "hope it", "type": "link", "from": 308, "to": 694, "sounds": "[hoʊ.pɪt]", "note": "hope 末尾的 /p/ 直接接 it 的 /ɪ/，不用刻意读成 /b/。"}]},
    "0b1d17502bdceee6": {"text": "take a short break", "cues": [{"text": "take a", "type": "link", "from": 0, "to": 1287, "sounds": "/k/ + /ə/", "note": "听 take a short break。take 末尾的 /k/ 接上轻读的 a，别在两个词中间停。"}]},
    "c013b98d5d7c92ce": {"text": "for a lesson?", "cues": [{"text": "for", "type": "weak", "from": 0, "to": 1080, "sounds": "/fɚ/", "note": "听 for a lesson。for 和 a 都轻一点，lesson 更突出。"}]},
    "73e40520291268e6": {"text": "Let me put it another way,", "cues": [{"text": "put it", "type": "link", "from": 432, "to": 1654, "sounds": "", "note": "听 put it another way。put 和 it 连着说，中间别加元音。"}]},
    "c3b1d01b2aa75db4": {"text": "I'll work on it this week.", "cues": [{"text": "work on it", "type": "link", "from": 344, "to": 878, "sounds": "", "note": "一口气读完 work on it。先把 work 的 /k/ 接到 on，再把 on 的 /n/ 接到 it。"}]},
    "5878cb9c998705c6": {"text": "Have a great weekend, and see you next week!", "cues": [{"text": "Have a", "type": "link", "from": 0, "to": 1370, "sounds": "/v/ + /ə/", "note": "听 Have a great weekend。上牙轻触下唇发 /v/，顺势接上轻读的 a。"}]},
    "0d2c98724f367a8a": {"text": "Could I see the menu, please?", "cues": [{"text": "Could I", "type": "link", "from": 0, "to": 403, "sounds": "/d/ + /aɪ/", "note": "Could 的 /d/ 直接接 I，两词之间不换气。"}]},
    "c233dd1f83cd0f76": {"text": "and a glass of water, please.", "cues": [{"text": "glass of", "type": "link", "from": 305, "to": 1394, "sounds": "", "note": "听 glass of water。把 glass 末尾的 /s/ 接到轻读的 of 上。"}]},
    "a90c116e47001900": {"text": "Can I have the bill, please?", "cues": [{"text": "Can I", "type": "link", "from": 0, "to": 411, "sounds": "/n/ + /aɪ/", "note": "舌尖发完 Can 的 /n/，顺势张口接 I。"}]},
    "35f060341bbe81dc": {"text": "Could you make it less spicy, please?", "cues": [{"text": "make it", "type": "link", "from": 364, "to": 1480, "sounds": "/k/ + /ɪ/", "note": "make 末尾的 /k/ 接 it 的 /ɪ/。中间别加一声“克”。"}]},
    "6d33c8e92ebe49a5": {"text": "Is it far from here,", "cues": [{"text": "Is it", "type": "link", "from": 0, "to": 397, "sounds": "/z/ + /ɪ/", "note": "Is 末尾是 /z/。保持声带振动，直接连到 it。"}]},
    "c4fc7bbb68f4de24": {"text": "Can I pay by card", "cues": [{"text": "Can I", "type": "link", "from": 0, "to": 398, "sounds": "/n/ + /aɪ/", "note": "舌尖发完 Can 的 /n/，顺势张口接 I。"}]},
    "b9462adb598fd238": {"text": "Could I get a receipt, please?", "cues": [{"text": "Could I", "type": "link", "from": 0, "to": 366, "sounds": "/d/ + /aɪ/", "note": "Could 的 /d/ 直接接 I，两词之间不换气。"}]},
    "6bb30cdbd44aa971": {"text": "Can I take a message?", "cues": [{"text": "Can I", "type": "link", "from": 0, "to": 501, "sounds": "/n/ + /aɪ/", "note": "听 Can 末尾的鼻音 /n/ 怎样滑到 I。"}, {"text": "take a", "type": "link", "from": 517, "to": 1640, "sounds": "/k/ + /ə/", "note": "听 take a message。把 take 的 /k/ 连到轻读的 a。"}]},
    "a9394cc484e83757": {"text": "Can you hold on a moment?", "cues": [{"text": "hold on", "type": "link", "from": 419, "to": 1572, "sounds": "/d/ + 元音", "note": "听 hold on a moment。hold 的 /d/ 直接接到 on，不要在中间停。"}]},
    "d11f0810b0c2589a": {"text": "Have a nice day, and talk to you soon.", "cues": [{"text": "Have a", "type": "link", "from": 0, "to": 1312, "sounds": "/v/ + /ə/", "note": "听 Have a nice day。上牙轻触下唇发 /v/，顺势接上轻读的 a。"}]},
    "63ee8d304fd9387f": {"text": "for a relaxed feel.", "cues": [{"text": "for", "type": "weak", "from": 0, "to": 1410, "sounds": "/fɚ/", "note": "听 for a relaxed feel。for 和 a 都轻一点，把重音留给 relaxed。"}]},
    "bc6fca94f7881b20": {"text": "Can we push it back an hour?", "cues": [{"text": "push it", "type": "link", "from": 375, "to": 807, "sounds": "/ʃ/ + /ɪ/", "note": "把 push 末尾的气流直接送到 it 的开头。"}]},
    "fcd10fdb53268510": {"text": "Tune up to the note instead of down.", "cues": [{"text": "Tune up", "type": "link", "from": 0, "to": 496, "sounds": "/n/ + /ʌ/", "note": "Tune 末尾的 /n/ 直接接 up，两个词连成一组。"}]},
    "e0ff3b7efae4d2d6": {"text": "Should I use a pick or my fingers?", "cues": [{"text": "Should I", "type": "link", "from": 0, "to": 1045, "sounds": "/d/ + /aɪ/", "note": "Should 的 /d/ 贴着 I 读，中间别加元音。"}]},
    "ef9ea4c9053d05ea": {"text": "Can I learn songs before I learn music theory?", "cues": [{"text": "Can I", "type": "link", "from": 0, "to": 1440, "sounds": "/n/ + /aɪ/", "note": "舌尖发完 Can 的 /n/，顺势张口接 I。"}]},
    "10e73e04f2636217": {"text": "Is it too late for me to start?", "cues": [{"text": "Is it", "type": "link", "from": 0, "to": 430, "sounds": "/z/ + /ɪ/", "note": "Is 末尾是 /z/，直接连到 it。"}, {"text": "for", "type": "weak", "from": 970, "to": 1252, "sounds": "/fɚ/", "note": "听 for me。for 读得短而轻，别把两个词读得一样重。"}]},
    "86720cac6307f01b": {"text": "Work on the chord changes and the strumming pattern", "cues": [{"text": "Work on", "type": "link", "from": 0, "to": 1645, "sounds": "/k/ + 元音", "note": "把 Work 末尾的 /k/ 连到 on，听起来像一组。"}]},
    "1adb5e82ec6a3466": {"text": "Keep it behind the neck", "cues": [{"text": "Keep it", "type": "link", "from": 0, "to": 553, "sounds": "/p/ + /ɪ/", "note": "Keep 的 /p/ 接 it 的 /ɪ/，和 hope it 是同一种接法。"}]},
    "0b18d7c981a5c70c": {"text": "Play for a friend first,", "cues": [{"text": "for", "type": "weak", "from": 371, "to": 976, "sounds": "/fɚ/", "note": "听 for a friend。for 和 a 轻轻掠过，friend 稍重。"}]},
    "1bb9d4de925c54de": {"text": "Don't look at your picking hand,", "cues": [{"text": "look at", "type": "link", "from": 353, "to": 1700, "sounds": "", "note": "把 look 末尾的 /k/ 连到 at，中间别停。"}]},
    "2fd24c5dcf8f75ce": {"text": "My friend signed us up for a cooking class,", "cues": [{"text": "signed us up", "type": "link", "from": 839, "to": 1436, "sounds": "", "note": "听 signed 的 /d/ 接 us，再把 us 末尾的 /s/ 连到 up。"}]},
    "05bd4a388c039af6": {"text": "Could you hold for a second?", "cues": [{"text": "for", "type": "weak", "from": 786, "to": 1681, "sounds": "/fɚ/", "note": "听 for a second。for 和 a 都轻一点，second 更突出。"}]},
    "49fc35be8e2885bc": {"text": "Could I book an appointment with the doctor", "cues": [{"text": "Could I", "type": "link", "from": 0, "to": 428, "sounds": "/d/ + /aɪ/", "note": "Could 的 /d/ 直接接 I，两词之间不换气。"}, {"text": "book an", "type": "link", "from": 433, "to": 1554, "sounds": "/k/ + 元音", "note": "听 book an appointment。book 末尾的 /k/ 接上轻读的 an。"}]},
    "432fb1ed5c0b93bb": {"text": "Would it be all right", "cues": [{"text": "Would it", "type": "link", "from": 0, "to": 347, "sounds": "/d/ + /ɪ/", "note": "Would 末尾的 /d/ 直接连到 it 的 /ɪ/。"}]},
    "bed45eb77013f6dd": {"text": "so could I swap it for a medium?", "cues": [{"text": "swap it", "type": "link", "from": 500, "to": 1118, "sounds": "/p/ + /ɪ/", "note": "把 swap 的 /p/ 直接接到 it 的 /ɪ/。"}, {"text": "for", "type": "weak", "from": 1120, "to": 1982, "sounds": "/fɚ/", "note": "听 for a medium。for 和 a 都很轻，重音落在 medium 上。"}]}
  };
  const key = () => 'gtrEnglishV1:connected-speech:' + activeOwner;
  const preference = new Map();
  function visible() {
    if (preference.has(key())) return preference.get(key());
    try { return localStorage.getItem(key()) !== 'off'; } catch (_) { return true; }
  }
  function available(text) {
    const id = global.HEART_AUDIO_V1?.[text];
    return catalog[id]?.text === text ? id : '';
  }
  function cueLabel(cue) { return cue.type === 'weak' ? '弱读' : '连读'; }
  function display(cue) { return esc(cue.text).replace(/ /g, '‿'); }

  function marked(text) {
    const id = available(text);
    if (!id || !visible()) return esc(text);
    let at = 0, html = '';
    for (const [n, cue] of catalog[id].cues.entries()) {
      const start = text.indexOf(cue.text, at);
      if (start < 0) return esc(text);
      html += esc(text.slice(at, start)) +
        '<button type="button" lang="en" class="cs-mark cs-' + cue.type +
        '" data-cs-id="' + id + '" data-cs-n="' + n +
        '" aria-label="' + cueLabel(cue) + '：' + esc(cue.text) +
        '" aria-expanded="false">' + display(cue) + '</button>';
      at = start + cue.text.length;
    }
    return html + esc(text.slice(at));
  }

  const tipText = enabled => enabled ? '点有颜色的词，听它们在这个意群里怎么读。' : '勾选“显示连读”，就能点词听发音。';

  function lesson(chunks, subtitles) {
    if (!chunks || subtitles === 'none' || !chunks.some(c => available(c[0]))) return null;
    return {
      marked,
      tip: '<span data-cs-tip>' + tipText(visible()) + '</span>',
      tools: '<label class="cs-option"><input type="checkbox" data-cs-enable ' +
        (visible() ? 'checked' : '') + '><span>显示连读</span></label>'
    };
  }

  function detail(cue) {
    return '<div id="cs-detail" class="cs-detail cs-' + cue.type + '" role="region" aria-label="' + cueLabel(cue) + '提示">' +
      '<div class="cs-head"><span class="cs-badge">' + cueLabel(cue) + '</span>' +
      '<b lang="en">' + display(cue) + '</b><span class="cs-sounds">' + esc(cue.sounds) + '</span>' +
      '<button type="button" data-cs-close aria-label="收起发音提示">×</button></div>' +
      '<p>' + esc(cue.note) + '</p><div class="cs-actions">' +
      '<button type="button" data-cs-play>▶ 听原声片段</button>' +
      '<button type="button" data-cs-repeat aria-pressed="false">循环听</button>' +
      '<span class="cs-rate"></span></div>' +
      '<div role="status" class="cs-error"></div></div>';
  }

  function sync() {
    const panel = document.getElementById('cs-detail');
    if (!panel) return;
    const ours = audio.source?.connectedClip === panel.dataset.clip;
    const active = ours && (audio.phase === 'playing' || audio.phase === 'loading');
    const looping = active && audio.source.loop;
    const label = active ? 'Ⅱ 暂停' : ours && audio.phase === 'paused' ? '▶ 继续播放' : '▶ 听原声片段';
    const change = (selector, text) => {
      const node = panel.querySelector(selector);
      if (node.textContent !== text) node.textContent = text;
    };
    change('[data-cs-play]', label);
    change('[data-cs-repeat]', looping ? '停止循环' : '循环听');
    panel.querySelector('[data-cs-repeat]').setAttribute('aria-pressed', String(!!looping));
    change('.cs-rate', '跟随语速 ' + formatRate(D.rate) + '×');
    change('.cs-error', ours && audio.phase === 'error' ? '原声片段暂时无法播放，请重试。' : '');
  }

  function close(focus) {
    const trigger = document.querySelector('.cs-mark[aria-expanded="true"]');
    if (audio.source?.connectedClip) stopAudio();
    document.getElementById('cs-detail')?.remove();
    if (trigger) {
      trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-controls');
      if (focus) trigger.focus({preventScroll:true});
    }
  }

  function play(panel, loop) {
    const clip = panel.dataset.clip;
    const current = audio.source?.connectedClip === clip;
    if (current && ['loading','playing'].includes(audio.phase)) {
      if (!loop) { pauseAudio(); return; }
      if (audio.source.loop) { stopAudio(); return; }
      audio.source.loop = true;
      sync();
      return;
    }
    if (current && audio.phase === 'paused') {
      audio.source.loop = loop;
      resumeAudio();
      return;
    }
    global.GEPronunciation?.pauseReplay();
    startAudio({
      id:'connected:' + clip, connectedClip:clip, loop,
      segments:[panel.querySelector('[lang="en"]').textContent]
    });
  }

  document.addEventListener('change', e => {
    if (!e.target.matches('[data-cs-enable]')) return;
    close(false);
    const flag = e.target.checked;
    preference.set(key(), flag);
    const tip = document.querySelector('[data-cs-tip]');
    if (tip) tip.textContent = tipText(flag);
    try { localStorage.setItem(key(), flag ? 'on' : 'off'); } catch (_) {}
    // Change only the English labels, not the active player, progress or translation.
    document.querySelectorAll('.chunk-list [data-chunk-row] .audio-player.inline').forEach(row => {
      const copy = row.querySelector('.chunk-copy .en');
      if (copy) copy.innerHTML = marked(row.dataset.audioText);
    });
  });

  document.addEventListener('click', e => {
    const marker = e.target.closest?.('.cs-mark');
    if (marker) {
      const wasOpen = marker.getAttribute('aria-expanded') === 'true';
      close(false);
      if (wasOpen) return;
      const id = marker.dataset.csId;
      const cue = catalog[id].cues[Number(marker.dataset.csN)];
      const row = marker.closest('[data-chunk-row]');
      row.insertAdjacentHTML('beforeend', detail(cue));
      marker.setAttribute('aria-expanded','true');
      marker.setAttribute('aria-controls','cs-detail');
      const panel = row.querySelector('#cs-detail');
      panel.dataset.clip = id + '-' + cue.from + '-' + cue.to;
      sync();
      // A short tap previews this link, but never cuts off a full sentence or a running playlist.
      if (!['playing','loading','paused'].includes(audio.phase)) play(panel, false);
      return;
    }
    const panel = e.target.closest?.('#cs-detail');
    if (!panel) return;
    if (e.target.closest('[data-cs-close]')) close(true);
    else if (e.target.closest('[data-cs-play]')) play(panel, false);
    else if (e.target.closest('[data-cs-repeat]')) play(panel, true);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('cs-detail')) close(true);
  });
  global.GEConnectedSpeech = {lesson, sync};
})(window);
