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
    h('div', { class: 'cards' }, state.party.map((m) => {
      const c = CHARACTERS[m.id], st = statsAt(m.id, lvl), on = state.active.includes(m.id);
      return h('section', { class: 'card' + (on ? ' on' : '') },
        art(c.portrait, `${c.name} portrait`, 'portrait'),
        h('h3', {}, `${c.icon} ${c.name}`), h('div', { class: 'muted' }, c.role),
        h('div', { class: 'muted' }, `HP ${m.hp}/${st.hp}`), meter('hp', m.hp, st.hp),
        h('div', { class: 'muted' }, `MP ${m.mp}/${st.mp}`), meter('mp', m.mp, st.mp),
        h('dl', { class: 'stats' }, ['atk', 'def', 'mag', 'spd'].map((k) => h('div', {}, h('dt', {}, k.toUpperCase()), h('dd', {}, st[k])))),
        h('p', { class: 'muted' }, c.skills.map((s) => SKILLS[s].name).join(' · ')),
        h('button', { class: 'btn quiet', disabled: m.id === 'san', onclick: () => toggle(m.id) }, m.id === 'san' ? 'Always in the party' : on ? 'Remove from battle party' : 'Add to battle party'));
    })),
    h('h3', {}, 'Items'),
    h('p', { class: 'muted' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(', ') || 'None')
  ];
}
