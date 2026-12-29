// Balance simulator. Plays hunts and boss fights with the auto AI and prints win rates by chapter.
//   node tools/balance-sim.mjs [runs]
import fs from 'node:fs';
import { createBattle, auto } from '../src/engine/battle.js';
import { statsAt } from '../src/engine/progress.js';
import { bossFor, zoneEncounter, ZONES } from '../src/data/enemies.js';
import { makeRng } from '../src/engine/rng.js';

export const chapters = JSON.parse(fs.readFileSync(new URL('../content/index.json', import.meta.url))).books.flatMap((b) => b.chapters);

// The real rule: San, Soel and Joel (once they have joined) always fight and take no slot; up to four other
// companions can join them. The sim takes the first four companions to join.
const CORE = ['san', 'soel', 'joel'];
export function partyAt(chapterIndex, level) {
  const joined = ['san'];
  for (const c of chapters.slice(0, chapterIndex + 1)) for (const j of c.join || []) if (!joined.includes(j)) joined.push(j);
  const ids = [...joined.filter((id) => CORE.includes(id)), ...joined.filter((id) => !CORE.includes(id)).slice(0, 4)];
  return ids.map((id) => { const st = statsAt(id, level); return { id, level, hp: st.hp, mp: st.mp }; });
}

export function fight(party, enemies, seed) {
  const b = createBattle(party.map((m) => ({ ...m })), enemies, makeRng(seed));
  let turns = 0;
  while (!b.over && turns++ < 400) auto(b);
  const hpLeft = b.party.reduce((s, p) => s + p.hp, 0) / b.party.reduce((s, p) => s + p.stats.hp, 0);
  return { won: b.won, rounds: b.round, hpLeft };
}

export function winRate(party, makeEnemies, runs) {
  let w = 0, hp = 0, rounds = 0;
  for (let i = 0; i < runs; i++) { const r = fight(party, makeEnemies(i), 1000 + i); if (r.won) { w++; hp += r.hpLeft; rounds += r.rounds; } }
  return { rate: w / runs, hp: w ? hp / w : 0, rounds: w ? rounds / w : 0 };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const runs = Number(process.argv[2]) || 40;
  console.log('Boss fights, party at the required level (rate / avg HP left / rounds):');
  chapters.forEach((c, i) => {
    if (!c.boss) return;
    const r = winRate(partyAt(i, c.level), () => [bossFor(c, partyAt(i, c.level).length)], runs);
    const under = winRate(partyAt(i, Math.max(1, c.level - 5)), () => [bossFor(c, partyAt(i, c.level).length)], runs);
    console.log(`  ch${String(c.number).padStart(3)} L${c.level} ${c.boss.padEnd(28)} ${(r.rate * 100).toFixed(0).padStart(3)}%  hp ${(r.hp * 100).toFixed(0).padStart(3)}%  r${r.rounds.toFixed(1)}   | -5 levels: ${(under.rate * 100).toFixed(0)}%`);
  });
  console.log('Hunts at party level:');
  for (const z of ZONES) for (const lvl of [z.min, Math.round((z.min + z.max) / 2), z.max]) {
    const idx = Math.max(0, chapters.findIndex((c) => c.level >= lvl) - 1);
    const rng = makeRng(lvl);
    const r = winRate(partyAt(idx, lvl), () => zoneEncounter(z, lvl, rng), runs);
    console.log(`  ${z.id.padEnd(16)} L${String(lvl).padStart(2)} party ${partyAt(idx, lvl).length}: ${(r.rate * 100).toFixed(0).padStart(3)}%  hp ${(r.hp * 100).toFixed(0)}%  r${r.rounds.toFixed(1)}`);
  }
}
