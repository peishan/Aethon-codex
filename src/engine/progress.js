// One shared party level, driven by total XP. Members' stats are derived from their base stats and that level.
import { CHARACTERS } from '../data/characters.js';

export const MAX_LEVEL = 99;
const GROWTH = { hp: 7, mp: 4, atk: 2, def: 2, mag: 2, spd: 1 };

// Total XP needed to *reach* level L.
export const xpToReach = (L) => (L <= 1 ? 0 : Math.round(60 * Math.pow(L - 1, 1.7)));
export const levelSpan = (L) => xpToReach(L + 1) - xpToReach(L);
export function levelFromXp(xp) {
  let l = 1;
  while (l < MAX_LEVEL && xpToReach(l + 1) <= xp) l++;
  return l;
}

export function statsAt(id, level) {
  const base = CHARACTERS[id]?.stats;
  if (!base) throw new Error('Unknown character: ' + id);
  const out = {};
  for (const k of Object.keys(base)) out[k] = base[k] + (GROWTH[k] || 0) * (level - 1);
  return out;
}

export function newMember(id, level = 1) {
  const st = statsAt(id, level);
  return { id, hp: st.hp, mp: st.mp };
}

// Adds XP to the game state. Returns the levels gained; newly gained levels heal members partway.
export function addXp(state, amount) {
  const before = levelFromXp(state.xp);
  state.xp += Math.max(0, Math.round(amount));
  const after = levelFromXp(state.xp);
  if (after > before) {
    for (const m of state.party) {
      const st = statsAt(m.id, after);
      m.hp = Math.min(st.hp, m.hp + (st.hp - statsAt(m.id, before).hp) + Math.round(st.hp * 0.25));
      m.mp = Math.min(st.mp, m.mp + (st.mp - statsAt(m.id, before).mp) + Math.round(st.mp * 0.25));
    }
  }
  return after - before;
}
