#!/usr/bin/env node
/**
 * GUITAR ENGLISH v1 content audit.
 * Reads index.html only; does not execute app code.
 * Outputs docs/audit/summary.json and docs/audit/inventory.csv.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { execSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (scripts.length !== 1) throw new Error(`expected 1 inline script, found ${scripts.length}`);
const js = scripts[0];

const ARRAYS = ['BASE', 'MORE', 'MORE2', 'MORE3', 'MORE4', 'MORE5', 'MORE6', 'MORE7', 'MORE8'];
const arrays = {};
for (const name of ARRAYS) {
  const re = new RegExp(`var ${name}=\\("([\\s\\S]*?)"\\)\\.split\\(";"\\)`);
  const m = js.match(re);
  if (!m) throw new Error(`array not found: ${name}`);
  arrays[name] = m[1].split(';').filter(Boolean).map((raw, index) => {
    const [w, ...rest] = raw.split('|');
    return { source: name, index, w: w.trim(), z: rest.join('|').trim() };
  });
}

// The sentence array is a JS literal. Evaluate only that literal in an empty context.
const sStart = js.indexOf('var S=[');
const sEnd = js.indexOf('\n];', sStart) + 3;
if (sStart < 0 || sEnd < 3) throw new Error('S array not found');
const S = vm.runInNewContext(js.slice(sStart, sEnd).replace(/^var S=/, 'S=') + '\nS;', Object.create(null));
if (!Array.isArray(S)) throw new Error('S did not evaluate to an array');

const wordEntries = [];
for (const name of ARRAYS) for (const e of arrays[name]) wordEntries.push(e);

const norm = s => s.toLowerCase().replace(/[-_]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const words = s => s.trim().split(/\s+/).filter(Boolean).length;

const sourceCounts = Object.fromEntries(ARRAYS.map(n => [n, arrays[n].length]));
const totalWords = wordEntries.length;
const typeBuckets = { one: 0, two: 0, three: 0, four: 0, five: 0, six: 0, sevenPlus: 0 };
for (const e of wordEntries) {
  const n = words(e.w);
  if (n === 1) typeBuckets.one++;
  else if (n === 2) typeBuckets.two++;
  else if (n === 3) typeBuckets.three++;
  else if (n === 4) typeBuckets.four++;
  else if (n === 5) typeBuckets.five++;
  else if (n === 6) typeBuckets.six++;
  else typeBuckets.sevenPlus++;
}

const bySourceTypes = {};
for (const name of ARRAYS) {
  const arr = arrays[name];
  bySourceTypes[name] = {
    total: arr.length,
    sentenceLike7Plus: arr.filter(e => words(e.w) >= 7).length,
    terms2OrLess: arr.filter(e => words(e.w) <= 2 && !/[.!?]$/.test(e.w)).length,
  };
}

const normalizeDup = {};
for (const e of wordEntries) (normalizeDup[norm(e.w)] ||= []).push(e);
const normalizedDuplicates = Object.entries(normalizeDup)
  .filter(([, v]) => v.length > 1)
  .map(([key, v]) => ({ key, entries: v.map(e => ({ source: e.source, w: e.w, z: e.z })) }));

const sameChinese = {};
for (const e of wordEntries) (sameChinese[e.z] ||= []).push(e);
const sameChineseGroups = Object.entries(sameChinese)
  .filter(([, v]) => v.length > 1)
  .map(([zh, v]) => ({ zh, entries: v.map(e => ({ source: e.source, w: e.w })) }));

const sentenceStats = (() => {
  const lengths = S.map(s => words(s.e));
  const stage = s => {
    const t = s.e.toLowerCase();
    const n = words(s.e);
    if (/\b(although|even though|though|whereas|unless|as long as|in case)\b/.test(t)) return 3;
    if (/\bif\b/.test(t) && /\b(then|would|could)\b/.test(t)) return 3;
    if (/\b(because|since|so that)\b/.test(t) && n >= 12) return 2;
    if (/\b(which|who|whose|where)\b/.test(t) && n >= 12) return 2;
    return 1;
  };
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0 };
  S.forEach(s => dist[stage(s)]++);
  const pattern = re => S.filter(s => re.test(s.e)).length;
  return {
    total: S.length,
    guitarCore: 46,
    dailyConversation: S.length - 46,
    avgWords: +(lengths.reduce((a, b) => a + b, 0) / lengths.length).toFixed(1),
    minWords: Math.min(...lengths),
    maxWords: Math.max(...lengths),
    lengthBuckets: {
      upTo8: lengths.filter(n => n <= 8).length,
      from9To15: lengths.filter(n => n >= 9 && n <= 15).length,
      from16: lengths.filter(n => n >= 16).length,
    },
    roughStageDistribution: dist,
    grammarCoverage: {
      because: pattern(/\bbecause\b/i),
      since: pattern(/\bsince\b/i),
      if: pattern(/\bif\b/i),
      unless: pattern(/\bunless\b/i),
      althoughEvenThough: pattern(/\b(although|even though|though)\b/i),
      relativeClause: pattern(/\b(which|who|whose|where)\b/i),
      contractions: pattern(/'(s|t|re|ve|ll|d|m)\b/i),
    },
    keywordCounts: [...new Set(S.map(s => s.k.length))].sort((a, b) => a - b),
    optionCounts: [...new Set(S.map(s => s.o.length))].sort((a, b) => a - b),
  };
})();

const srs = {
  wordIntervalsMinutes: [5, 30, 720, 1440, 2880, 5760, 10080, 21600, 43200],
  wordStageCount: 9,
  wordReviewPerItemIfAllGood: 9,
  wordDailyReviewLoadAtSteadyState: { new15: 135, new18: 162, new20: 180, new50: 450 },
  sentenceIntervalsDays: [0, 1, 3, 7, 14, 30],
  sentenceStageMax: 5,
  sentenceMasteredThresholdInPlan: 3,
  sentenceSessionCap: 8,
  wordMasteredThresholdInSummary: 9,
};

const metadataCoverage = {
  ipa: wordEntries.filter(e => e.ipa).length,
  pos: wordEntries.filter(e => e.pos).length,
  example: wordEntries.filter(e => e.example).length,
  collocation: wordEntries.filter(e => e.collocation).length,
  level: wordEntries.filter(e => e.level).length,
};

const crossLinks = {
  wordEntriesAlsoInSentenceBankExact: 0,
  explicitRelatedFieldsInSentenceBank: S.filter(s => s.related && s.related.length).length,
  explicitRelatedFieldsInWordBank: wordEntries.filter(e => e.related && e.related.length).length,
};

// Confirm no exact overlap between word bank and S.
const sSet = new Set(S.map(s => norm(s.e)));
crossLinks.wordEntriesAlsoInSentenceBankExact = wordEntries.filter(e => sSet.has(norm(e.w))).length;

const summary = {
  generatedAt: new Date().toISOString(),
  source: {
    file: 'index.html',
    bytes: fs.statSync(htmlPath).size,
    lines: html.split('\n').length,
    inlineScriptBytes: Buffer.byteLength(js, 'utf8'),
    sha256: crypto.createHash('sha256').update(fs.readFileSync(htmlPath)).digest('hex'),
    gitCommit: (() => { try { return execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { return null; } })(),
  },
  content: {
    sourceCounts,
    totalWordEntries: totalWords,
    uniqueNormalizedTerms: Object.keys(normalizeDup).length,
    typeBuckets,
    bySourceTypes,
    metadataCoverage,
    normalizedDuplicates,
    sameChineseGroupCount: sameChineseGroups.length,
    sameChineseGroups: sameChineseGroups.slice(0, 60),
  },
  sentences: sentenceStats,
  srs,
  crossLinks,
  storage: {
    key: 'gtrEnglishV1',
    shape: ['start', 'hist', 'box', 'rate', 'W', 'wh', 'custom', 'goal'],
    sentenceStateKeyedBy: 'array index',
    wordStateKeyedBy: 'lowercased term',
    schemaVersion: null,
  },
};
if (summary.content.normalizedDuplicates.length === 0) delete summary.content.normalizedDuplicates;

fs.mkdirSync(path.join(root, 'docs/audit'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/audit/summary.json'), JSON.stringify(summary, null, 2) + '\n');

const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const rows = [['type', 'source', 'index', 'english', 'chinese', 'word_count', 'has_ipa', 'has_pos', 'has_example', 'has_collocation', 'has_level']];
for (const name of ARRAYS) {
  for (const e of arrays[name]) {
    rows.push(['word_bank', name, e.index, e.w, e.z, words(e.w), !!e.ipa, !!e.pos, !!e.example, !!e.collocation, !!e.level]);
  }
}
S.forEach((s, i) => rows.push(['sentence_bank', 'S', i, s.e, s.z, words(s.e), false, false, false, false, false]));
fs.writeFileSync(path.join(root, 'docs/audit/inventory.csv'), rows.map(r => r.map(csvEsc).join(',')).join('\n') + '\n');

console.log(JSON.stringify({
  source: summary.source,
  sourceCounts,
  totalWordEntries: totalWords,
  typeBuckets,
  metadataCoverage,
  sentenceStats,
  crossLinks,
  normalizedDuplicates: summary.content.normalizedDuplicates,
  sameChineseGroupCount: sameChineseGroups.length,
}, null, 2));
