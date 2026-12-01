const DAY_MS = 86400000;

export function ensureItem(state, itemId) {
  if (!state.items[itemId]) {
    const now = Date.now();
    state.items[itemId] = {
      rec: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
      prod: { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null },
      mastery: 0,
      evidence: [],
      legacy: null,
      firstSeen: now,
      lastSeen: now,
    };
  }
  return state.items[itemId];
}

export function addEvidence(state, itemId, { type, score = 2, source = "practice", date = Date.now() }) {
  const it = ensureItem(state, itemId);
  it.evidence.push({ type, score, source, date });
  if (it.evidence.length > 80) it.evidence = it.evidence.slice(-80);
  it.lastSeen = date;
  it.mastery = masteryFromEvidence(it.evidence);
  return it;
}

export function masteryFromEvidence(evidence = []) {
  const byType = (t) => evidence.filter((e) => e.type === t && e.score >= 2).sort((a, b) => a.date - b.date);
  const prod = byType("production");
  if (prod.length >= 2) {
    for (let i = 1; i < prod.length; i++) {
      if (prod[i].date - prod[0].date >= 7 * DAY_MS) return 4;
    }
  }
  const use = byType("use");
  if (use.length >= 2) {
    for (let i = 1; i < use.length; i++) {
      if (use[i].date - use[0].date >= 1 * DAY_MS) return 3;
    }
  }
  if (use.length >= 1) return 2;
  if (byType("production").length >= 1) return 2;
  if (byType("comprehension").length >= 1) return 2;
  if (byType("recognition").length >= 1) return 1;
  return 0;
}

export function addError(state, tag) {
  if (!tag) return;
  if (!state.errors[tag]) state.errors[tag] = { count: 0, lastSeen: 0 };
  state.errors[tag].count += 1;
  state.errors[tag].lastSeen = Date.now();
}

export function topErrors(state, limit = 5) {
  return Object.entries(state.errors || {})
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, limit)
    .map(([tag, v]) => ({ tag, ...v }));
}

export function masteryCounts(state, items) {
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const item of items) {
    const m = state.items[item.id]?.mastery || 0;
    counts[m] = (counts[m] || 0) + 1;
  }
  return counts;
}

export function weakItems(state, items, limit = 10) {
  return items
    .map((item) => {
      const it = state.items[item.id];
      if (!it) return null;
      const lapses = (it.rec?.lapses || 0) + (it.prod?.lapses || 0);
      const mastery = it.mastery || 0;
      if (mastery >= 3) return null;
      return { item, mastery, lapses, lastSeen: it.lastSeen || 0 };
    })
    .filter(Boolean)
    .sort((a, b) => b.lapses - a.lapses || a.mastery - b.mastery || b.lastSeen - a.lastSeen)
    .slice(0, limit);
}

export function placementResult(answers, questions) {
  let correct = 0;
  let scored = 0;
  const selfRatings = [];
  questions.forEach((q, i) => {
    if (q.type === "self") {
      selfRatings.push(Number(answers[i] ?? 0));
      return;
    }
    scored += 1;
    if (Number(answers[i]) === q.answer) correct += 1;
  });
  const selfAvg = selfRatings.length ? selfRatings.reduce((a, b) => a + b, 0) / selfRatings.length : 1;
  let level = correct <= 3 ? "A2" : correct <= 7 ? "B1" : "B2";
  if (selfAvg < 1) level = level === "B2" ? "B1" : "A2";
  if (selfAvg > 2) level = level === "A2" ? "B1" : "B2";
  const pct = scored ? Math.round((correct / scored) * 100) : 0;
  return {
    correct,
    scored,
    selfAvg: Number(selfAvg.toFixed(1)),
    level,
    pct,
    summary:
      level === "A2"
        ? "先从基础术语和短指令开始，听力用慢速，输出先练 1–2 句。"
        : level === "B1"
          ? "你可以进入标准路径：术语 + 动短 + 短对话，重点是连续听和开口。"
          : "你的输入基础不错，重点放在产出、追问和真实语速，不要只刷词。",
  };
}

export function quotasForLevel(level) {
  if (level === "A2") return { a: 2, b: 1, c: 1, s: 1, d: 1 };
  if (level === "B2") return { a: 5, b: 3, c: 3, s: 3, d: 1 };
  return { a: 3, b: 2, c: 2, s: 2, d: 1 };
}
