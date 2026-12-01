import {
  loadContent, moduleItems, itemText, itemZh, itemModuleLabel, norm,
} from "./content.js";
import {
  loadState, saveState, dateKey, startOfDay, formatDate, dueLabel,
  todaySession, touchSession, readV1, backupV1, getApiKey, setApiKey, clearApiKey,
  exportState, importState, V2_KEY, AI_KEY_LOCAL, AI_KEY_SESSION,
} from "./store.js";
import { newTrack, schedule, isDue, dueTracks, stateFor, nextDue, gradeLabel } from "./srs.js";
import {
  addEvidence, addError, masteryCounts, weakItems, placementResult, quotasForLevel, topErrors,
} from "./assess.js";
import { migrateV1, hasV1Data, migrationSummary } from "./migrate.js";
import { speak, stopSpeaking, listen, getVoices } from "./speech.js";
import { reviewAnswer, testConnection, aiConfig, aiErrorText } from "./ai.js";

const app = document.getElementById("app");
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modal-body");
const toastEl = document.getElementById("toast");

let content = null;
let state = null;
let route = (location.hash || "#today").slice(1) || "today";
let session = null;
let pl = null;
let listening = null;
let sentenceDetail = null;
let aiContext = null;
let busy = false;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function toast(text, kind = "") {
  toastEl.textContent = text;
  toastEl.className = `toast ${kind}`;
  toastEl.hidden = false;
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => { toastEl.hidden = true; }, 3600);
}

function showModal(html) {
  modalBody.innerHTML = html;
  modal.hidden = false;
}
function closeModal() {
  modal.hidden = true;
  modalBody.innerHTML = "";
}

function go(r) {
  stopSpeaking();
  if (r !== "session") session = null;
  if (!String(r).startsWith("listening")) listening = null;
  if (!String(r).startsWith("sentences")) sentenceDetail = null;
  if (location.hash === `#${r}`) render();
  else location.hash = r;
}

function activeTab() {
  if (route.startsWith("study") || route === "session") return "study";
  if (route.startsWith("listening")) return "listening";
  if (route.startsWith("sentences")) return "sentences";
  if (route === "report") return "report";
  if (route === "plan") return "plan";
  if (route === "settings") return "settings";
  return "today";
}

function renderTabs() {
  const wrap = document.getElementById("tabs");
  wrap.hidden = !state.placement.done;
  const active = activeTab();
  for (const b of wrap.querySelectorAll(".tab")) {
    b.classList.toggle("active", b.dataset.route === active);
  }
}

function weekNo() {
  const days = Math.floor((startOfDay() - startOfDay(state.plan.start)) / 86400000);
  return clamp(Math.floor(days / 7) + 1, 1, 12);
}

