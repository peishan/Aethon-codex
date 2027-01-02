// The quest system: main quests (one per chapter), daily bounties, hunts and rewards. No DOM.
import { levelSpan, addXp, statsAt } from './progress.js';
import { level, addMember, logMessage } from '../state.js';
import { ITEMS, CHARACTERS } from '../data/characters.js';
import { unlockedZones } from '../data/enemies.js';
import { makeRng } from './rng.js';

// ---------- main quests ----------
// status: 'complete' | 'active' (can be started now) | 'needs-level' | 'locked' (earlier quest unfinished)
export function mainQuestStatus(state, chapters, i) {
  const c = chapters[i];
  if (state.completed.includes(c.id)) return 'complete';
  if (i > 0 && !state.completed.includes(chapters[i - 1].id)) return 'locked';
  return level(state) >= c.level ? 'active' : 'needs-level';
}

export function currentQuestIndex(state, chapters) {
  const i = chapters.findIndex((c) => !state.completed.includes(c.id));
  return i; // -1 when everything is done
}

// XP and gold paid for finishing a chapter's quest. Reading is worth half a level at the chapter's level; a boss win a full one.
export function questReward(chapter) {
  const span = levelSpan(chapter.level);
  return { xp: Math.round(span * (chapter.boss ? 0.9 : 0.5)), gold: 30 + chapter.number * 6 };
}

// Completes a chapter's quest: pays out, recruits party members, returns a summary for the UI.
export function completeQuest(state, chapter) {
  if (state.completed.includes(chapter.id)) return null;
  state.completed.push(chapter.id);
  const reward = questReward(chapter);
  const levels = addXp(state, reward.xp);
  state.gold += reward.gold;
  for (const b of state.bounties.list) if (b.type === 'earn' && !b.claimed) b.have = Math.min(b.need, b.have + reward.gold); // quest gold counts too
  const joined = (chapter.join || []).filter((id) => addMember(state, id));
  state.reading = null;
  logMessage(state, `Quest complete: ${chapter.title}. +${reward.xp} XP, +${reward.gold} gold.`);
  if (levels) logMessage(state, `Level up! You are now level ${level(state)}.`);
  for (const id of joined) logMessage(state, `${CHARACTERS[id].name} has joined your party.`);
  return { ...reward, levels, joined };
}

// ---------- bounties ----------
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hashStr = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

const BOUNTY_TYPES = [
  { type: 'slay',  make: (zone, lvl, rng) => ({ zone: zone.id, need: 4 + Math.floor(rng() * 4), title: `Clear ${zone.name.replace(/^The /, 'the ')}`, text: `Defeat enemies in ${zone.name}.` }) },
  { type: 'win',   make: (zone, lvl, rng) => ({ need: 3 + Math.floor(rng() * 3), title: 'Prove yourself', text: 'Win battles anywhere.' }) },
  { type: 'elite', make: (zone, lvl, rng) => ({ need: 1 + Math.floor(rng() * 2), title: 'Take down a champion', text: 'Defeat elite enemies.' }) },
  { type: 'earn',  make: (zone, lvl, rng) => ({ need: 100 + lvl * 25, title: 'Fill the purse', text: 'Earn gold from battles and quests.' }) }
];

// Three bounties per day, the same for a given date and level so reloading does not reroll them.
export function refreshBounties(state, today = dayKey()) {
  if (state.bounties.day === today) return false;
  const lvl = level(state);
  const rng = makeRng(hashStr(today + ':' + lvl));
  const zones = unlockedZones(lvl);
  const pool = [...BOUNTY_TYPES].sort(() => rng() - 0.5).slice(0, 3);
  state.bounties = { day: today, list: pool.map((t, i) => {
    const zone = zones[Math.floor(rng() * zones.length)];
    const b = t.make(zone, lvl, rng);
    const span = levelSpan(lvl);
    return { id: `${today}#${i}`, type: t.type, have: 0, claimed: false, ...b,
      reward: { xp: Math.round(span * 0.25), gold: 40 + lvl * 8, item: i === 2 ? 'tonic' : null } };
  }) };
  logMessage(state, 'New bounties are posted on the board.');
  return true;
}

// Call after every won battle. `result` = {zone, enemies:[{kind}], gold}
export function recordBattle(state, result) {
  state.stats.battles += 1;
  state.stats.kills += result.enemies.length;
  if (result.enemies.some((e) => e.kind === 'boss')) state.stats.bossKills += 1;
  for (const b of state.bounties.list) {
    if (b.claimed || b.have >= b.need) continue;
    if (b.type === 'slay' && result.zone === b.zone) b.have += result.enemies.length;
    else if (b.type === 'win') b.have += 1;
    else if (b.type === 'elite') b.have += result.enemies.filter((e) => e.kind === 'elite').length;
    else if (b.type === 'earn') b.have += result.gold;
    b.have = Math.min(b.need, b.have);
  }
}

export function claimBounty(state, id) {
  const b = state.bounties.list.find((x) => x.id === id);
  if (!b || b.claimed || b.have < b.need) return null;
  b.claimed = true;
  const levels = addXp(state, b.reward.xp);
  state.gold += b.reward.gold;
  if (b.reward.item) state.inventory[b.reward.item] = (state.inventory[b.reward.item] || 0) + 1;
  logMessage(state, `Bounty claimed: ${b.title}. +${b.reward.xp} XP, +${b.reward.gold} gold.`);
  return { ...b.reward, levels };
}

// ---------- shop and camp ----------
export function buy(state, itemId) {
  const it = ITEMS[itemId];
  if (!it || state.gold < it.price) return false;
  state.gold -= it.price;
  state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
  return true;
}
// Resting at camp fully restores the party. It is free: nobody is lost in Aethon, so there is no penalty for losing a fight.
export function rest(state) {
  const lvl = level(state);
  for (const m of state.party) { const st = statsAt(m.id, lvl, m.gear); m.hp = st.hp; m.mp = st.mp; }
}
