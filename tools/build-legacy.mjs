#!/usr/bin/env node
/**
 * Freeze the v1 content used by migration. Read-only.
 * Outputs v2/data/legacy-v1.json
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];

const ARRAYS = ['BASE', 'MORE', 'MORE2', 'MORE3', 'MORE4', 'MORE5', 'MORE6', 'MORE7', 'MORE8'];
const words = [];
for (const source of ARRAYS) {
  const re = new RegExp(`var ${source}=\\("([\\s\\S]*?)"\\)\\.split\\(";"\\)`);
  const m = js.match(re);
  if (!m) throw new Error(`array not found: ${source}`);
  m[1].split(';').filter(Boolean).forEach((raw, index) => {
    const [w, ...rest] = raw.split('|');
    words.push({ source, index, w: w.trim(), z: rest.join('|').trim() });
  });
}

const sStart = js.indexOf('var S=[');
const sEnd = js.indexOf('\n];', sStart) + 3;
const S = vm.runInNewContext(js.slice(sStart, sEnd).replace(/^var S=/, 'S=') + '\nS;', Object.create(null));
const sentences = S.map((s, index) => ({ index, e: s.e, z: s.z }));

const out = {
  generatedAt: new Date().toISOString(),
  source: 'index.html',
  counts: { words: words.length, sentences: sentences.length },
  words,
  sentences,
};
fs.writeFileSync(path.join(root, 'v2/data/legacy-v1.json'), JSON.stringify(out, null, 2) + '\n');
console.log(out.counts);
