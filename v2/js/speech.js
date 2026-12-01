export function getVoices() {
  try {
    return window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  } catch {
    return [];
  }
}

export function pickVoice(lang = "en-US", uri = "") {
  const voices = getVoices();
  if (uri) {
    const v = voices.find((x) => x.voiceURI === uri);
    if (v) return v;
  }
  return (
    voices.find((v) => v.lang === lang && /google|samantha|daniel|karen|alex/i.test(v.name)) ||
    voices.find((v) => v.lang === lang) ||
    voices.find((v) => v.lang?.startsWith("en")) ||
    null
  );
}

export function speak(text, { rate = 0.9, voiceURI = "", lang = "en-US" } = {}) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve(false);
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text || ""));
      u.lang = lang;
      u.rate = Math.max(0.5, Math.min(1.5, Number(rate) || 0.9));
      const v = pickVoice(lang, voiceURI);
      if (v) u.voice = v;
      u.onend = () => resolve(true);
      u.onerror = () => resolve(false);
      window.speechSynthesis.speak(u);
    } catch {
      resolve(false);
    }
  });
}

export function stopSpeaking() {
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}

export function listen({ lang = "en-US", timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return reject(new Error("这个浏览器不支持语音识别，请用 Chrome/Edge，或直接跳过。"));
    let rec;
    try {
      rec = new SR();
    } catch (e) {
      return reject(e);
    }
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      try { rec.stop(); } catch {}
      reject(new Error("没有听到声音，请再试一次。"));
    }, timeout);
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const transcript = ev.results?.[0]?.[0]?.transcript || "";
      resolve(transcript);
    };
    rec.onerror = (ev) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const map = {
        "not-allowed": "麦克风权限被拒绝。请允许权限，或直接跳过。",
        "no-speech": "没有听到声音，请再试一次。",
        "audio-capture": "找不到麦克风。",
        network: "语音识别需要网络。",
      };
      reject(new Error(map[ev.error] || `语音识别失败：${ev.error}`));
    };
    rec.onend = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve("");
    };
    try {
      rec.start();
    } catch (e) {
      done = true;
      clearTimeout(timer);
      reject(e);
    }
  });
}
