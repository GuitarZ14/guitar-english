const FILES = {
  core: "./data/core.json",
  phrasal: "./data/phrasal.json",
  phrases: "./data/phrases.json",
  sentences: "./data/sentences.json",
  listening: "./data/listening.json",
  placement: "./data/placement.json",
  plan: "./data/plan.json",
  legacy: "./data/legacy-v1.json",
};

export function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function getJson(path) {
  const res = await fetch(`${path}?v=20261201`);
  if (!res.ok) throw new Error(`加载 ${path} 失败（${res.status}）`);
  return res.json();
}

export async function loadContent() {
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, p]) => [k, await getJson(p)]));
  const raw = Object.fromEntries(entries);
  const content = {
    raw,
    core: raw.core.items,
    phrasal: raw.phrasal.items,
    phrases: raw.phrases.items,
    sentences: raw.sentences.items,
    listening: raw.listening.items,
    placement: raw.placement,
    plan: raw.plan,
    legacy: raw.legacy,
    all: [],
    byId: new Map(),
    termIndex: new Map(),
  };
  content.all = [...content.core, ...content.phrasal, ...content.phrases, ...content.sentences, ...content.listening];
  for (const item of content.all) {
    if (content.byId.has(item.id)) throw new Error(`重复 ID：${item.id}`);
    content.byId.set(item.id, item);
    const key = norm(item.term || item.phrase || item.text || item.title || "");
    if (key && !content.termIndex.has(key)) content.termIndex.set(key, item);
  }
  content.pack = {
    id: raw.core.pack || "pack1",
    counts: {
      A: content.core.length,
      B: content.phrasal.length,
      C: content.phrases.length,
      S: content.sentences.length,
      D: content.listening.length,
    },
  };
  return content;
}

export function moduleItems(content, module) {
  if (module === "A") return content.core;
  if (module === "B") return content.phrasal;
  if (module === "C") return content.phrases;
  if (module === "S") return content.sentences;
  if (module === "D") return content.listening;
  return [];
}

export function itemText(item) {
  return item.term || item.phrase || item.text || item.title || item.id;
}

export function itemZh(item) {
  return item.zh || item.title || "";
}

export function itemModuleLabel(module) {
  return { A: "核心词汇", B: "动短搭配", C: "教学句式", S: "长难句", D: "听力口语", L: "遗留复习" }[module] || module;
}

export function findLegacyWord(content, key) {
  const k = String(key || "").toLowerCase();
  const exact = content.legacy.words.find((w) => w.w.toLowerCase() === k);
  if (exact) return exact;
  const nk = norm(key);
  return content.legacy.words.find((w) => norm(w.w) === nk) || null;
}

export function findLegacySentence(content, index) {
  return content.legacy.sentences.find((s) => s.index === Number(index)) || null;
}

export function matchContentForTerm(content, term, zh) {
  const key = norm(term);
  const direct = content.termIndex.get(key);
  if (direct) {
    if (!zh || norm(itemZh(direct)) === norm(zh)) return direct;
    return direct;
  }
  // Try the A/B/C term index with punctuation differences.
  for (const item of content.all) {
    const t = norm(item.term || item.phrase || "");
    if (t && t === key) return item;
  }
  return null;
}