function streak() {
  let n = 0;
  const d = new Date();
  for (;;) {
    const key = dateKey(d.getTime());
    const s = state.sessions[key];
    if (s && (s.new || s.review)) n += 1;
    else if (key !== dateKey()) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function quota(module) {
  return Number(state.settings.quotas[module.toLowerCase()] ?? 2);
}
function doneNew(module) {
  return Number(state.sessions[dateKey()]?.byModule?.[module]?.new || 0);
}
function allItems() {
  return [...content.all, ...Object.values(state.legacyItems || {})];
}
function legacyItems() {
  return Object.values(state.legacyItems || {});
}
function dueItems() {
  const now = Date.now();
  return content.all.filter((item) => state.items[item.id] && dueTracks(state, item.id, now).length);
}
function legacyDueItems() {
  const now = Date.now();
  return legacyItems().filter((item) => state.items[item.id] && dueTracks(state, item.id, now).length);
}
function newItems(module) {
  return moduleItems(content, module).filter((item) => !state.items[item.id]);
}
function itemModule(item) {
  return item.module || "A";
}
function preferredTrack(item, tracks) {
  if (item.module === "A") return tracks[0];
  return tracks.includes("prod") ? "prod" : tracks[0];
}
function isLegacy(item) {
  return item.type === "legacy" || !!item.legacy;
}

function highlight(text, term) {
  const t = esc(text);
  if (!term) return t;
  try {
    return t.replace(new RegExp(escRe(esc(term)), "ig"), (m) => `<b>${m}</b>`);
  } catch {
    return t;
  }
}
function blankExample(text, term) {
  try {
    return esc(text).replace(new RegExp(escRe(esc(term)), "ig"), "____");
  } catch {
    return esc(text);
  }
}
function blankAnswer(item) {
  const b = String(item.blank || "");
  const [before, after] = b.split("____");
  if (before == null || after == null) return item.phrase || "";
  const start = item.phrase.indexOf(before);
  const end = item.phrase.lastIndexOf(after);
  if (start < 0 || end < 0) return item.phrase || "";
  return item.phrase.slice(start + before.length, end).trim();
}

async function init() {
  try {
    content = await loadContent();
    state = loadState();
    if (!state.legacyItems) state.legacyItems = {};
    render();
    window.addEventListener("hashchange", () => {
      route = (location.hash || "#today").slice(1) || "today";
      render();
    });
    document.getElementById("tabs").addEventListener("click", (e) => {
      const b = e.target.closest(".tab");
      if (b) go(b.dataset.route);
    });
    document.getElementById("modal-close").onclick = closeModal;
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => {
        if (route === "settings") render();
      };
    }
    modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  } catch (e) {
    app.innerHTML = `<div class="card"><h1>加载失败</h1><p class="error">${esc(e.message)}</p><p class="muted">请通过 HTTP 打开（GitHub Pages 或本地服务器）。直接双击 <span class="kbd">v2/index.html</span> 时，浏览器会阻止读取 JSON。</p></div>`;
  }
}

/* ---------- placement & onboarding ---------- */

function startPlacement() {
  const orders = content.placement.questions.map((q) =>
    q.type === "self" ? q.options.map((_, i) => i) : shuffle(q.options.map((_, i) => i))
  );
  pl = { i: 0, answers: [], orders };
  go("placement");
}

function skipPlacement() {
  state.placement = { done: true, score: 0, level: "B1", date: Date.now(), answers: [], skipped: true };
  if (!state.migration.done) state.plan.start = startOfDay();
  state.settings.quotas = quotasForLevel("B1");
  saveState(state);
  go("today");
}

function pickPlacement(value) {
  if (!pl) return;
  pl.answers[pl.i] = Number(value);
  if (pl.i + 1 < content.placement.questions.length) {
    pl.i += 1;
    render();
  } else {
    finishPlacement();
  }
}

function finishPlacement() {
  const result = placementResult(pl.answers, content.placement.questions);
  state.placement = { done: true, ...result, date: Date.now(), answers: pl.answers };
  if (!state.migration.done) state.plan.start = startOfDay();
  state.settings.quotas = quotasForLevel(result.level);
  saveState(state);
  pl = { ...pl, result };
  render();
}

function renderPlacement() {
  if (state.placement.done && !pl) {
    const v1 = readV1();
    const canMigrate = hasV1Data(v1) && !state.migration.done;
    app.innerHTML = `<div class="hero"><h1>校准完成</h1><p class="muted">当前估计：<b>${esc(state.placement.level)}</b>${state.placement.skipped ? "（跳过）" : ` · 正确 ${state.placement.correct || 0}/${state.placement.scored || 0}`}</p><p>${esc(state.placement.summary || "可以开始了。")}</p><button class="btn" onclick="gtr.go('today')">进入今日</button></div>${canMigrate ? `<div class="card"><h2>还有旧版进度</h2><p class="muted">检测到经典版数据。迁移后旧进度会进入复习队列，旧数据不会被删除。</p><button class="btn ghost" onclick="gtr.migrateNow()">迁移旧进度</button></div>` : ""}`;
    return;
  }
  if (pl?.result) {
    const r = pl.result;
    app.innerHTML = `<div class="hero"><h1>你的起点：${esc(r.level)}</h1><p class="muted">听力/阅读 ${r.correct}/${r.scored} · 自评 ${r.selfAvg}/2</p><p>${esc(r.summary)}</p><div class="row"><button class="btn" onclick="gtr.go('today')">进入今日</button><button class="btn ghost" onclick="gtr.startPlacement()">重测</button></div></div>`;
    return;
  }
  if (!pl) {
    const v1 = readV1();
    const canMigrate = hasV1Data(v1) && !state.migration.done;
    app.innerHTML = `<div class="hero"><span class="badge">第一次使用</span><h1>先校准，再开始</h1><p>12 道题，约 8 分钟。没有及格线，只是为了决定你从哪一层开始。听不懂就选最接近的，不要查词典。</p><div class="row"><button class="btn" onclick="gtr.startPlacement()">开始校准</button><button class="btn ghost" onclick="gtr.skipPlacement()">跳过，按 B1 开始</button></div></div>${canMigrate ? `<div class="card"><h2>检测到经典版进度</h2><p class="muted">可以先迁移旧进度，再做校准；旧数据不会被删除。</p><button class="btn ghost" onclick="gtr.migrateNow()">迁移旧进度</button></div>` : ""}<div class="card"><h2>你会得到什么</h2><div class="grid three"><div><b>A 核心词汇</b><p class="muted small">识别 + 拼写 + 造句</p></div><div><b>B/C 动短与句式</b><p class="muted small">语境 + 填空 + 角色模拟</p></div><div><b>D 听力口语</b><p class="muted small">盲听 + 跟读 + 复述</p></div></div></div>`;
    return;
  }
  const q = content.placement.questions[pl.i];
  const n = pl.i + 1;
  const total = content.placement.questions.length;
  const order = pl.orders?.[pl.i] || q.options.map((_, i) => i);
  const options = order.map((i) => `<button class="option" onclick="gtr.pickPlacement(${i})">${esc(q.options[i])}</button>`).join("");
  app.innerHTML = `<div class="card"><div class="row between"><span class="badge">${n}/${total}</span><span class="muted small">${esc(q.skill || "")}</span></div><div class="progress"><i style="width:${pct(pl.i, total)}%"></i></div><h2 class="mt">${esc(q.q)}</h2>${q.type === "listen" ? `<div class="answer"><button class="btn small" onclick="gtr.playPlacement()">▶ 播放</button><span class="muted small">可以重播 2 次</span></div>` : ""}<div class="options">${options}</div></div>`;
}

function playPlacement() {
  if (!pl) return;
  const q = content.placement.questions[pl.i];
  if (q?.audio) speak(q.audio, { rate: state.settings.rate, voiceURI: state.settings.voice });
}

/* ---------- migration ---------- */

function migrateNow() {
  if (!hasV1Data(readV1())) return toast("没有找到经典版进度。", "bad");
  if (Object.keys(state.items || {}).length && !confirm("v2 里已经有学习记录。迁移会用旧数据生成新的复习队列，当前 v2 进度会被覆盖。继续？")) return;
  const backup = backupV1();
  const v1 = readV1();
  try {
    const next = migrateV1(v1, content);
    next.legacyItems = next.legacyItems || {};
    state = next;
    saveState(state, true);
    showModal(`<h2>迁移完成</h2><p class="muted small">旧数据备份：${esc(backup || "未生成（可能已存在）")}</p><pre style="white-space:pre-wrap">${esc(migrationSummary(state))}</pre><p class="muted small">旧版“掌握”只算识别层，不会直接变成 v2 的“运用/产出”。</p><button class="btn" onclick="gtr.closeModal();gtr.go('placement')">去做校准</button>`);
  } catch (e) {
    toast(`迁移失败：${e.message}`, "bad");
  }
}

/* ---------- today ---------- */

function todayView() {
  const due = dueItems().length;
  const totalNew = ["A", "B", "C", "S"].reduce((n, m) => n + Math.max(0, quota(m) - doneNew(m)), 0);
  const mc = masteryCounts(state, content.all);
  const mastered = (mc[3] || 0) + (mc[4] || 0);
  const todayRaw = state.sessions[dateKey()] || { new: 0, review: 0, correct: 0 };
  const v2New = Object.values(todayRaw.byModule || {}).reduce((n, x) => n + (x.new || 0), 0);
  const v2Review = Object.values(todayRaw.byModule || {}).reduce((n, x) => n + (x.review || 0), 0);
  const today = { ...todayRaw, new: v2New, review: v2Review };
  const v1 = readV1();
  const canMigrate = hasV1Data(v1) && !state.migration.done;
  const legacyDue = legacyDueItems().length;
  const week = weekNo();
  const planWeek = content.plan.weeks.find((w) => w.week === week) || content.plan.weeks[0];
  return `
    ${canMigrate ? `<div class="warn mb">检测到经典版进度。<button class="btn small ghost" onclick="gtr.migrateNow()">迁移旧进度</button></div>` : ""}
    ${legacyDue ? `<div class="warn mb">旧版遗留内容有 ${legacyDue} 条到期。它们不占今天的 120 条主复习，可在「报告」里单独复习。</div>` : ""}
    <div class="hero">
      <div class="row between"><span class="badge">第 ${week} 周 · ${esc(planWeek.phase)}</span><span class="badge ${state.placement.level === "A2" ? "warn" : "ok"}">${esc(state.placement.level || "B1")}</span></div>
      <h1>今天练 60 分钟，不用一次性做完</h1>
      <p class="muted">${esc(planWeek.title)}：${esc(planWeek.focus[0])}</p>
      <div class="progress"><i style="width:${pct(today.new + today.review, Math.max(1, totalNew + due))}%"></i></div>
      <p class="muted small">今日已完成 ${today.new + today.review} 张卡 · 连续 ${streak()} 天${todayRaw.legacy ? ` · 旧版迁移记录：新 ${todayRaw.new} / 复习 ${todayRaw.review}` : ""}</p>
    </div>
    <div class="stats">
      <div class="stat"><b>${due}</b><span>现在到期</span></div>
      <div class="stat"><b>${totalNew}</b><span>今日新内容</span></div>
      <div class="stat"><b>${mastered}</b><span>运用层以上</span></div>
      <div class="stat"><b>${Object.keys(state.items).length}</b><span>接触过的条目</span></div>
    </div>
    <div class="grid two">
      <div class="card"><h2>先清复习</h2><p class="muted">到期 ${due} 条。复习优先，但每天最多 120 条；清不完不欠债。</p><button class="btn" ${due ? "" : "disabled"} onclick="gtr.startReview()">开始复习</button></div>
      <div class="card"><h2>再学新内容</h2><p class="muted">A ${doneNew("A")}/${quota("A")} · B ${doneNew("B")}/${quota("B")} · C ${doneNew("C")}/${quota("C")} · S ${doneNew("S")}/${quota("S")}</p><div class="row"><button class="btn ghost" onclick="gtr.go('study')">打开学习</button><button class="btn ghost" onclick="gtr.go('listening')">听力</button></div></div>
    </div>
    <div class="card"><div class="row between"><h2>今日建议顺序</h2><span class="badge">${esc(content.pack.id)}</span></div><ol class="muted"><li>10 分钟：到期复习（A/B/C/S 混合）</li><li>15 分钟：模块 A 新词 + 造句</li><li>10 分钟：B 或 C 的语境填空</li><li>15 分钟：D 听力（盲听 → 跟读 → 复述）</li><li>10 分钟：输出/角色模拟</li></ol><p class="muted small">内容包 1：A ${content.pack.counts.A} · B ${content.pack.counts.B} · C ${content.pack.counts.C} · S ${content.pack.counts.S} · D ${content.pack.counts.D}。学完后进入复习，等待内容包 2。</p></div>
    ${canMigrate ? `<div class="card"><h2>旧版进度</h2><p class="muted">迁移不会删除经典版数据；旧“掌握”只算识别层。</p><button class="btn ghost" onclick="gtr.migrateNow()">迁移旧进度</button></div>` : ""}
  `;
}

/* ---------- study ---------- */

function studyView() {
  const cards = ["A", "B", "C"].map((m) => {
    const items = moduleItems(content, m);
    const due = items.filter((i) => state.items[i.id] && dueTracks(state, i.id).length).length;
    const fresh = items.filter((i) => !state.items[i.id]).length;
    return `<div class="card"><div class="row between"><span class="tag">${m}</span><span class="badge">${esc(itemModuleLabel(m))}</span></div><h2>${items.length} 条</h2><p class="muted">到期 ${due} · 未学 ${fresh} · 今日新内容 ${doneNew(m)}/${quota(m)}</p><button class="btn" onclick="gtr.startSession('${m}')">开始 ${m}</button></div>`;
  }).join("");
  return `<div class="hero"><h1>学习</h1><p class="muted">先复习到期内容，再按配额学新内容。每个模块的“新内容”每天有上限。</p></div><div class="grid three">${cards}</div><div class="card"><h2>长难句</h2><p class="muted">24 句，分 4 个阶段。每天 2 句，先盲听再复述。</p><button class="btn ghost" onclick="gtr.startSession('S')">开始句子</button> <button class="btn ghost" onclick="gtr.go('sentences')">查看句库</button></div><div class="card"><h2>内容包 1</h2><p class="muted">A ${content.pack.counts.A} / B ${content.pack.counts.B} / C ${content.pack.counts.C} / S ${content.pack.counts.S} / D ${content.pack.counts.D}。这是 beta 样张，不是 12 周全量。</p></div>`;
}

/* ---------- session ---------- */

function startReview() {
  const now = Date.now();
  const cap = Math.max(0, 120 - Number(todaySession(state).review || 0));
  if (!cap) return toast("今天的主复习已经到 120 条上限。剩下的明天继续，不欠债。");
  const queue = [];
  for (const item of content.all) {
    if (!state.items[item.id]) continue;
    const tracks = dueTracks(state, item.id, now);
    if (!tracks.length) continue;
    queue.push({ item, track: preferredTrack(item, tracks), isNew: false });
    if (queue.length >= Math.min(20, cap)) break;
  }
  if (!queue.length) return toast("现在没有到期复习。");
  session = { module: "R", queue, index: 0, correct: 0, start: Date.now() };
  go("session");
}

function startLegacyReview() {
  const now = Date.now();
  const queue = [];
  for (const item of legacyItems()) {
    if (!state.items[item.id]) continue;
    const tracks = dueTracks(state, item.id, now);
    if (!tracks.length) continue;
    queue.push({ item, track: tracks[0], isNew: false });
    if (queue.length >= 20) break;
  }
  if (!queue.length) return toast("旧版遗留内容现在没有到期项。");
  session = { module: "L", queue, index: 0, correct: 0, start: Date.now() };
  go("session");
}

function startSession(module) {
  if (module === "D") return go("listening");
  const now = Date.now();
  const items = moduleItems(content, module);
  const due = [];
  const fresh = [];
  for (const item of items) {
    const st = state.items[item.id];
    if (!st) { fresh.push(item); continue; }
    const tracks = dueTracks(state, item.id, now);
    if (tracks.length) due.push({ item, track: preferredTrack(item, tracks), isNew: false });
  }
  const limit = Math.max(0, quota(module) - doneNew(module));
  const cap = Math.max(0, 120 - Number(todaySession(state).review || 0));
  const queue = [];
  due.slice(0, Math.min(12, cap)).forEach((x) => queue.push(x));
  fresh.slice(0, limit).forEach((item) => {
    if (module === "A") {
      queue.push({ item, track: "rec", isNew: true });
      queue.push({ item, track: "prod", isNew: false, ofNew: true, phase: "produce" });
    } else {
      queue.push({ item, track: "prod", isNew: true });
    }
  });
  if (!queue.length) return toast(`模块 ${module} 今天没有到期内容，也没有新内容了。`);
  session = { module, queue, index: 0, correct: 0, start: Date.now() };
  go("session");
}

function sessionEntry() {
  return session?.queue?.[session.index] || null;
}

function finishSession() {
  const s = session;
  session = null;
  if (!s) return go("study");
  const minutes = Math.max(1, Math.round((Date.now() - s.start) / 60000));
  todaySession(state).minutes += minutes;
  saveState(state);
  showModal(`<h2>本轮完成</h2><p>完成 ${s.queue.length} 张卡，答对/记得 <b>${s.correct}</b> 张。</p><p class="muted">用时约 ${minutes} 分钟。下一轮到期时间已按四档调度更新。</p><div class="row"><button class="btn" onclick="gtr.closeModal();gtr.go('today')">回到今日</button><button class="btn ghost" onclick="gtr.closeModal();gtr.go('study')">继续学习</button></div>`);
}

function renderSession() {
  if (!session) return studyView();
  if (session.index >= session.queue.length) return finishSessionView();
  const e = sessionEntry();
  const item = e.item;
  const m = itemModule(item);
  const total = session.queue.length;
  const n = session.index + 1;
  const head = `<div class="row between"><span class="badge">${n}/${total}</span><span class="muted small">${esc(itemModuleLabel(m))} · ${e.isNew || e.ofNew ? "新内容" : "复习"} · ${e.track === "prod" ? "产出/运用" : "识别"}</span></div><div class="progress"><i style="width:${pct(session.index, total)}%"></i></div>`;
  if (m === "A") return head + cardA(e);
  if (m === "B") return head + cardB(e);
  if (m === "C") return head + cardC(e);
  if (m === "S") return head + cardS(e);
  if (m === "D") return head + cardD(e);
  return head + cardLegacy(e);
}

function finishSessionView() {
  return `<div class="card"><h2>本轮完成</h2><p>完成了 ${session.queue.length} 张卡。</p><button class="btn" onclick="gtr.finishSession()">查看总结</button></div>`;
}

function cardA(e) {
  const it = e.item;
  if (e.track === "rec") {
    if (!e.revealed) {
      return `<div class="card center"><p class="muted">先回忆中文，再显示答案</p><div class="big en">${esc(it.term)}</div><div class="ipa">${esc(it.ipa || "")}</div><div class="row" style="justify-content:center"><button class="btn small ghost" onclick="gtr.say('${esc(it.term).replace(/'/g, "\\'")}')">🔊 发音</button><button class="btn" onclick="gtr.reveal()">显示答案</button></div></div>`;
    }
    return `<div class="card"><div class="big en">${esc(it.term)}</div><div class="ipa">${esc(it.ipa || "")} · ${esc(it.pos || "")} · L${it.level}</div><div class="answer"><b>${esc(it.zh)}</b><p class="small">${highlight(it.example, it.term)}</p><p class="muted small">搭配：${esc(it.collocation || "—")}</p></div>${gradeButtons()}</div>`;
  }
  const example = blankExample(it.example, it.term);
  return `<div class="card"><p class="muted">看中文和例句，拼出这个词；可以听发音。</p><div class="answer"><b>${esc(it.zh)}</b><p class="small">${example}</p></div><div class="field"><label>拼写/短语</label><input class="input" id="prod-input" autocomplete="off" spellcheck="false" value="${esc(e.input || "")}"></div><div class="row"><button class="btn" onclick="gtr.checkA()">检查</button><button class="btn ghost" onclick="gtr.say('${esc(it.term).replace(/'/g, "\'")}')">🔊 听发音</button></div>${e.checked ? `<div class="${e.inputCorrect ? "success" : "error"} mt">${e.inputCorrect ? "拼对了。" : `正确拼写：<b>${esc(it.term)}</b>`}</div>` : ""}${gradeButtons()}</div>`;
}

// 选择题选项：按题目 id 做稳定打乱，同一题每次进入顺序一致；旧数据无 options 时回退到填空。
const e_orderCache = new Map();
function choiceOptions(it) {
  const src = Array.isArray(it.options) && it.options.length === 4 ? it.options.slice() : null;
  if (!src) return null;
  if (!e_orderCache.has(it.id)) {
    let h = 2166136261;
    for (const ch of String(it.id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    e_orderCache.set(it.id, src.map((_, i) => ({ i, k: (h = (Math.imul(h ^ i, 2654435761) >>> 0)) })).sort((a, b) => a.k - b.k).map((x) => x.i));
  }
  return e_orderCache.get(it.id).map((i) => src[i]);
}

function cardB(e) {
  const it = e.item;
  const opts = choiceOptions(it);
  if (!opts) return cardBLegacy(e); // 兼容旧题库（无 options 字段）
  if (!e.revealed) {
    const context = esc(it.context || "");
    const picked = e.input || "";
    const cls = (o) => {
      if (!e.checked) return picked === o ? "option picked" : "option";
      if (o === it.phrase) return "option correct";
      if (picked === o) return "option wrong";
      return "option";
    };
    const buttons = opts.map((o, i) => `<button class="${cls(o)}" data-opt="${esc(o)}" onclick="gtr.pickB(${JSON.stringify(o)})">${String.fromCharCode(65 + i)}. ${esc(o)}</button>`).join("");
    return `<div class="card"><p class="muted">读句子，选出最合适的动短/搭配。</p><div class="answer">${context}</div><p class="muted small">中文提示：${esc(it.zh)}</p><div class="options">${buttons}</div><div class="row"><button class="btn" onclick="gtr.checkB()" ${e.checked ? "disabled" : ""}>检查</button><button class="btn ghost" onclick="gtr.reveal()">显示答案</button></div>${e.checked ? `<div class="${e.inputCorrect ? "success" : "error"} mt">${e.inputCorrect ? "对了。" : `正确答案：<b>${esc(it.phrase)}</b>`}</div>` : ""}${e.checked || e.revealed ? `<div class="answer mt"><b>${esc(it.zh)}</b><p class="small">${esc(it.example)}</p></div>` : ""}</div>`;
  }
  return `<div class="card"><div class="big en">${esc(it.phrase)}</div><div class="answer"><b>${esc(it.zh)}</b><p class="small">${esc(it.context)}</p><p class="small">近义：${esc(it.synonym || "—")}</p><p class="small">易混：${esc(it.contrast || "—")}</p></div>${gradeButtons()}</div>`;
}

function cardBLegacy(e) {
  const it = e.item;
  if (!e.revealed) {
    const context = blankExample(it.context, it.phrase);
    return `<div class="card"><p class="muted">在语境里补全动短/搭配。</p><div class="answer">${context}</div><div class="field"><label>你的答案</label><input class="input" id="prod-input" autocomplete="off" spellcheck="false" value="${esc(e.input || "")}"></div><div class="row"><button class="btn" onclick="gtr.checkB()">检查</button><button class="btn ghost" onclick="gtr.reveal()">显示答案</button></div>${e.checked ? `<div class="${e.inputCorrect ? "success" : "error"} mt">${e.inputCorrect ? "对了。" : `参考答案：<b>${esc(it.phrase)}</b>`}</div>` : ""}${e.checked || e.revealed ? `<div class="answer mt"><b>${esc(it.zh)}</b><p class="small">${esc(it.example)}</p></div>` : ""}</div>`;
  }
  return `<div class="card"><div class="big en">${esc(it.phrase)}</div><div class="answer"><b>${esc(it.zh)}</b><p class="small">${esc(it.context)}</p><p class="small">近义：${esc(it.synonym || "—")}</p><p class="small">易混：${esc(it.contrast || "—")}</p></div>${gradeButtons()}</div>`;
}

function pickB(opt) {
  const e = sessionEntry();
  if (!e || e.checked) return;
  e.input = opt;
  render();
}

function cardC(e) {
  const it = e.item;
  if (!e.revealed) {
    return `<div class="card"><p class="muted">${esc(it.scene)}</p><div class="answer">${esc(it.blank)}</div><p class="muted small">中文：${esc(it.zh)}</p><div class="field"><label>补全这句话</label><input class="input" id="prod-input" autocomplete="off" spellcheck="false" value="${esc(e.input || "")}"></div><div class="row"><button class="btn" onclick="gtr.checkC()">检查</button><button class="btn ghost" onclick="gtr.reveal()">显示答案</button></div>${e.checked ? `<div class="${e.inputCorrect ? "success" : "error"} mt">${e.inputCorrect ? "对了。" : `参考答案：<b>${esc(blankAnswer(it))}</b>`}</div>` : ""}</div>`;
  }
  return `<div class="card"><div class="big en" style="font-size:26px">${esc(it.phrase)}</div><div class="answer"><b>${esc(it.zh)}</b><p class="small">场景：${esc(it.scene)}</p><p class="small">语气：${esc(it.register)}</p><p class="small">变体：${esc((it.variants || []).join(" / "))}</p></div>${gradeButtons()}</div>`;
}

function cardS(e) {
  const it = e.item;
  if (!e.step) e.step = 0;
  if (e.step === 0) {
    return `<div class="card center"><p class="muted">盲听：不要看文本，最多听 2 次。</p><button class="btn" onclick="gtr.say(${JSON.stringify(it.text)})">▶ 播放</button><div class="row mt" style="justify-content:center"><button class="btn ghost" onclick="gtr.sentenceStep(1)">我听完了</button></div></div>`;
  }
  if (e.step === 1) {
    return `<div class="card"><p class="muted">你抓住了什么？</p><div class="options"><button class="option" onclick="gtr.sentenceGist(2)">抓住了主旨</button><button class="option" onclick="gtr.sentenceGist(1)">只抓到一些词</button><button class="option" onclick="gtr.sentenceGist(0)">基本没听懂</button></div></div>`;
  }
  if (e.step === 2) {
    return `<div class="card"><div class="big en" style="font-size:24px">${esc(it.text)}</div><p class="muted">${esc(it.zh)}</p><div class="answer"><p class="small"><b>语法：</b>${esc(it.grammar)}</p><p class="small"><b>发音：</b>${esc(it.pronunciation)}</p></div><details class="mt"><summary>简化版</summary><p class="small">${esc(it.simplified)}</p></details><div class="row mt"><button class="btn ghost" onclick="gtr.say(${JSON.stringify(it.text)})">🔊 再听</button><button class="btn" onclick="gtr.sentenceStep(3)">去复述</button></div></div>`;
  }
  return `<div class="card"><p class="muted">用英语复述这句话的意思，不要求逐字。</p><div class="field"><textarea id="ai-input" placeholder="In my own words..."></textarea></div><div class="row"><button class="btn ghost" onclick="gtr.speechRetell()">🎤 说一遍</button><button class="btn ghost" onclick="gtr.aiReview('sentence')">AI 反馈</button><button class="btn ghost" onclick="gtr.sentenceStep(2)">看回文本</button></div><div id="ai-result"></div><p class="muted small mt">自评：能复述主旨算 Good；只能说出零散词算 Hard；说不出算 Again。</p>${gradeButtons()}</div>`;
}

function cardLegacy(e) {
  const it = e.item;
  if (!e.revealed) {
    return `<div class="card center"><p class="muted">遗留复习（旧版内容）</p><div class="big en">${esc(itemText(it))}</div><button class="btn" onclick="gtr.reveal()">显示中文</button></div>`;
  }
  return `<div class="card"><div class="big en">${esc(itemText(it))}</div><div class="answer"><b>${esc(itemZh(it) || "—")}</b></div>${gradeButtons()}</div>`;
}

function gradeButtons() {
  return `<div class="grade"><button data-g="0" onclick="gtr.grade(0)">忘记</button><button data-g="1" onclick="gtr.grade(1)">模糊</button><button data-g="2" onclick="gtr.grade(2)">记得</button><button data-g="3" onclick="gtr.grade(3)">熟练</button></div>`;
}

function reveal() {
  const e = sessionEntry();
  if (!e) return;
  e.revealed = true;
  render();
}

function readProdInput() {
  return document.getElementById("prod-input")?.value ?? "";
}

function checkA() {
  const e = sessionEntry();
  if (!e) return;
  e.input = readProdInput();
  e.inputCorrect = norm(e.input) === norm(e.item.term);
  e.checked = true;
  render();
}
function checkB() {
  const e = sessionEntry();
  if (!e) return;
  const it = e.item;
  if (Array.isArray(it.options) && it.options.length === 4) {
    // 选择题：选中项即答案，不做模糊匹配（选项唯一，避免多解）。
    e.inputCorrect = e.input === it.phrase;
  } else {
    e.input = readProdInput();
    e.inputCorrect = norm(e.input) === norm(it.phrase);
  }
  e.checked = true;
  render();
}
function checkC() {
  const e = sessionEntry();
  if (!e) return;
  e.input = readProdInput();
  e.inputCorrect = norm(e.input) === norm(blankAnswer(e.item));
  e.checked = true;
  render();
}

function grade(rawGrade) {
  let g = Number(rawGrade);
  // Out-of-session grading (sentence detail / listening detail).
  if (!session) {
    if (listening) {
      const d = content.listening.find((x) => x.id === listening.id);
      if (!d) return;
      if (listening.score != null && listening.total) {
        const ratio = listening.score / listening.total;
        if (ratio < 0.7) g = Math.min(g, 1);
      }
      const st = stateFor(state, d.id);
      st.prod = schedule(st.prod, g, Date.now(), "production");
      if (g >= 2) addEvidence(state, d.id, { type: "production", score: 2, source: "listening-retell" });
      listening.graded = true;
      touchSession(state, "D", false, g >= 2);
      saveState(state);
      toast(g >= 2 ? "已记录：这段可以进入复述复习。" : "已记录：这段会更快回来。", g >= 2 ? "" : "bad");
      render();
      return;
    }
    if (sentenceDetail) {
      const s = content.sentences.find((x) => x.id === sentenceDetail.id);
      if (!s) return;
      const st = stateFor(state, s.id);
      st.prod = schedule(st.prod, g, Date.now(), "production");
      if (g >= 2) addEvidence(state, s.id, { type: "production", score: 2, source: "sentence-detail" });
      sentenceDetail.graded = true;
      touchSession(state, "S", false, g >= 2);
      saveState(state);
      toast(g >= 2 ? "已记录：这句进入复述复习。" : "已记录：这句会更快回来。", g >= 2 ? "" : "bad");
      render();
      return;
    }
    return;
  }
  const e = sessionEntry();
  if (!e) return;
  const item = e.item;
  // Blind-listening self-report caps the grade for sentence cards.
  if (item.module === "S" && e.gist === 0) g = Math.min(g, 1);
  const st = stateFor(state, item.id);
  const kind = e.track === "prod" ? "production" : "recognition";
  st[e.track] = schedule(st[e.track], g, Date.now(), kind);
  if (g >= 2) {
    if (e.track === "prod") {
      if (!e.checked || e.inputCorrect) addEvidence(state, item.id, { type: "use", score: 2, source: e.isNew ? "first-pass" : "review" });
    } else {
      addEvidence(state, item.id, { type: "recognition", score: 2, source: e.isNew ? "first-pass" : "review" });
    }
  }
  if (g === 0) addError(state, item.module === "A" ? "vocabulary" : item.module === "B" ? "phrase" : item.module === "C" ? "lesson-phrase" : item.module === "S" ? "sentence" : "listening");
  if (g >= 2) session.correct += 1;
  touchSession(state, item.module || "A", !!e.isNew, g >= 2);
  saveState(state);
  session.index += 1;
  render();
}

function sentenceStep(step) {
  const e = sessionEntry();
  if (!e) return;
  e.step = step;
  render();
}
function sentenceGist(level) {
  const e = sessionEntry();
  if (!e) return;
  e.gist = level;
  e.step = 2;
  render();
}

/* ---------- listening ---------- */

function listeningView() {
  if (listening) return listeningDetailView();
  const rows = content.listening.map((d) => {
    const st = state.items[d.id];
    const mastery = st?.mastery || 0;
    return `<div class="item"><div class="grow"><b>${esc(d.title)}</b><br><span class="muted small">L${d.level} · ${esc(d.accent)} · ${d.wpm} wpm · ${esc(d.duration)} · 掌握度 ${mastery}/4</span></div><button class="btn small" onclick="gtr.openListening('${d.id}')">打开</button></div>`;
  }).join("");
  return `<div class="hero"><h1>听力与口语</h1><p class="muted">内容包 1 有 ${content.listening.length} 段。每段：关键词 → 盲听 → 文本 → 跟读 → 复述。</p></div><div class="card"><div class="list">${rows}</div></div><div class="card"><h2>怎么练</h2><p class="muted">先不看文本听 1–2 遍，抓住主旨；再看文本标出没听出来的词；最后用自己的话复述。输出任务可以用 AI 反馈。</p></div>`;
}

function openListening(id) {
  const d = content.listening.find((x) => x.id === id);
  const qs = d ? [d.gist_question, ...d.detail_questions, d.inference_question].filter(Boolean) : [];
  const orders = qs.map((q) => shuffle(q.options.map((_, i) => i)));
  listening = { id, step: 0, answers: {}, submitted: false, orders };
  go(`listening/${id}`);
}

function listeningDetailView() {
  const d = content.listening.find((x) => x.id === listening.id);
  if (!d) { listening = null; return listeningView(); }
  const questions = [d.gist_question, ...d.detail_questions, d.inference_question].filter(Boolean);
  const qHtml = questions.map((q, qi) => {
    const order = listening.orders?.[qi] || q.options.map((_, i) => i);
    return `<div class="card flat"><p><b>${qi + 1}.</b> ${esc(q.q)}</p><div class="options">${order.map((oi) => {
      const chosen = listening.answers[qi] === oi;
      const cls = listening.submitted ? (oi === q.answer ? "option correct" : chosen ? "option wrong" : "option") : chosen ? "option correct" : "option";
      return `<button class="${cls}" onclick="gtr.answerListening(${qi},${oi})" ${listening.submitted ? "disabled" : ""}>${esc(q.options[oi])}</button>`;
    }).join("")}</div></div>`;
  }).join("");
  const score = questions.reduce((n, q, qi) => n + (listening.answers[qi] === q.answer ? 1 : 0), 0);
  return `<div class="row between mb"><button class="btn small ghost" onclick="gtr.closeListening()">← 返回</button><span class="badge">${esc(d.accent)} · ${d.wpm} wpm</span></div><div class="card"><h1>${esc(d.title)}</h1><p class="muted">L${d.level} · ${esc(d.duration)} · 关键词：${d.keywords.map((k) => `<span class="pill">${esc(k)}</span>`).join("")}</p><div class="row"><button class="btn" onclick="gtr.say(${JSON.stringify(d.transcript)})">▶ 盲听</button><button class="btn ghost" onclick="gtr.toggleTranscript()">${listening.showTranscript ? "隐藏文本" : "显示文本"}</button></div>${listening.showTranscript ? `<div class="answer mt"><p class="small">${esc(d.transcript)}</p></div>` : `<p class="muted small mt">先不要看文本。听 1–2 遍，抓住主旨。</p>`}</div><div class="card"><h2>理解题</h2>${qHtml}<div class="row mt"><button class="btn" onclick="gtr.submitListening()" ${listening.submitted ? "disabled" : ""}>提交</button>${listening.submitted ? `<span class="badge ${score >= Math.ceil(questions.length * 0.7) ? "ok" : "bad"}">${score}/${questions.length}</span>` : ""}</div></div><div class="card"><h2>跟读与复述</h2><p class="muted small">跟读片段：</p><div class="row">${d.shadow_chunks.map((c) => `<button class="btn small ghost" onclick="gtr.say(${JSON.stringify(c)})">${esc(c)}</button>`).join("")}</div><p class="mt"><b>复述：</b>${esc(d.retell_prompt)}</p><div class="field"><textarea id="ai-input" placeholder="用英语复述这段讲解..."></textarea></div><div class="row"><button class="btn ghost" onclick="gtr.speechRetell()">🎤 说一遍</button><button class="btn ghost" onclick="gtr.aiReview('listening')">AI 反馈</button><button class="btn ghost" onclick="gtr.say(${JSON.stringify(d.output_task)})">听输出任务</button></div><div id="ai-result"></div><p class="muted small mt">${esc(d.output_task)}</p>${listening.graded ? `<div class="success">已记录本次自评。到期后会再出现。</div>` : listening.submitted ? gradeButtons() : `<p class="muted small">先提交理解题，再自评。</p>`}</div>`;
}

function answerListening(qi, oi) {
  if (!listening || listening.submitted) return;
  listening.answers[qi] = oi;
  render();
}
function submitListening() {
  if (!listening) return;
  listening.submitted = true;
  const d = content.listening.find((x) => x.id === listening.id);
  if (d) {
    const qs = [d.gist_question, ...d.detail_questions, d.inference_question].filter(Boolean);
    const score = qs.reduce((n, q, qi) => n + (listening.answers[qi] === q.answer ? 1 : 0), 0);
    const st = stateFor(state, d.id);
    st.prod = schedule(st.prod, score >= Math.ceil(qs.length * 0.7) ? 2 : 1, Date.now(), "production");
    addEvidence(state, d.id, { type: "comprehension", score: score >= Math.ceil(qs.length * 0.7) ? 2 : 1, source: "listening" });
    if (score >= Math.ceil(qs.length * 0.7)) addEvidence(state, d.id, { type: "use", score: 2, source: "listening" });
    listening.score = score;
    listening.total = qs.length;
    touchSession(state, "D", false, score >= Math.ceil(qs.length * 0.7));
    saveState(state);
  }
  render();
}
function toggleTranscript() {
  if (!listening) return;
  listening.showTranscript = !listening.showTranscript;
  render();
}
function closeListening() {
  listening = null;
  go("listening");
}

/* ---------- sentences ---------- */

function sentencesView() {
  if (sentenceDetail) return sentenceDetailView();
  const groups = [1, 2, 3, 4].map((stage) => {
    const items = content.sentences.filter((s) => s.stage === stage);
    return `<div class="card"><h2>阶段 ${stage} · ${items.length} 句</h2><div class="list">${items.map((s) => `<div class="item"><div class="grow">${esc(s.text)}<br><span class="muted small">${esc(s.zh)}</span></div><button class="btn small" onclick="gtr.openSentence('${s.id}')">打开</button></div>`).join("")}</div></div>`;
  }).join("");
  return `<div class="hero"><h1>长难句实验室</h1><p class="muted">24 句，4 个阶段。每句有语法点、发音提示、关联词和简化版。</p><button class="btn" onclick="gtr.startSession('S')">开始今天的句子</button></div>${groups}`;
}

function openSentence(id) {
  sentenceDetail = { id, show: false, step: 0 };
  go(`sentences/${id}`);
}
function closeSentence() {
  sentenceDetail = null;
  go("sentences");
}
function sentenceDetailView() {
  const s = content.sentences.find((x) => x.id === sentenceDetail.id);
  if (!s) { sentenceDetail = null; return sentencesView(); }
  return `<div class="row between mb"><button class="btn small ghost" onclick="gtr.closeSentence()">← 返回</button><span class="badge">阶段 ${s.stage}</span></div><div class="card"><h1 style="font-size:24px">${sentenceDetail.show ? esc(s.text) : "先听，不看文本"}</h1>${sentenceDetail.show ? `<p class="muted">${esc(s.zh)}</p><div class="answer"><p class="small"><b>语法：</b>${esc(s.grammar)}</p><p class="small"><b>发音：</b>${esc(s.pronunciation)}</p></div><details><summary>简化版</summary><p>${esc(s.simplified)}</p></details>` : `<p class="muted small">听 1–2 遍，抓住主旨；再显示文本。</p>`}<div class="row mt"><button class="btn" onclick="gtr.say(${JSON.stringify(s.text)})">▶ 播放</button><button class="btn ghost" onclick="gtr.toggleSentence()">${sentenceDetail.show ? "隐藏文本" : "显示文本"}</button></div></div><div class="card"><h2>复述</h2><div class="field"><textarea id="ai-input" placeholder="用英语复述这句话..."></textarea></div><div class="row"><button class="btn ghost" onclick="gtr.speechRetell()">🎤 说一遍</button><button class="btn ghost" onclick="gtr.aiReview('sentence')">AI 反馈</button></div><div id="ai-result"></div><p class="muted small mt">自评：能复述主旨算 Good；只能说出零散词算 Hard；说不出算 Again。</p>${sentenceDetail.graded ? `<div class="success">已记录本次自评。到期后会再出现。</div>` : gradeButtons()}</div>`;
}
function toggleSentence() {
  if (!sentenceDetail) return;
  sentenceDetail.show = !sentenceDetail.show;
  render();
}

/* ---------- report ---------- */

function reportView() {
  const mc = masteryCounts(state, content.all);
  const mastered = (mc[3] || 0) + (mc[4] || 0);
  const weak = weakItems(state, content.all, 10);
  const errors = topErrors(state, 6);
  const sessions = Object.entries(state.sessions).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
  const moduleRows = ["A", "B", "C", "S", "D"].map((m) => {
    const items = moduleItems(content, m);
    const c = masteryCounts(state, items);
    const done = items.filter((i) => state.items[i.id]).length;
    return `<div class="card"><div class="row between"><b>${m} · ${esc(itemModuleLabel(m))}</b><span class="badge">${done}/${items.length}</span></div><div class="mastery">${[1, 2, 3, 4].map((lv) => `<i class="${(c[lv] || 0) > 0 ? "on" : ""}"></i>`).join("")}</div><p class="muted small">识别 ${c[1] || 0} · 理解 ${c[2] || 0} · 运用 ${c[3] || 0} · 产出 ${c[4] || 0}</p></div>`;
  }).join("");
  return `<div class="hero"><h1>掌握度报告</h1><p class="muted">只有运用层（3）和产出层（4）算“掌握”。旧版“认识 9 次”只算识别层。</p><div class="stats"><div class="stat"><b>${mastered}</b><span>掌握（3+）</span></div><div class="stat"><b>${mc[4] || 0}</b><span>熟练（4）</span></div><div class="stat"><b>${state.placement.level}</b><span>校准等级</span></div><div class="stat"><b>${Object.keys(state.items).length}</b><span>接触条目</span></div></div></div><div class="grid two">${moduleRows}</div><div class="card"><h2>最需要加强</h2>${weak.length ? `<div class="list">${weak.map((w) => `<div class="item"><div class="grow"><b>${esc(itemText(w.item))}</b><br><span class="muted small">L${w.mastery} · 遗忘 ${w.lapses} 次</span></div><span class="badge">${esc(itemZh(w.item))}</span></div>`).join("")}</div>` : `<p class="muted">还没有足够数据。先完成几轮练习。</p>`}</div><div class="card"><h2>错误模式</h2>${errors.length ? errors.map((e) => `<span class="pill bad">${esc(e.tag)} × ${e.count}</span>`).join("") : `<p class="muted">还没有记录。答错时会自动打标签。</p>`}</div><div class="card"><h2>最近 7 天</h2><div class="list">${sessions.length ? sessions.map(([d, s]) => `<div class="item"><div class="grow"><b>${esc(d)}</b><br><span class="muted small">新 ${s.new} · 复习 ${s.review} · 正确 ${s.correct}</span></div></div>`).join("") : `<p class="muted">还没有记录。</p>`}</div></div>${legacyItems().length ? `<div class="card"><h2>旧版遗留内容</h2><p class="muted">${legacyItems().length} 条旧内容不在内容包 1 里，已保留在独立复习队列，不占主复习。到期 ${legacyDueItems().length} 条。</p><button class="btn ghost" onclick="gtr.startLegacyReview()">复习遗留内容</button></div>` : ""}`;
}

/* ---------- plan ---------- */

function planView() {
  const week = weekNo();
  const cards = content.plan.weeks.map((w) => `<div class="week ${w.week === week ? "current" : ""}"><b>第 ${w.week} 周 · ${esc(w.phase)}</b><small>${esc(w.title)}</small><br><small>${w.pack === "pack1" ? "内容包 1" : "内容包待导入"}</small></div>`).join("");
  const cur = content.plan.weeks.find((w) => w.week === week) || content.plan.weeks[0];
  return `<div class="hero"><h1>12 周标准路径</h1><p class="muted">每天 60 分钟，每周 6 天。当前第 ${week} 周：${esc(cur.title)}。</p><div class="progress"><i style="width:${pct(week - 1, 12)}%"></i></div><p class="muted small">内容包 1 覆盖第 1–3 周的样张；第 4 周起需要内容包 2。计划不会因为内容包没到就催你赶进度。</p></div><div class="card"><div class="week-grid">${cards}</div></div><div class="card"><h2>本周重点</h2><ul>${cur.focus.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><p class="muted small">新内容目标：A ${cur.new.a} · B ${cur.new.b} · C ${cur.new.c} · S ${cur.new.s} · D ${cur.new.d}。实际每日配额在设置里调整。</p>${cur.test ? `<div class="warn mt">${esc(cur.test)}</div>` : ""}</div><div class="card"><h2>阶段测试</h2><p class="muted">第 4 周：听力 + 句式填空；第 6 周：5 分钟对话 + 错误分析；第 8 周：5 分钟对话 + 复述；第 12 周：20–30 分钟模拟课堂。</p><p class="muted small">测试功能在内容包 2 上线；现在先用“报告”页看掌握度。</p></div>`;
}

/* ---------- settings ---------- */

function settingsView() {
  const cfg = aiConfig(state);
  const voices = getVoices();
  const quota = state.settings.quotas;
  return `<div class="hero"><h1>设置</h1><p class="muted">所有数据默认只保存在这个浏览器。API Key 不写进代码，也不进导出文件。</p></div>
  <div class="card"><h2>每日配额</h2><div class="grid four"><div class="field"><label>A 新词</label><input class="input" type="number" min="1" max="30" id="q-a" value="${quota.a}"></div><div class="field"><label>B 动短</label><input class="input" type="number" min="1" max="20" id="q-b" value="${quota.b}"></div><div class="field"><label>C 句式</label><input class="input" type="number" min="1" max="20" id="q-c" value="${quota.c}"></div><div class="field"><label>S 长句</label><input class="input" type="number" min="1" max="10" id="q-s" value="${quota.s}"></div></div><p class="muted small">内容包 1 是样张，建议先用 A3/B2/C2/S2。等 12 周全量内容到位后，再改成 A10/B5/C5/S3。</p><button class="btn ghost" onclick="gtr.saveQuotas()">保存配额</button></div>
  <div class="card"><h2>语速与声音</h2><div class="field"><label>语速：<span id="rate-label">${Number(state.settings.rate).toFixed(1)}×</span></label><input type="range" min="0.5" max="1.5" step="0.1" value="${state.settings.rate}" oninput="gtr.setRate(this.value)"></div><div class="field"><label>英文声音</label><select id="voice-select" onchange="gtr.setVoice(this.value)"><option value="">默认（系统选择）</option>${voices.filter((v) => v.lang?.startsWith("en")).map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === state.settings.voice ? "selected" : ""}>${esc(v.name)} · ${esc(v.lang)}</option>`).join("")}</select></div></div>
  <div class="card"><h2>AI 反馈（可选）</h2><div class="warn">不要把 API Key 写进代码或发到公开仓库。Key 只保存在本机浏览器；勾选“记住”会存 localStorage，不勾选只存 sessionStorage。</div><div class="field"><label>Base URL（OpenAI 兼容）</label><input class="input" id="ai-base" value="${esc(cfg.baseUrl)}" placeholder="https://api.deepseek.com/v1"></div><div class="field"><label>模型</label><input class="input" id="ai-model" value="${esc(cfg.model)}" placeholder="deepseek-chat"></div><div class="field"><label>API Key</label><input class="input" id="ai-key" type="password" placeholder="${cfg.key ? "已保存（留空则不修改）" : "sk-..."}" autocomplete="off"></div><label class="row small"><input type="checkbox" id="ai-remember" ${cfg.remember ? "checked" : ""}> 在这台设备记住（localStorage）</label><div class="row mt"><button class="btn" onclick="gtr.saveAI()">保存</button><button class="btn ghost" onclick="gtr.testAI()">测试连接</button><button class="btn ghost" onclick="gtr.clearAI()">清除 Key</button></div><div id="ai-test-result" class="mt"></div><p class="muted small mt">浏览器直连可能被服务商的 CORS 策略拒绝。如果失败，请换支持浏览器调用的服务，或以后用云函数代理。Key 不会发到除 Base URL 以外的服务器。</p></div>
  <div class="card"><h2>数据</h2><div class="row"><button class="btn ghost" onclick="gtr.exportData()">导出 JSON</button><button class="btn ghost" onclick="gtr.importData()">导入 JSON</button><button class="btn ghost" onclick="gtr.migrateNow()">从经典版迁移</button></div><p class="muted small mt">导出文件不包含 API Key。导入会覆盖当前 v2 状态。</p></div>
  <div class="card"><h2>重置</h2><p class="muted small">只删除 v2 状态，不动经典版 gtrEnglishV1。重置后需要重新校准。</p><button class="btn ghost" onclick="gtr.resetV2()">重置 v2</button></div>`;
}

function saveQuotas() {
  const q = (id) => Math.max(1, Math.min(30, Number(document.getElementById(id).value) || 1));
  state.settings.quotas = { a: q("q-a"), b: q("q-b"), c: q("q-c"), s: q("q-s"), d: 1 };
  state.settings.pace = "custom";
  saveState(state);
  toast("配额已保存。");
  render();
}
function setRate(v) {
  state.settings.rate = Math.max(0.5, Math.min(1.5, Number(v) || 0.9));
  document.getElementById("rate-label").textContent = state.settings.rate.toFixed(1) + "×";
  saveState(state);
}
function setVoice(v) {
  state.settings.voice = v;
  saveState(state);
}
function saveAI() {
  const baseUrl = document.getElementById("ai-base").value.trim();
  const model = document.getElementById("ai-model").value.trim();
  const key = document.getElementById("ai-key").value;
  const remember = document.getElementById("ai-remember").checked;
  state.settings.ai.baseUrl = baseUrl;
  state.settings.ai.model = model;
  const prevRemember = state.settings.ai.remember;
  state.settings.ai.remember = remember;
  if (key.trim()) setApiKey(key, remember);
  else if (prevRemember !== remember) {
    const existing = getApiKey();
    if (existing) setApiKey(existing, remember);
  }
  saveState(state);
  toast("AI 设置已保存。");
  render();
}
async function testAI() {
  const box = document.getElementById("ai-test-result");
  box.innerHTML = `<span class="muted">测试中…</span>`;
  try {
    const out = await testConnection(state);
    box.innerHTML = `<div class="success">连接成功：${esc(String(out).slice(0, 80))}</div>`;
  } catch (e) {
    box.innerHTML = `<div class="error">${esc(aiErrorText(e))}</div>`;
  }
}
function clearAI() {
  clearApiKey();
  toast("已清除本机保存的 API Key。");
  render();
}
function exportData() {
  const text = exportState(state);
  showModal(`<h2>导出 v2 数据</h2><p class="muted small">不包含 API Key。复制保存，或下载文件。</p><textarea id="export-text" style="min-height:220px">${esc(text)}</textarea><div class="row mt"><button class="btn" onclick="gtr.downloadExport()">下载 JSON</button><button class="btn ghost" onclick="gtr.copyExport()">复制</button></div>`);
}
function downloadExport() {
  const text = document.getElementById("export-text").value;
  const blob = new Blob([text], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `guitar-english-v2-${dateKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function copyExport() {
  const text = document.getElementById("export-text").value;
  try {
    await navigator.clipboard.writeText(text);
    toast("已复制。");
  } catch {
    toast("复制失败，请手动选择。", "bad");
  }
}
function importData() {
  showModal(`<h2>导入 v2 数据</h2><p class="muted small">会覆盖当前 v2 状态，不影响经典版。</p><textarea id="import-text" placeholder="粘贴导出的 JSON"></textarea><div class="row mt"><button class="btn" onclick="gtr.doImport()">导入</button></div>`);
}
function doImport() {
  try {
    const text = document.getElementById("import-text").value;
    state = importState(text);
    state.legacyItems = state.legacyItems || {};
    saveState(state, true);
    closeModal();
    toast("导入成功。");
    go("today");
    render();
  } catch (e) {
    toast(`导入失败：${e.message}`, "bad");
  }
}
function resetV2() {
  if (!confirm("只重置 v2，不动经典版。确定？")) return;
  localStorage.removeItem(V2_KEY);
  state = loadState();
  state.legacyItems = {};
  go("placement");
  render();
}

/* ---------- AI ---------- */

async function speechRetell() {
  const input = document.getElementById("ai-input");
  if (!input) return;
  toast("正在听…请开始说，停顿后会自动结束。");
  try {
    const text = await listen({ lang: "en-US", timeout: 20000 });
    if (text) {
      input.value = text;
      toast("识别完成。可以点 AI 反馈，或自己改一改。");
    } else {
      toast("没有识别到内容，再试一次或直接打字。", "bad");
    }
  } catch (e) {
    toast(String(e.message || e), "bad");
  }
}

async function aiReview(kind) {
  const input = document.getElementById("ai-input");
  const answer = input?.value?.trim();
  if (!answer) return toast("先写/说一点内容，再让 AI 反馈。", "bad");
  const box = document.getElementById("ai-result");
  if (!box) return;
  box.innerHTML = `<div class="muted">AI 分析中…</div>`;
  let task = "Respond to the task.";
  let target = "";
  if (kind === "sentence") {
    const e = sessionEntry();
    const s = e?.item || content.sentences.find((x) => x.id === sentenceDetail?.id);
    task = "Retell this guitar-teaching sentence in your own words. Keep the main meaning.";
    target = s ? `${s.text}\n${s.zh}` : "";
  } else if (kind === "listening") {
    const d = content.listening.find((x) => x.id === listening?.id);
    task = "Retell the main points of this guitar lesson passage.";
    target = d ? `${d.title}\n${d.keywords.join(", ")}\n${d.retell_prompt}` : "";
  }
  try {
    const r = await reviewAnswer(state, { task, answer, target, level: state.placement.level || "B1" });
    const strengths = (r.strengths || []).map((x) => `<li>${esc(x)}</li>`).join("");
    const fixes = (r.fixes || []).map((x) => `<li><s>${esc(x.original || "")}</s> → <b>${esc(x.better || "")}</b>${x.why ? `<br><span class="muted small">${esc(x.why)}</span>` : ""}</li>`).join("");
    box.innerHTML = `<div class="answer"><p><b>评分：</b>${esc(r.score)}/3</p>${strengths ? `<p class="small"><b>做得好的：</b></p><ul class="small">${strengths}</ul>` : ""}${fixes ? `<p class="small"><b>可以改的：</b></p><ul class="small">${fixes}</ul>` : ""}${r.corrected ? `<p class="small"><b>改写：</b>${esc(r.corrected)}</p>` : ""}${r.next ? `<p class="small"><b>下一步：</b>${esc(r.next)}</p>` : ""}</div>`;
  } catch (e) {
    box.innerHTML = `<div class="error">${esc(aiErrorText(e))}</div>`;
  }
}

/* ---------- render ---------- */

function render() {
  if (!content || !state) return;
  if (!state.placement.done && route !== "placement") route = "placement";
  renderTabs();
  let html = "";
  if (route === "placement") html = "";
  else if (route === "today") html = todayView();
  else if (route === "study") html = studyView();
  else if (route === "session") html = renderSession();
  else if (route.startsWith("listening")) html = listeningView();
  else if (route.startsWith("sentences")) html = sentencesView();
  else if (route === "report") html = reportView();
  else if (route === "plan") html = planView();
  else if (route === "settings") html = settingsView();
  else html = todayView();

  if (route === "placement") {
    renderPlacement();
  } else {
    app.innerHTML = html;
  }
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

function say(text) {
  speak(text, { rate: state.settings.rate, voiceURI: state.settings.voice });
}

window.gtr = {
  go, startPlacement, skipPlacement, pickPlacement, playPlacement, migrateNow, closeModal,
  startReview, startLegacyReview, startSession, finishSession, reveal, checkA, checkB, checkC, pickB, grade, say,
  sentenceStep, sentenceGist, openListening, closeListening, answerListening, submitListening,
  toggleTranscript, openSentence, closeSentence, toggleSentence, saveQuotas, setRate, setVoice,
  saveAI, testAI, clearAI, exportData, downloadExport, copyExport, importData, doImport, resetV2,
  aiReview, speechRetell,
};

init();
