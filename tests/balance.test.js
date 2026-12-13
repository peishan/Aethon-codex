import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, partyAt, winRate } from '../tools/balance-sim.mjs';
import { bossFor, zoneEncounter, ZONES } from '../src/data/enemies.js';
import { makeRng } from '../src/engine/rng.js';

// Guard rails for the tuning in src/data/enemies.js. The auto AI is deliberately simple, so a real
// player (using items and choosing targets) should do better than these numbers.
test('bosses are beatable at the required level and much harder five levels under', () => {
  const sample = chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.boss).filter((_, k) => k % 4 === 0);
  assert.ok(sample.length >= 10);
  for (const { c, i } of sample) {
    const at = winRate(partyAt(i, c.level), () => [bossFor(c)], 24).rate;
    const under = winRate(partyAt(i, Math.max(1, c.level - 5)), () => [bossFor(c)], 24).rate;
    assert.ok(at >= 0.6, `ch${c.number} at level: ${at}`);
    assert.ok(under <= at, `ch${c.number} under-levelled should not be easier (${under} vs ${at})`);
    assert.ok(under <= 0.6, `ch${c.number} five levels under should be risky (${under})`);
  }
});

test('hunting at your level is safe but not free', () => {
  for (const z of ZONES) {
    const lvl = Math.round((z.min + z.max) / 2);
    const idx = Math.max(0, chapters.findIndex((c) => c.level >= lvl) - 1);
    const rng = makeRng(lvl);
    const r = winRate(partyAt(idx, lvl), () => zoneEncounter(z, lvl, rng), 24);
    assert.ok(r.rate >= 0.85, `${z.id}: ${r.rate}`);
    assert.ok(r.hp < 0.97, `${z.id} should cost some HP (${r.hp})`);
  }
});
