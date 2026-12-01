import { defaultState, startOfDay, dateKey } from "./store.js";
import { norm } from "./content.js";
import { findLegacyWord, findLegacySentence, matchContentForTerm } from "./content.js";

const DAY_MS = 86400000;

function parseOldDay(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9, 0, 0, 0).getTime();
}

function trackFromOldWord(s, t, now) {
  const n = Math.max(0, Math.min(9, Number(s) || 0));
  const stage = Math.min(7, n);
  const interval = n >= 9 ? 60 : n >= 7 ? 30 : n >= 5 ? 7 : n >= 3 ? 3 : n >= 1 ? 1 : 0;
  let due = Number(t);
  if (!Number.isFinite(due) || due <= 0) due = now + (n >= 9 ? 60 : 1) * DAY_MS;
  return {
    stage,
    ease: 2.3,
    interval,
    due,
    lapses: 0,
    lastGrade: null,
  };
}

function trackFromOldSentence(b, dueStr, now) {
  const n = Math.max(0, Math.min(5, Number(b) || 0));
  const due = parseOldDay(dueStr) ?? now;
  return {
    stage: Math.min(7, n),
    ease: 2.3,
    interval: [0, 1, 3, 7, 14, 30][n] || 0,
    due,
    lapses: 0,
    lastGrade: null,
  };
}

function legacyItem(state, id, module, text, zh) {
  state.legacyItems[id] = { id, module, type: "legacy", term: text, zh, legacy: true };
  return state.legacyItems[id];
}

export function migrateV1(v1, content) {
  const now = Date.now();
  const state = defaultState();
  state.legacyItems = {};
  state.migration = { done: false, report: null, migratedAt: now };
  state.settings.legacyGoal = Number(v1.goal) || 50;
  const start = parseOldDay(v1.start);
  if (start) state.plan.start = startOfDay(start);
  if (Number(v1.rate) >= 0.5 && Number(v1.rate) <= 1.5) state.settings.rate = Number(v1.rate);

  const report = {
    words: { total: 0, matched: 0, legacy: 0, ambiguous: 0 },
    sentences: { total: 0, matched: 0, legacy: 0 },
    sessions: 0,
    legacyGoal: state.settings.legacyGoal,
    examples: { words: [], sentences: [] },
  };

  // Old word states.
  const W = v1.W && typeof v1.W === "object" ? v1.W : {};
  for (const key of Object.keys(W)) {
    const old = W[key] || {};
    report.words.total += 1;
    const legacy = findLegacyWord(content, key);
    const text = legacy?.w || key;
    const zh = legacy?.z || "";
    const item = matchContentForTerm(content, text, zh);
    const id = item?.id || `legacy-w-${norm(text).replace(/\s+/g, "-") || "item"}`;
    if (!item) {
      legacyItem(state, id, "L", text, zh);
      report.words.legacy += 1;
      if (report.examples.words.length < 12) report.examples.words.push({ text, zh, reason: "not_in_pack1" });
    } else {
      report.words.matched += 1;
    }
    state.items[id] = state.items[id] || {
      rec: trackFromOldWord(old.s, old.t, now),
      prod: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
      mastery: 1,
      evidence: [{ type: "recognition", score: 1, source: "legacy-v1", date: now }],
      legacy: { s: old.s ?? 0, t: old.t ?? null },
      firstSeen: now,
      lastSeen: now,
    };
    if (item && norm(text) === "pull off" && zh && !/勾弦/.test(zh)) {
      report.words.ambiguous += 1;
    }
  }

  // Old custom words (may not be in W yet).
  const custom = Array.isArray(v1.custom) ? v1.custom : [];
  for (const c of custom) {
    const text = c?.w || "";
    const zh = c?.z || "";
    if (!text) continue;
    const item = matchContentForTerm(content, text, zh);
    if (!item) {
      const id = `legacy-w-custom-${norm(text).replace(/\s+/g, "-") || "item"}`;
      if (!state.legacyItems[id]) {
        legacyItem(state, id, "L", text, zh);
        state.items[id] = state.items[id] || {
          rec: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
          prod: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
          mastery: 0,
          evidence: [],
          legacy: { custom: true },
          firstSeen: now,
          lastSeen: now,
        };
        report.words.legacy += 1;
      }
    }
  }

  // Old sentence states (keyed by array index).
  const box = v1.box && typeof v1.box === "object" ? v1.box : {};
  for (const key of Object.keys(box)) {
    const old = box[key] || {};
    const legacy = findLegacySentence(content, key);
    if (!legacy) continue;
    report.sentences.total += 1;
    const item = content.sentences.find((s) => norm(s.text) === norm(legacy.e));
    const id = item?.id || `legacy-s-${key}`;
    if (!item) {
      legacyItem(state, id, "L", legacy.e, legacy.z);
      report.sentences.legacy += 1;
      if (report.examples.sentences.length < 12) report.examples.sentences.push({ text: legacy.e, reason: "not_in_pack1" });
    } else {
      report.sentences.matched += 1;
    }
    state.items[id] = state.items[id] || {
      rec: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
      prod: trackFromOldSentence(old.b, old.due, now),
      mastery: 2,
      evidence: [{ type: "comprehension", score: 1, source: "legacy-v1", date: now }],
      legacy: { b: old.b ?? 0, due: old.due ?? null },
      firstSeen: now,
      lastSeen: now,
    };
  }

  // Merge daily counters.
  const hist = v1.hist && typeof v1.hist === "object" ? v1.hist : {};
  const wh = v1.wh && typeof v1.wh === "object" ? v1.wh : {};
  const dates = new Set([...Object.keys(hist), ...Object.keys(wh)]);
  for (const d of dates) {
    const h = hist[d] || {};
    const w = wh[d] || {};
    state.sessions[d] = {
      new: Number(w.n) || 0,
      review: Number(w.r) || 0,
      correct: Number(h.ok) || 0,
      minutes: 0,
      byModule: {},
      legacy: true,
    };
    report.sessions += 1;
  }

  state.migration.done = true;
  state.migration.report = report;
  state.placement = { done: false, score: 0, level: "unknown", date: null, answers: [] };
  return state;
}

export function migrationSummary(state) {
  const r = state.migration?.report;
  if (!r) return "没有可迁移的数据。";
  const lines = [
    `句子：${r.sentences.matched} 句已对应到新内容，${r.sentences.legacy} 句进入遗留复习。`,
    `单词：${r.words.matched} 条已对应到新内容，${r.words.legacy} 条进入遗留复习。`,
    `旧每日记录：合并 ${r.sessions} 天。`,
    `旧每日目标：${r.legacyGoal} 词/天；新体系不会直接沿用。`,
  ];
  if (r.words.ambiguous) lines.push(`同形异义：${r.words.ambiguous} 条需要人工确认。`);
  return lines.join("\n");
}

export function hasV1Data(v1) {
  if (!v1) return false;
  return !!(v1.W && Object.keys(v1.W).length) || !!(v1.box && Object.keys(v1.box).length) || !!(v1.hist && Object.keys(v1.hist).length);
}

export function migrationDateLabel() {
  return dateKey();
}
