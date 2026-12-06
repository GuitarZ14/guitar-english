'use strict';
const assert=require('node:assert/strict');
const T=require('../ui/study-time');
const ledger={},c=T.clock(),b=1e7;
assert.equal(c.update(b,true),null);
assert.deepEqual(c.update(b+1000,true),[b,b+1000]);
assert.equal(c.update(b+1001,false),null);
assert.equal(c.update(b+38000,true),null);
assert.equal(c.update(b+55000,true),null); // sleep/throttling
assert.deepEqual(c.update(b+56000,true),[b+55000,b+56000]);
const tap=T.clock();tap.update(b,true);
assert.deepEqual(tap.update(b+119999,true),null); // no wall time backfill after a gap
assert.deepEqual(tap.update(b+121000,true),[b+119999,b+120000]); // idle cutoff
assert.equal(tap.update(b+122000,true),null);
assert.equal(tap.update(b+123000,true,true),null); // deliberate interaction wakes the timer
assert.deepEqual(tap.update(b+124000,true),[b+123000,b+124000]);
const end=new Date(2026,11,7,0,0,0,500).getTime();
assert.equal(T.add(ledger,'device-a',end-1000,end),1000);
assert.equal(ledger['2026-12-06']['device-a'],500);
assert.equal(ledger['2026-12-07']['device-a'],500);
const m=T.merge(ledger,{'2026-12-07':{'device-a':2000,'device-b':3000}});
assert.deepEqual(T.totals(m,'2026-12-07'),{today:5,total:5});
assert.deepEqual(T.totals(T.merge(m,m),'2026-12-07'),{today:5,total:5});
assert.equal(T.format(3600),'1 小时');
assert.equal(T.format(3721),'1 小时 2 分 1 秒');
console.log('Foreground-only elapsed clock, idle cutoff, midnight split, device merge and format passed');
