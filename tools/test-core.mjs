#!/usr/bin/env node
import assert from 'node:assert/strict';
import { newTrack, schedule } from '../v2/js/srs.js';
import { masteryFromEvidence } from '../v2/js/assess.js';
import { migrateV1 } from '../v2/js/migrate.js';
import { norm } from '../v2/js/content.js';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 1, 9, 0, 0);

// SRS: Good moves to stage 1 and roughly one day.
let t = newTrack(now);
t = schedule(t, 2, now, 'recognition');
assert.equal(t.stage, 1);
assert.ok(t.due >= now + DAY - 1000, 'Good should schedule about one day out');

// Again: 10 minutes and a lapse.
let a = schedule(t, 0, now, 'recognition');
assert.equal(a.stage, 0);
assert.equal(a.lapses, 1);
assert.ok(a.due >= now + 10 * 60000 - 1000 && a.due <= now + 10 * 60000 + 1000);

// Easy should be longer than Good.
const good = schedule(newTrack(now), 2, now, 'recognition');
const easy = schedule(newTrack(now), 3, now, 'recognition');
assert.ok(easy.due > good.due, 'Easy should be later than Good');

// One production is level 2; two spaced productions are level 4.
assert.equal(masteryFromEvidence([{ type: 'production', score: 2, date: now }]), 2);
assert.equal(masteryFromEvidence([
  { type: 'production', score: 2, date: now },
  { type: 'production', score: 2, date: now + 8 * DAY },
]), 4);

// Migration: old word + old sentence map to stable IDs, unmatched goes to legacy.
const content = {
  core: [{ id: 'a-neck', module: 'A', term: 'neck', zh: '琴颈' }],
  sentences: [{ id: 's1', module: 'S', text: 'Keep your strumming hand relaxed.', zh: '保持扫弦手放松。' }],
  all: [],
  termIndex: new Map(),
  legacy: {
    words: [{ w: 'neck', z: '琴颈', source: 'BASE', index: 0 }, { w: 'unknown', z: '未知', source: 'BASE', index: 1 }],
    sentences: [{ index: 0, e: 'Keep your strumming hand relaxed.', z: '保持扫弦手放松。' }],
  },
};
content.all = [...content.core, ...content.sentences];
for (const item of content.all) content.termIndex.set(norm(item.term || item.text), item);

const v1 = {
  start: '2026-11-01', goal: 50, rate: 0.9,
  W: { neck: { s: 5, t: now }, unknown: { s: 2, t: now } },
  box: { 0: { b: 3, due: '2026-12-01' } },
  hist: { '2026-11-30': { n: 8, ok: 6 } },
  wh: { '2026-11-30': { n: 50, r: 10 } },
  custom: [],
};
const state = migrateV1(v1, content);
assert.equal(state.items['a-neck'].rec.stage, 5);
assert.equal(state.items['s1'].prod.stage, 3);
assert.ok(state.legacyItems['legacy-w-unknown'], 'unmatched word should be legacy');
assert.equal(state.migration.report.words.matched, 1);
assert.equal(state.migration.report.sentences.matched, 1);
assert.equal(v1.W.neck.s, 5, 'migration must not mutate v1');

console.log('core tests passed');
