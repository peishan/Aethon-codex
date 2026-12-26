import { h, meter, art } from './dom.js';
import { level, MAX_ACTIVE } from '../state.js';
import { CHARACTERS, SKILLS, ITEMS } from '../data/characters.js';
import { statsAt } from '../engine/progress.js';

export function renderParty(app) {
  const { state } = app;
  const lvl = level(state);
  const toggle = (id) => {
    const on = state.active.includes(id);
    if (on) { if (id === 'san' || state.active.length <= 1) return; state.active = state.active.filter((x) => x !== id); }
    else if (state.active.length < MAX_ACTIVE) state.active.push(id);
    else { app.toast(`Only ${MAX_ACTIVE} can fight at once. Remove someone first.`); return; }
    app.persist(true); app.render();
  };
  return [
    h('h2', {}, 'Party'),
    h('p', { class: 'muted' }, `Level ${lvl}. Choose up to ${MAX_ACTIVE} to take into battle (${state.active.length}/${MAX_ACTIVE}).`),
    h('div', { class: 'party-strip' }, Array.from({ length: MAX_ACTIVE }, (_, k) => {
      const id = state.active[k], c = id && CHARACTERS[id];
      return h('div', { class: 'slot' + (c ? '' : ' empty') }, c ? art(c.portrait, c.name, 'slot-img') : h('div', { class: 'slot-img slot-plus' }, '+'), h('span', {}, c ? c.name : 'Empty'));
    })),
    h('div', { class: 'party-grid' }, state.party.map((m) => {
      const c = CHARACTERS[m.id], st = statsAt(m.id, lvl), on = state.active.includes(m.id);
      return h('section', { class: 'hero' + (on ? ' on' : '') },
        on ? h('span', { class: 'hero-badge' }, 'In battle party') : null,
        h('div', { class: 'hero-face' }, art(c.portrait, `${c.name} portrait`, 'hero-img')),
        h('h3', {}, c.name), h('div', { class: 'hero-tags' }, h('span', { class: 'chip role' }, c.role), h('span', { class: 'chip lv' }, `Lv.${lvl}`)),
        h('div', { class: 'hud-row' }, h('span', { class: 'hud-lbl' }, 'HP'), h('div', { class: 'hud-bar' }, meter('hp', m.hp, st.hp)), h('span', { class: 'hud-num' }, `${m.hp}/${st.hp}`)),
        h('div', { class: 'hud-row' }, h('span', { class: 'hud-lbl' }, 'MP'), h('div', { class: 'hud-bar' }, meter('mp', m.mp, st.mp)), h('span', { class: 'hud-num' }, `${m.mp}/${st.mp}`)),
        h('div', { class: 'stat-chips' }, ['atk', 'def', 'mag', 'spd'].map((k) => h('span', {}, h('b', {}, k.toUpperCase()), ' ' + st[k]))),
        h('div', { class: 'hero-skills' }, c.skills.map((sk) => h('span', { title: SKILLS[sk].text }, SKILLS[sk].name))),
        h('button', { class: 'btn quiet wide', disabled: m.id === 'san', onclick: () => toggle(m.id) }, m.id === 'san' ? 'Always in the party' : on ? 'Remove from party' : 'Add to party'));
    })),
    h('h3', {}, 'Items'),
    h('p', { class: 'muted' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(', ') || 'None')
  ];
}
