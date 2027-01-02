// Game state and saving. One versioned save in localStorage, plus JSON export/import.
import { newMember, levelFromXp } from './engine/progress.js';

export const SAVE_KEY = 'aethon_codex_save_v3';
export const SAVE_VERSION = 3;

// San is the protagonist and always starts in the party.
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function newGame() {
  return {
    v: SAVE_VERSION,
    xp: 0, gold: 100, startDay: localDay(),
    inventory: { tonic: 2 },
    gear: {},                        // owned gear: item id -> count
    party: [newMember('san')],
    active: ['san'],                 // core members plus up to 4 companions
    completed: [],                   // chapter ids whose quest is done
    reading: null,                   // {id, block} while a chapter is open
    bounties: { day: null, list: [] },
    stats: { battles: 0, kills: 0, bossKills: 0 },
    log: ['System online. Welcome to Aethon.']
  };
}

// San, Soel and Joel always fight and never use one of the four companion slots.
export const CORE = ['san', 'soel', 'joel'];
export const MAX_ACTIVE = 4;
export const isCore = (id) => CORE.includes(id);
export const slotsUsed = (state) => state.active.filter((id) => !isCore(id)).length;
// Older saves: make sure every core member that has joined is in the battle party.
export function ensureCore(state) {
  state.gear = state.gear || {};
  for (const m of state.party) m.gear = m.gear || {};
  for (const id of CORE) if (state.party.some((m) => m.id === id) && !state.active.includes(id)) state.active.push(id);
}
export const level = (state) => levelFromXp(state.xp);

export function addMember(state, id) {
  if (state.party.some((m) => m.id === id)) return false;
  state.party.push(newMember(id, level(state)));
  if (isCore(id) || slotsUsed(state) < MAX_ACTIVE) state.active.push(id);
  return true;
}

export function logMessage(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function validate(data) {
  return !!data && typeof data === 'object' && data.v === SAVE_VERSION && Array.isArray(data.party) &&
    Array.isArray(data.active) && Array.isArray(data.completed) && Array.isArray(data.log) &&
    typeof data.xp === 'number' && typeof data.gold === 'number' &&
    data.inventory && typeof data.inventory === 'object' && data.bounties && Array.isArray(data.bounties.list) &&
    data.stats && typeof data.stats === 'object';
}

export function save(state, storage = localStorage) {
  const text = JSON.stringify(state);
  storage.setItem(SAVE_KEY, text);
  return storage.getItem(SAVE_KEY) === text; // verified write
}

export function load(storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(SAVE_KEY));
    return validate(data) ? data : null;
  } catch { return null; }
}

export function parseImport(text) {
  const data = JSON.parse(text);
  if (!validate(data)) throw new Error('This file is not an Aethon Codex save.');
  return data;
}

// Day 1 is the day the game was started (local calendar days since then, plus one).
export function dayNumber(state, now = new Date()) {
  const start = new Date((state.startDay || localDay(now)) + 'T00:00:00');
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((today - start) / 86400000) + 1);
}
