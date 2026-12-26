import { h, art } from './dom.js';
import { level } from '../state.js';
import { ZONES } from '../data/enemies.js';
import { ITEMS } from '../data/characters.js';
import { buy, rest } from '../engine/quests.js';

export function renderHunt(app) {
  const { state } = app;
  const lvl = level(state);
  return [
    h('h2', {}, 'Hunt'),
    h('p', { class: 'muted' }, `Level ${lvl} · ${state.gold} gold. Fights here give XP, gold and a chance at supplies. Defeat costs nothing.`),
    h('div', { class: 'zones' }, ZONES.map((z) => {
      const open = lvl >= z.min;
      return h('section', { class: 'zone-card' + (open ? '' : ' locked') },
        h('div', { class: 'zone-banner' }, art(z.art, '', 'zone-img'), h('div', { class: 'zone-shade' }),
          h('div', { class: 'zone-title' }, h('strong', {}, z.name), h('span', { class: 'chip lv' }, `Lv ${z.min}–${z.max}`)),
          open ? null : h('div', { class: 'zone-lock' }, `🔒 Unlocks at level ${z.min}`)),
        h('div', { class: 'zone-body' }, h('p', {}, z.text),
          h('div', { class: 'zone-foes' }, z.foes.map(([n, ic]) => h('span', { class: 'foe' }, `${ic} ${n}`))),
          h('button', { class: 'btn wide', disabled: !open, onclick: () => app.startHunt(z) }, open ? '⚔️ Hunt here' : 'Locked')));
    })),
    h('h3', {}, 'Camp'),
    h('section', { class: 'camp' },
      h('button', { class: 'btn rest wide', onclick: () => { rest(state); app.persist(true); app.toast('The party rests and recovers fully.'); app.render(); } }, '🏕️ Rest · free, full recovery'),
      ...Object.values(ITEMS).map((it) => h('div', { class: 'shop-row' },
        h('div', {}, h('div', { class: 'shop-name' }, `${it.name} `, h('span', { class: 'chip own' }, `×${state.inventory[it.id] || 0}`)), h('div', { class: 'muted' }, it.text)),
        h('button', { class: 'btn gold', disabled: state.gold < it.price, onclick: () => { buy(state, it.id); app.persist(true); app.render(); } }, `${it.price}g`))))
  ];
}
