export const V1_KEY = "gtrEnglishV1";
export const V2_KEY = "gtrEnglishV2";
export const AI_KEY_LOCAL = "gtrEnglishAIKeyLocal";
export const AI_KEY_SESSION = "gtrEnglishAIKeySession";

export function dateKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function startOfDay(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts, days) {
  return ts + days * 86400000;
}

export function addMinutes(ts, minutes) {
  return ts + minutes * 60000;
}

export function formatDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function dueLabel(ts, now = Date.now()) {
  if (!ts) return "—";
  const diff = ts - now;
  if (diff <= 0) return "现在";
  const min = Math.round(diff / 60000);
  if (min < 60) return `${min} 分钟后`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} 小时后`;
  return `${Math.round(h / 24)} 天后`;
}

export function defaultState() {
  return {
    schemaVersion: 2,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    settings: {
      track: "12w",
      pace: "starter",
      quotas: { a: 3, b: 2, c: 2, s: 2, d: 1 },
      rate: 0.9,
      voice: "",
      ai: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", remember: false },
    },
    placement: { done: false, score: 0, level: "unknown", date: null, answers: [] },
    items: {},
    sessions: {},
    errors: {},
    plan: { start: startOfDay(), track: "12w" },
    migration: { done: false, report: null },
  };
}

function mergeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const state = {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw.settings || {}), quotas: { ...base.settings.quotas, ...(raw.settings?.quotas || {}) }, ai: { ...base.settings.ai, ...(raw.settings?.ai || {}) } },
    placement: { ...base.placement, ...(raw.placement || {}) },
    items: raw.items && typeof raw.items === "object" ? raw.items : {},
    sessions: raw.sessions && typeof raw.sessions === "object" ? raw.sessions : {},
    errors: raw.errors && typeof raw.errors === "object" ? raw.errors : {},
    plan: { ...base.plan, ...(raw.plan || {}) },
    migration: { ...base.migration, ...(raw.migration || {}) },
  };
  if (!state.settings.ai.baseUrl) state.settings.ai.baseUrl = base.settings.ai.baseUrl;
  if (!state.settings.ai.model) state.settings.ai.model = base.settings.ai.model;
  if (!state.plan.start) state.plan.start = startOfDay();
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(V2_KEY);
    if (!raw) return defaultState();
    return mergeState(JSON.parse(raw));
  } catch (e) {
    console.warn("v2 state load failed", e);
    return defaultState();
  }
}

let saveTimer = null;
export function saveState(state, immediate = false) {
  state.updatedAt = Date.now();
  const write = () => {
    try {
      localStorage.setItem(V2_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("v2 save failed", e);
      window.dispatchEvent(new CustomEvent("gtr-toast", { detail: { text: "本地保存失败：存储空间可能已满", kind: "bad" } }));
    }
  };
  if (immediate) {
    clearTimeout(saveTimer);
    write();
    return;
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(write, 250);
}

export function readV1() {
  try {
    const raw = localStorage.getItem(V1_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function backupV1() {
  const raw = localStorage.getItem(V1_KEY);
  if (!raw) return null;
  const key = `${V1_KEY}.backup.${dateKey()}`;
  try {
    localStorage.setItem(key, raw);
    return key;
  } catch (e) {
    return null;
  }
}

export function getApiKey() {
  return localStorage.getItem(AI_KEY_LOCAL) || sessionStorage.getItem(AI_KEY_SESSION) || "";
}

export function setApiKey(key, remember) {
  clearApiKey();
  const trimmed = String(key || "").trim();
  if (!trimmed) return;
  if (remember) localStorage.setItem(AI_KEY_LOCAL, trimmed);
  else sessionStorage.setItem(AI_KEY_SESSION, trimmed);
}

export function clearApiKey() {
  localStorage.removeItem(AI_KEY_LOCAL);
  sessionStorage.removeItem(AI_KEY_SESSION);
}

export function exportState(state) {
  const copy = JSON.parse(JSON.stringify(state));
  copy.exportedAt = new Date().toISOString();
  copy.app = "guitar-english-v2";
  // API keys are stored separately and never live in state.
  if (copy.settings?.ai) delete copy.settings.ai.apiKey;
  return JSON.stringify(copy, null, 2);
}

export function importState(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== "guitar-english-v2") throw new Error("这不是 GUITAR ENGLISH v2 的导出文件");
  if (parsed.schemaVersion !== 2) throw new Error("不支持的 schemaVersion");
  return mergeState(parsed);
}

export function todaySession(state) {
  const key = dateKey();
  if (!state.sessions[key]) state.sessions[key] = { new: 0, review: 0, correct: 0, minutes: 0, byModule: {} };
  return state.sessions[key];
}

export function touchSession(state, module, isNew, correct, minutes = 0) {
  const s = todaySession(state);
  if (isNew) s.new += 1;
  else s.review += 1;
  if (correct) s.correct += 1;
  s.minutes += minutes;
  s.byModule[module] = s.byModule[module] || { new: 0, review: 0, correct: 0 };
  if (isNew) s.byModule[module].new += 1;
  else s.byModule[module].review += 1;
  if (correct) s.byModule[module].correct += 1;
}
