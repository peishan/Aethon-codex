import { h, meter, art } from './dom.js';
import { level, dayNumber } from '../state.js';
import { xpToReach } from '../engine/progress.js';
import { CHARACTERS } from '../data/characters.js';
import { statsAt } from '../engine/progress.js';

// The always-visible player bar: San's portrait, level, HP / MP / XP and gold.
export function renderHud(app, hud) {
  const { state } = app;
  if (!state) return;
  const lvl = level(state), lo = xpToReach(lvl), hi = xpToReach(lvl + 1);
  const san = state.party.find((m) => m.id === 'san'), st = statsAt('san', lvl, san && san.gear), c = CHARACTERS.san;
  const bar = (label, cls, cur, max) => h('div', { class: 'hud-row' }, h('span', { class: 'hud-lbl' }, label),
    h('div', { class: 'hud-bar' }, meter(cls, cur, max)), h('span', { class: 'hud-num' }, `${cur}/${max}`));
  hud.replaceChildren(
    h('div', { class: 'hud-face' }, art(c.portrait, '', 'hud-img')),
    h('div', { class: 'hud-id' }, h('div', { class: 'hud-name' }, c.name), h('span', { class: 'chip role' }, c.role), h('span', { class: 'chip lv' }, `Lv.${lvl}`)),
    h('div', { class: 'hud-stats' }, bar('HP', 'hp', san.hp, st.hp), bar('MP', 'mp', san.mp, st.mp), bar('XP', 'xp', state.xp - lo, hi - lo),
      h('div', { class: 'hud-gold' }, `DAY ${dayNumber(state)} · GOLD: ${state.gold}`)));
}
