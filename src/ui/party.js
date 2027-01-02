import { h, meter, art } from './dom.js';
import { level, MAX_ACTIVE, isCore, slotsUsed } from '../state.js';
import { CHARACTERS, SKILLS, ITEMS } from '../data/characters.js';
import { statsAt } from '../engine/progress.js';
import { GEAR, SLOTS, bonusText } from '../data/gear.js';
import { equip, free, ensureGear } from '../engine/gear.js';

export function renderParty(app) {
  const { state } = app;
  const lvl = level(state);
  ensureGear(state);
  const setGear = (m, slot, id) => {
    if (!equip(state, m.id, slot, id || null)) { app.toast('That item is already on someone else.'); return app.render(); }
    const st = statsAt(m.id, lvl, m.gear); m.hp = Math.min(m.hp, st.hp); m.mp = Math.min(m.mp, st.mp);
    app.persist(true); app.render();
  };
  const gearRow = (m, slot) => {
    const cur = m.gear[slot];
    const opts = Object.values(GEAR).filter((g) => g.slot === slot && (g.id === cur || free(state, g.id) > 0));
    return h('label', { class: 'gear-row' }, h('span', {}, SLOTS[slot]),
      h('select', { 'aria-label': `${CHARACTERS[m.id].name} ${SLOTS[slot]}`, onchange: (e) => setGear(m, slot, e.target.value) },
        h('option', { value: '' }, '— none —'), opts.map((g) => h('option', { value: g.id, selected: g.id === cur }, `${g.name} (${bonusText(g.bonus)})`))));
  };
  const toggle = (id) => {
    const on = state.active.includes(id);
    if (isCore(id)) return;
    if (on) state.active = state.active.filter((x) => x !== id);
    else if (slotsUsed(state) < MAX_ACTIVE) state.active.push(id);
    else { app.toast(`Only ${MAX_ACTIVE} companions can join the fight. Remove one first.`); return; }
    app.persist(true); app.render();
  };
  return [
    h('h2', {}, 'Party'),
    h('p', { class: 'muted' }, `Level ${lvl}. San, Soel and Joel always fight with you. Choose up to ${MAX_ACTIVE} companions (${slotsUsed(state)}/${MAX_ACTIVE}).`),
    h('div', { class: 'strip-label' }, 'Always in the fight'),
    h('div', { class: 'party-strip core' }, state.active.filter(isCore).map((id) => h('div', { class: 'slot' }, art(CHARACTERS[id].portrait, CHARACTERS[id].name, 'slot-img'), h('span', {}, CHARACTERS[id].name)))),
    h('div', { class: 'strip-label' }, `Companion slots ${slotsUsed(state)}/${MAX_ACTIVE}`),
    h('div', { class: 'party-strip' }, Array.from({ length: MAX_ACTIVE }, (_, k) => {
      const id = state.active.filter((x) => !isCore(x))[k], c = id && CHARACTERS[id];
      return h('div', { class: 'slot' + (c ? '' : ' empty') }, c ? art(c.portrait, c.name, 'slot-img') : h('div', { class: 'slot-img slot-plus' }, '+'), h('span', {}, c ? c.name : 'Empty'));
    })),
    h('div', { class: 'party-grid' }, state.party.map((m) => {
      const c = CHARACTERS[m.id], st = statsAt(m.id, lvl, m.gear), on = state.active.includes(m.id);
      return h('section', { class: 'hero' + (on ? ' on' : '') },
        on ? h('span', { class: 'hero-badge' }, isCore(m.id) ? 'Core' : 'In the fight') : null,
        h('div', { class: 'hero-face' }, art(c.portrait, `${c.name} portrait`, 'hero-img')),
        h('h3', {}, c.name), h('div', { class: 'hero-tags' }, h('span', { class: 'chip role' }, c.role), h('span', { class: 'chip lv' }, `Lv.${lvl}`)),
        h('div', { class: 'hud-row' }, h('span', { class: 'hud-lbl' }, 'HP'), h('div', { class: 'hud-bar' }, meter('hp', m.hp, st.hp)), h('span', { class: 'hud-num' }, `${m.hp}/${st.hp}`)),
        h('div', { class: 'hud-row' }, h('span', { class: 'hud-lbl' }, 'MP'), h('div', { class: 'hud-bar' }, meter('mp', m.mp, st.mp)), h('span', { class: 'hud-num' }, `${m.mp}/${st.mp}`)),
        h('div', { class: 'stat-chips' }, ['atk', 'def', 'mag', 'spd'].map((k) => h('span', {}, h('b', {}, k.toUpperCase()), ' ' + st[k]))),
        h('div', { class: 'gear' }, ['weapon', 'armor', 'charm'].map((sl) => gearRow(m, sl))),
        h('div', { class: 'hero-skills' }, c.skills.map((sk) => h('span', { title: SKILLS[sk].text }, SKILLS[sk].name))),
        h('button', { class: 'btn quiet wide', disabled: isCore(m.id), onclick: () => toggle(m.id) }, isCore(m.id) ? 'Always in the fight' : on ? 'Remove from party' : 'Add to party'));
    })),
    h('h3', {}, 'Items'),
    h('p', { class: 'muted' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(', ') || 'None')
  ];
}
