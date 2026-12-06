// Game state and saving. One versioned save in localStorage, plus JSON export/import.
import { newMember } from './engine/progress.js';

export const SAVE_KEY = 'aethon_codex_save_v2';
export const SAVE_VERSION = 2;

// San is the protagonist and always starts in the party.
export function newGame() {
  return { v: SAVE_VERSION, chapter: null, block: 0, flags: {}, gold: 0, inventory: { tonic: 2 },
           party: [newMember('san')], completed: [] };
}

export function addMember(state, id) {
  if (state.party.some((m) => m.id === id)) return false;
  state.party.push(newMember(id));
  return true;
}

export function validate(data) {
  return !!data && typeof data === 'object' && data.v === SAVE_VERSION && Array.isArray(data.party) &&
    Array.isArray(data.completed) && data.flags && typeof data.flags === 'object' &&
    data.inventory && typeof data.inventory === 'object' && typeof data.gold === 'number';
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
