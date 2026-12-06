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
    h('div', { class: 'stack' }, ZONES.map((z) => {
      const open = lvl >= z.min;
      return h('section', { class: 'card zone' + (open ? '' : ' locked') },
        art(z.art, '', 'zone-art'),
        h('strong', {}, z.name), h('div', { class: 'muted' }, `Levels ${z.min}–${z.max}`), h('p', {}, z.text),
        h('button', { class: 'btn', disabled: !open, onclick: () => app.startHunt(z) }, open ? 'Hunt' : `Unlocks at level ${z.min}`));
    })),
    h('h3', {}, 'Camp'),
    h('section', { class: 'card stack' },
      h('button', { class: 'btn', onclick: () => { rest(state); app.persist(true); app.toast('The party rests and recovers fully.'); app.render(); } }, 'Rest (free, full recovery)'),
      ...Object.values(ITEMS).map((it) => h('div', { class: 'row', style: 'justify-content:space-between' },
        h('span', {}, `${it.name} ×${state.inventory[it.id] || 0} `, h('span', { class: 'muted' }, it.text)),
        h('button', { class: 'btn quiet', disabled: state.gold < it.price, onclick: () => { buy(state, it.id); app.persist(true); app.render(); } }, `Buy ${it.price}g`))))
  ];
}
