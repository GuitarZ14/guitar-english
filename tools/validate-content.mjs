#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(root, 'v2/data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));
const core = read('core.json');
const phrasal = read('phrasal.json');
const phrases = read('phrases.json');
const sentences = read('sentences.json');
const listening = read('listening.json');
const placement = read('placement.json');
const plan = read('plan.json');

const errors = [];
const warnings = [];
const ids = new Set();
const norm = (s) => String(s || '').toLowerCase().replace(/[-_]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const require = (cond, msg) => { if (!cond) errors.push(msg); };
const uniqueId = (id, where) => {
  require(!!id, `${where}: missing id`);
  if (ids.has(id)) errors.push(`${where}: duplicate id ${id}`);
  ids.add(id);
};

function checkRelated(item, where) {
  if (item.related == null) return;
  require(Array.isArray(item.related), `${where}: related must be an array`);
  for (const r of item.related || []) {
    // related may point to another pack; validate after all ids are collected
    item.__related = item.__related || [];
    item.__related.push(r);
  }
}

for (const [i, item] of core.items.entries()) {
  const w = `core[${i}]`;
  uniqueId(item.id, w);
  require(item.term, `${w}: term missing`);
  require(item.ipa && item.ipa.startsWith('/') && item.ipa.endsWith('/'), `${w}: ipa must start/end with /`);
  require(item.pos, `${w}: pos missing`);
  require(item.zh, `${w}: zh missing`);
  require(words(item.example) >= 8 && words(item.example) <= 15, `${w}: example must be 8-15 words (got ${words(item.example)})`);
  require(item.collocation, `${w}: collocation missing`);
  require([1,2,3].includes(item.level), `${w}: level must be 1-3`);
  checkRelated(item, w);
}
for (const [i, item] of phrasal.items.entries()) {
  const w = `phrasal[${i}]`;
  uniqueId(item.id, w);
  require(item.phrase, `${w}: phrase missing`);
  require(item.zh, `${w}: zh missing`);
  require(item.context, `${w}: context missing`);
  require(item.synonym, `${w}: synonym missing`);
  require(item.contrast, `${w}: contrast missing`);
  require(words(item.example) >= 6, `${w}: example too short`);
  require([1,2,3].includes(item.level), `${w}: level must be 1-3`);
  // B 模块选择题：4 选项、无重复、含正确答案，context 恰好一个空。
  require(Array.isArray(item.options) && item.options.length === 4, `${w}: options must have exactly 4 choices`);
  if (Array.isArray(item.options)) {
    require(new Set(item.options).size === item.options.length, `${w}: duplicate options`);
    require(item.options.includes(item.phrase), `${w}: options missing correct answer ${item.phrase}`);
    const syns = String(item.synonym || '').split('/').map((s) => norm(s)).filter(Boolean);
    for (const o of item.options) {
      if (o === item.phrase) continue;
      require(!syns.includes(norm(o)), `${w}: distractor "${o}" is a listed synonym (ambiguous)`);
      require(norm(o) !== norm(item.phrase), `${w}: distractor equals answer`);
    }
  }
  require(String(item.context || '').split('____').length === 2, `${w}: context must contain exactly one ____`);
  checkRelated(item, w);
}
for (const [i, item] of phrases.items.entries()) {
  const w = `phrases[${i}]`;
  uniqueId(item.id, w);
  require(item.phrase, `${w}: phrase missing`);
  require(item.zh, `${w}: zh missing`);
  require(['instruction','correction','explanation','encouragement'].includes(item.function), `${w}: bad function`);
  require(['casual','neutral','formal'].includes(item.register), `${w}: bad register`);
  require(Array.isArray(item.variants) && item.variants.length >= 1, `${w}: variants missing`);
  require(item.blank && item.blank.includes('____'), `${w}: blank must include ____`);
  require(item.scene, `${w}: scene missing`);
  checkRelated(item, w);
}
for (const [i, item] of sentences.items.entries()) {
  const w = `sentences[${i}]`;
  uniqueId(item.id, w);
  require(item.text, `${w}: text missing`);
  require(item.zh, `${w}: zh missing`);
  require([1,2,3,4].includes(item.stage), `${w}: stage must be 1-4`);
  require(item.grammar, `${w}: grammar missing`);
  require(item.pronunciation, `${w}: pronunciation missing`);
  require(item.simplified, `${w}: simplified missing`);
  checkRelated(item, w);
}
for (const [i, item] of listening.items.entries()) {
  const w = `listening[${i}]`;
  uniqueId(item.id, w);
  require(item.title, `${w}: title missing`);
  require(item.transcript && words(item.transcript) >= 50, `${w}: transcript too short`);
  require(Array.isArray(item.keywords) && item.keywords.length >= 3, `${w}: keywords missing`);
  require(item.gist_question && Number.isInteger(item.gist_question.answer), `${w}: gist_question bad`);
  require(Array.isArray(item.shadow_chunks) && item.shadow_chunks.length >= 2, `${w}: shadow_chunks missing`);
  require(item.retell_prompt, `${w}: retell_prompt missing`);
  require(item.output_task, `${w}: output_task missing`);
}
for (const [i, q] of placement.questions.entries()) {
  const w = `placement[${i}]`;
  uniqueId(q.id, w);
  require(q.q, `${w}: q missing`);
  require(Array.isArray(q.options) && q.options.length >= 2, `${w}: options missing`);
  if (q.type !== 'self') require(Number.isInteger(q.answer), `${w}: answer missing`);
}
require(plan.weeks.length === 12, 'plan: expected 12 weeks');
for (const w of plan.weeks) {
  require(w.week >= 1 && w.week <= 12, `plan week ${w.week}: bad week`);
  require(w.title && w.phase && Array.isArray(w.focus), `plan week ${w.week}: missing fields`);
}

// related IDs
const allItems = [...core.items, ...phrasal.items, ...phrases.items, ...sentences.items, ...listening.items];
for (const item of allItems) {
  for (const r of item.__related || []) {
    if (!ids.has(r)) warnings.push(`${item.id}: related id not in pack1: ${r}`);
  }
}

// duplicates
const seen = new Map();
for (const item of core.items) {
  const k = norm(item.term);
  if (seen.has(k)) errors.push(`duplicate core term: ${item.term} (${seen.get(k)} / ${item.id})`);
  seen.set(k, item.id);
}
for (const item of phrasal.items) {
  const k = norm(item.phrase);
  if (seen.has(k)) errors.push(`duplicate phrase: ${item.phrase} (${seen.get(k)} / ${item.id})`);
  seen.set(k, item.id);
}

const summary = {
  counts: { core: core.items.length, phrasal: phrasal.items.length, phrases: phrases.items.length, sentences: sentences.items.length, listening: listening.items.length, placement: placement.questions.length, weeks: plan.weeks.length },
  errors,
  warnings,
};
console.log(JSON.stringify(summary, null, 2));
if (errors.length) process.exit(1);
