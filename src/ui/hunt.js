import { h, art } from './dom.js';
import { level } from '../state.js';
import { ZONES } from '../data/enemies.js';
import { ITEMS } from '../data/characters.js';
import { buy, rest } from '../engine/quests.js';
import { VENDORS, SLOTS, bonusText } from '../data/gear.js';
import { stockFor, vendorOpen, buyGear, owned, chapterReached } from '../engine/gear.js';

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
        h('button', { class: 'btn gold', disabled: state.gold < it.price, onclick: () => { buy(state, it.id); app.persist(true); app.render(); } }, `${it.price}g`)))),
    h('h3', {}, 'Traders'),
    h('p', { class: 'muted' }, 'Gear unlocks as the story moves on. Equip it on the Party screen. Everyone can use everything; buy one per person.'),
    ...Object.values(VENDORS).map((v) => traderCard(app, v))
  ];
}

function traderCard(app, v) {
  const { state } = app;
  if (!vendorOpen(state, v.id)) {
    return h('section', { class: 'trader locked' }, h('div', { class: 'trader-head' }, h('strong', {}, `${v.icon} ${v.name}`)), h('p', { class: 'muted' }, `🔒 Opens at chapter ${v.from}.`));
  }
  const stock = stockFor(state, v.id), top = Math.max(...stock.map((g) => g.tier));
  const row = (g) => h('div', { class: 'shop-row' },
    h('div', {}, h('div', { class: 'shop-name' }, `${g.name} `, h('span', { class: 'chip own' }, `${SLOTS[g.slot]} · ×${owned(state, g.id)}`)),
      h('div', { class: 'muted' }, `${bonusText(g.bonus)} · ${g.text}`)),
    h('button', { class: 'btn gold', disabled: state.gold < g.price, onclick: () => { if (buyGear(state, g.id)) { app.toast(`Bought ${g.name}.`); app.persist(true); app.render(); } } }, `${g.price}g`));
  const old = stock.filter((g) => g.tier < top);
  return h('section', { class: 'trader' },
    h('div', { class: 'trader-head' }, h('strong', {}, `${v.icon} ${v.name}`)), h('p', { class: 'muted' }, v.text),
    stock.filter((g) => g.tier === top).map(row),
    old.length ? h('details', { class: 'older' }, h('summary', {}, `Older stock (${old.length})`), old.map(row)) : null,
    (chapterReached(state) < 107 && v.id !== 'codex') ? h('p', { class: 'muted' }, 'New stock arrives as the story moves on.') : null);
}
