// Buying, owning and equipping gear. Gear is owned as counts (state.gear[id]) and equipped per member (member.gear[slot]).
import { GEAR, GEAR_LIST, VENDORS } from '../data/gear.js';

// The chapter the player can currently open: one past the highest completed chapter number.
export function chapterReached(state) {
  let top = 0;
  for (const id of state.completed) { const n = parseInt(String(id).replace(/\D/g, ''), 10); if (n > top) top = n; }
  return top + 1;
}
export const vendorOpen = (state, vendorId) => chapterReached(state) >= VENDORS[vendorId].from;
export const stockFor = (state, vendorId) => vendorOpen(state, vendorId)
  ? GEAR_LIST.filter((g) => g.vendor === vendorId && g.chapter <= chapterReached(state)) : [];

export const ensureGear = (state) => { state.gear = state.gear || {}; for (const m of state.party) m.gear = m.gear || {}; };
export const owned = (state, id) => (state.gear && state.gear[id]) || 0;
export const equippedCount = (state, id) => state.party.filter((m) => m.gear && Object.values(m.gear).includes(id)).length;
export const free = (state, id) => owned(state, id) - equippedCount(state, id);

export function buyGear(state, id) {
  const g = GEAR[id];
  if (!g || state.gold < g.price || !stockFor(state, g.vendor).some((x) => x.id === id)) return false;
  ensureGear(state);
  state.gold -= g.price;
  state.gear[id] = owned(state, id) + 1;
  return true;
}

// Sum of the bonuses a member's equipped gear gives.
export function gearBonus(gear) {
  const out = {};
  for (const id of Object.values(gear || {})) { const g = GEAR[id]; if (g) for (const [k, v] of Object.entries(g.bonus)) out[k] = (out[k] || 0) + v; }
  return out;
}

// Equips an owned, unequipped item into its slot on a member (null clears the slot). Returns false if not allowed.
export function equip(state, memberId, slot, id) {
  const m = state.party.find((x) => x.id === memberId);
  if (!m) return false;
  ensureGear(state);
  if (id == null) { delete m.gear[slot]; return true; }
  const g = GEAR[id];
  if (!g || g.slot !== slot) return false;
  if (m.gear[slot] !== id && free(state, id) < 1) return false;
  m.gear[slot] = id;
  return true;
}
