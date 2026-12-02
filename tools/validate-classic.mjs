#!/usr/bin/env node
/**
 * Validate the classic single-file app (index.html) without modifying it.
 *
 * Protects:
 *  - existing word entries (English keys are the localStorage keys)
 *  - the first 514 sentences (sentence progress is stored by S index)
 *
 * Usage: node tools/validate-classic.mjs
 * Exit code 1 on any error.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const FILE = path.join(ROOT, 'index.html');
const PROTECTED_SENTENCES = 514;
const PROTECTED_HASH = '89f784b69e349941b2f419f3a5aa3f5fd63213c8b9c0df1c8f1924a42725df66';

const html = fs.readFileSync(FILE, 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  console.error('index.html: inline <script> not found');
  process.exit(1);
}
const js = scriptMatch[1];

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

// ---- word arrays ----
const arrayRe = /var\s+([A-Z][A-Z0-9]*)\s*=\s*\("([\s\S]*?)"\)\.split\(";"\)\.map\(/g;
const arrays = new Map();
const arrayOrder = [];
let m;
while ((m = arrayRe.exec(js))) {
  const [, name, body] = m;
  if (arrays.has(name)) err(`array ${name}: duplicate declaration`);
  arrays.set(name, body.split(';').filter((x) => x.length > 0));
  arrayOrder.push(name);
}

if (arrays.size === 0) err('no word arrays found');

const seen = new Map();
const allWordCounts = {};
for (const [name, entries] of arrays) {
  allWordCounts[name] = entries.length;
  for (let i = 0; i < entries.length; i++) {
    const raw = entries[i];
    const where = `${name}[${i}]`;
    if (raw.includes(';')) err(`${where}: raw entry contains ";"`);
    const parts = raw.split('|');
    if (parts.length !== 2) {
      err(`${where}: expected exactly one "|", got ${parts.length - 1}`);
      continue;
    }
    const [en, zh] = parts.map((x) => x.trim());
    if (!en) err(`${where}: empty English`);
    if (!zh) err(`${where}: empty Chinese`);
    if (!en || !zh) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) {
      err(`duplicate word (case-insensitive): "${en}" in ${where} and ${seen.get(key)}`);
    } else {
      seen.set(key, where);
    }
  }
}

// ---- sentence array S ----
const sStart = js.indexOf('var S=[');
const sEnd = js.indexOf('\n];', sStart);
if (sStart < 0 || sEnd < 0) {
  err('S array not found');
} else {
  let S;
  try {
    S = vm.runInNewContext(js.slice(sStart, sEnd + 3).replace('var S=', 'S=') + ';S', {});
  } catch (e) {
    err(`S array parse failed: ${e.message}`);
  }
  if (Array.isArray(S)) {
    if (S.length < PROTECTED_SENTENCES) {
      err(`S: expected at least ${PROTECTED_SENTENCES} protected sentences, got ${S.length}`);
    }

    const protectedNow = S.slice(0, PROTECTED_SENTENCES).map((s) => ({
      e: s.e, z: s.z, k: s.k, q: s.q, o: s.o, w: s.w,
    }));
    const hash = crypto.createHash('sha256').update(JSON.stringify(protectedNow)).digest('hex');
    if (hash !== PROTECTED_HASH) {
      err(`S[0..${PROTECTED_SENTENCES - 1}]: protected content changed (hash ${hash}, expected ${PROTECTED_HASH})`);
    }

    const sentenceSeen = new Map();
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const where = `S[${i}]`;
      const isNew = i >= PROTECTED_SENTENCES;
      if (!s || typeof s !== 'object') { err(`${where}: not an object`); continue; }
      for (const f of ['e', 'z', 'q']) {
        if (typeof s[f] !== 'string' || !s[f].trim()) err(`${where}.${f}: missing or empty`);
      }
      if (typeof s.e === 'string') {
        if (isNew && (words(s.e) < 4 || words(s.e) > 22)) {
          err(`${where}.e: new sentence must be 4-22 words, got ${words(s.e)}`);
        }
        if (sentenceSeen.has(s.e.toLowerCase())) {
          err(`${where}.e: duplicate sentence with ${sentenceSeen.get(s.e.toLowerCase())}`);
        } else {
          sentenceSeen.set(s.e.toLowerCase(), where);
        }
      }
      if (typeof s.q === 'string' && isNew && !s.q.trim().endsWith('?')) {
        err(`${where}.q: question should end with "?"`);
      }
      if (!Array.isArray(s.k)) {
        err(`${where}.k: not an array`);
      } else {
        if (s.k.length < (isNew ? 3 : 2) || s.k.length > 5) {
          err(`${where}.k: expected ${isNew ? '3-5' : '2-5'} keywords, got ${s.k.length}`);
        }
        s.k.forEach((x, j) => { if (typeof x !== 'string' || !x.trim()) err(`${where}.k[${j}]: empty`); });
        if (new Set(s.k.map((x) => String(x).trim())).size !== s.k.length) warn(`${where}.k: duplicate keywords`);
        if (isNew) { const miss = s.k.filter((x) => !String(s.z || '').includes(String(x).trim())); if (miss.length) err(`${where}.k: keywords not found in z: ${miss.join(', ')}`); }
      }
      if (!Array.isArray(s.o)) {
        err(`${where}.o: not an array`);
      } else {
        if (s.o.length !== 3) err(`${where}.o: expected exactly 3 options, got ${s.o.length}`);
        s.o.forEach((x, j) => { if (typeof x !== 'string' || !x.trim()) err(`${where}.o[${j}]: empty`); });
        if (new Set(s.o.map((x) => String(x).trim())).size !== s.o.length) warn(`${where}.o: duplicate options`);
      }
      if (!Array.isArray(s.w)) {
        err(`${where}.w: not an array`);
      } else {
        if (s.w.length < 3 || s.w.length > 7) err(`${where}.w: expected 3-7 keywords, got ${s.w.length}`);
        s.w.forEach((x, j) => {
          if (typeof x !== 'string' || !x.trim()) err(`${where}.w[${j}]: empty`);
          else if (x !== x.toLowerCase()) err(`${where}.w[${j}]: must be lowercase`);
        });
      }
      if (isNew) {
        if (s.t !== 'g' && s.t !== 'd') err(`${where}.t: new sentence must explicitly be "g" or "d", got ${JSON.stringify(s.t)}`);
      } else if (s.t != null && s.t !== 'g' && s.t !== 'd') {
        err(`${where}.t: if present must be "g" or "d", got ${JSON.stringify(s.t)}`);
      }
    }

    // ---- extra quality gates for NEW sentences (added after review rounds) ----
    {
      const N = S.slice(PROTECTED_SENTENCES);
      const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
      const qSeen = new Map();
      let longest = 0;
      let counted = 0;
      N.forEach((s, j) => {
        const where = `S[${PROTECTED_SENTENCES + j}]`;
        if (!Array.isArray(s.o) || s.o.length !== 3 || !Array.isArray(s.k)) return;
        const ks = s.k.map((x) => String(x).trim());
        for (const a of ks) for (const b of ks) if (a !== b && a.includes(b)) err(`${where}.k: keyword "${b}" is contained in "${a}"`);
        if (norm(s.o[0]) === norm(s.e)) err(`${where}.o: correct option repeats the sentence`);
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          const na = norm(s.o[a]), nb = norm(s.o[b]);
          if (a !== b && nb.length > 3 && na.includes(nb)) err(`${where}.o: option ${a} contains option ${b}`);
        }
        if (/^why\b/i.test(String(s.q)) && /^(how|what|which|where|when|who)\b/i.test(String(s.o[0]).trim())) err(`${where}: Why question has a non-reason answer`);
        const qk = norm(s.q);
        if (qSeen.has(qk)) err(`${where}.q: duplicate of S[${qSeen.get(qk)}]`); else qSeen.set(qk, PROTECTED_SENTENCES + j);
        counted++;
        if (String(s.o[0]).length > Math.max(String(s.o[1]).length, String(s.o[2]).length)) longest++;
      });
      if (counted >= 10 && longest / counted > 0.45) err(`S(new): correct option is the longest in ${longest}/${counted} (${Math.round((longest / counted) * 100)}%), limit 45%`);
    }
    const newCount = Math.max(0, S.length - PROTECTED_SENTENCES);
    const gCount = S.filter((s) => s.t === 'g').length;
    const dCount = S.filter((s) => s.t === 'd').length;
    console.log(`S: ${S.length} total, ${PROTECTED_SENTENCES} protected, ${newCount} new (explicit t: ${gCount} g / ${dCount} d)`);
  }
}

// ---- array order in ALL() ----
const allMatch = js.match(/function\s+ALL\(\)\s*\{([\s\S]*?)\}/);
if (!allMatch) {
  err('ALL() not found');
} else {
  const body = allMatch[1];
  for (const name of arrays.keys()) {
    if (!new RegExp(`\\b${name}\\b`).test(body)) err(`ALL(): missing ${name}`);
  }
  if (arrays.has('MORE9')) {
    const i8 = body.indexOf('MORE8');
    const i9 = body.indexOf('MORE9');
    const i7 = body.indexOf('MORE7');
    if (!(i8 >= 0 && i9 > i8 && i7 > i9)) err('ALL(): MORE9 must be after MORE8 and before MORE7');
  }
}

// ---- report ----
console.log('Word arrays:');
for (const [name, count] of Object.entries(allWordCounts)) console.log(`  ${name}: ${count}`);
console.log(`Word entries: ${Object.values(allWordCounts).reduce((a, b) => a + b, 0)}`);
if (warnings.length) {
  console.log(`Warnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (errors.length) {
  console.error(`Errors (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('OK: classic data format is valid.');
