const BASE_DAYS = [0, 1, 3, 7, 14, 30, 60, 120];
const DAY_MS = 86400000;
const MIN_MS = 60000;

export function newTrack(now = Date.now()) {
  return { stage: 0, ease: 2.3, interval: 0, due: now, lapses: 0, lastGrade: null };
}

export function isDue(track, now = Date.now()) {
  return !!track && track.due <= now;
}

export function schedule(track, grade, now = Date.now(), kind = "recognition") {
  const t = track ? { ...track } : newTrack(now);
  const g = Math.max(0, Math.min(3, Number(grade)));
  t.lastGrade = g;

  if (g === 0) {
    t.stage = Math.max(0, t.stage - 1);
    t.ease = Math.max(1.3, t.ease - 0.2);
    t.interval = 10 / 1440;
    t.due = now + 10 * MIN_MS;
    t.lapses += 1;
    return t;
  }

  if (g === 1) {
    t.ease = Math.max(1.3, t.ease - 0.15);
    if (t.stage === 0) {
      t.interval = 10 / 1440;
      t.due = now + 10 * MIN_MS;
      return t;
    }
    t.interval = Math.max(1, Math.max(t.interval, 1) * 1.2);
  } else {
    t.stage = Math.min(7, t.stage + 1);
    const base = BASE_DAYS[t.stage] || 1;
    const factor = g === 3 ? 1.3 : 1;
    t.interval = Math.max(1, (base * t.ease) / 2.3) * factor;
    if (g === 3) t.ease = Math.min(2.8, t.ease + 0.15);
  }

  if (kind === "production") t.interval *= 0.8;
  t.interval = Math.min(120, Math.max(1, t.interval));
  t.due = now + t.interval * DAY_MS;
  return t;
}

export function stateFor(state, itemId) {
  if (!state.items[itemId]) {
    state.items[itemId] = {
      rec: newTrack(),
      prod: newTrack(),
      mastery: 0,
      evidence: [],
      legacy: null,
      firstSeen: Date.now(),
      lastSeen: Date.now(),
    };
  }
  return state.items[itemId];
}

export function dueTracks(state, itemId, now = Date.now()) {
  const it = state.items[itemId];
  if (!it) return [];
  const out = [];
  if (isDue(it.rec, now)) out.push("rec");
  if (isDue(it.prod, now)) out.push("prod");
  return out;
}

export function nextDue(state, now = Date.now()) {
  let min = Infinity;
  for (const id in state.items) {
    const it = state.items[id];
    for (const k of ["rec", "prod"]) {
      if (it[k] && it[k].due > now && it[k].due < min) min = it[k].due;
    }
  }
  return min === Infinity ? null : min;
}

export function gradeLabel(g) {
  return ["忘记", "模糊", "记得", "熟练"][g] || "—";
}
