import { CHARACTERS } from '../data/characters.js';

export const xpForNext = (level) => Math.round(80 * Math.pow(level, 1.5));

const GROWTH = { hp: 7, mp: 4, atk: 2, def: 2, mag: 2, spd: 1 };

export function newMember(id, level = 1) {
  const base = CHARACTERS[id];
  if (!base) throw new Error('Unknown character: ' + id);
  const m = { id, level: 1, xp: 0, stats: { ...base.stats }, hp: base.stats.hp, mp: base.stats.mp };
  while (m.level < level) levelUp(m);
  m.hp = m.stats.hp; m.mp = m.stats.mp;
  return m;
}

export function levelUp(m) {
  m.level += 1;
  for (const k of Object.keys(GROWTH)) m.stats[k] += GROWTH[k];
  m.hp = Math.min(m.stats.hp, m.hp + GROWTH.hp);
  m.mp = Math.min(m.stats.mp, m.mp + GROWTH.mp);
}

// Adds xp, applies any level-ups, returns the number of levels gained.
export function gainXp(m, amount) {
  m.xp += amount;
  let gained = 0;
  while (m.xp >= xpForNext(m.level)) { m.xp -= xpForNext(m.level); levelUp(m); gained++; }
  return gained;
}
