import { h, meter, art } from './dom.js';
import { level } from '../state.js';
import { CHARACTERS, SKILLS, ITEMS } from '../data/characters.js';
import { createBattle, act, auto, settle } from '../engine/battle.js';
import { makeRng } from '../engine/rng.js';
import { addXp } from '../engine/progress.js';
import { recordBattle, completeQuest, rest } from '../engine/quests.js';

// ctx: { kind:'hunt', zone, enemies } | { kind:'boss', entry, enemies }
export function beginBattle(app, ctx) {
  const lvl = level(app.state);
  const members = app.state.active.map((id) => { const m = app.state.party.find((p) => p.id === id); return { id, level: lvl, hp: m.hp, mp: m.mp }; });
  app.battle = { ctx, b: createBattle(members, ctx.enemies, makeRng()), pick: null, autoOn: false, reward: null, rewardLines: [] };
  app.go('battle');
}

function applyResult(app) {
  const bt = app.battle, { state } = app;
  const r = settle(bt.b);
  for (const p of bt.b.party) { const m = state.party.find((x) => x.id === p.id); m.hp = p.ref.hp; m.mp = p.ref.mp; }
  bt.reward = r;
  if (!bt.b.won) return;
  const lines = [];
  const drops = Math.random() < 0.3 ? 'tonic' : null;
  const before = level(state);
  if (bt.ctx.kind === 'hunt') {
    addXp(state, r.xp); state.gold += r.gold;
    lines.push(`+${r.xp} XP · +${r.gold} gold`);
    if (drops) { state.inventory[drops] = (state.inventory[drops] || 0) + 1; lines.push('Found a Tonic.'); }
  }
  recordBattle(state, { zone: bt.ctx.zone?.id, enemies: bt.b.enemies.map((e) => ({ kind: e.def.kind })), gold: r.gold });
  if (bt.ctx.kind === 'boss') {
    bt.questResult = completeQuest(state, bt.ctx.entry);
    lines.push(`Quest complete: ${bt.ctx.entry.title}`, `+${bt.questResult.xp} XP · +${bt.questResult.gold} gold`);
    for (const id of bt.questResult.joined) lines.push(`${CHARACTERS[id].name} has joined your party.`);
  }
  if (level(state) > before) lines.push(`Level up! You are now level ${level(state)}.`);
  bt.rewardLines = lines;
  app.persist(true);
}

export function renderBattle(app) {
  const bt = app.battle;
  if (!bt) { app.go('status'); return []; }
  const b = bt.b, cur = b.current, { state } = app;
  if (b.over && !bt.reward) applyResult(app);

  const redraw = () => app.render();
  const choose = (target) => {
    const action = { ...bt.pick, target };
    if (action.type === 'item') action.consume = (id) => { if ((state.inventory[id] || 0) < 1) return false; state.inventory[id]--; return true; };
    const ok = act(b, action);
    bt.pick = null;
    if (!ok) app.toast('That cannot be done right now.');
    redraw();
  };
  const setPick = (p) => { bt.pick = p; redraw(); };
  const needs = (side) => bt.pick && ((bt.pick.need === 'enemy' && side === 'enemy') || (bt.pick.need === 'ally' && side === 'party'));

  const unit = (u) => {
    const clickable = needs(u.side) && u.hp > 0;
    const cls = 'unit' + (u === cur ? ' active' : '') + (u.hp <= 0 ? ' down' : '');
    const bossArt = u.side === 'enemy' && u.def.art ? art(u.def.art, '', 'unit-art') : null;
    const inner = [bossArt, h('strong', {}, `${u.icon} ${u.name}`),
      h('div', { class: 'muted' }, `HP ${u.hp}/${u.stats.hp}` + (u.side === 'party' ? ` · MP ${u.mp}/${u.stats.mp}` : ` · Lv ${u.def.level}`) + (u.guard ? ' · guarding' : '') + (u.weak ? ' · exposed' : '')),
      meter('hp', u.hp, u.stats.hp)];
    return clickable ? h('button', { class: cls, onclick: () => choose(u) }, inner) : h('div', { class: cls }, inner);
  };

  const controls = h('div', { class: 'stack' });
  if (b.over) {
    if (b.won) controls.append(h('div', { class: 'reward' }, ['Victory.', ...bt.rewardLines].map((l) => h('div', {}, l))));
    else controls.append(h('div', { class: 'reward' }, 'Defeated. Nobody is lost in Aethon: the party wakes at camp, fully rested.'));
    controls.append(h('button', { class: 'btn', onclick: () => {
      if (b.won) { app.battle = null; app.go(bt.ctx.kind === 'boss' ? 'status' : 'hunt'); }
      else { rest(state); app.persist(true); app.battle = null; app.go(bt.ctx.kind === 'boss' ? 'status' : 'hunt'); }
    } }, b.won ? 'Continue' : 'Back to camp'));
  } else if (bt.autoOn) {
    controls.append(h('p', { class: 'muted' }, 'Auto-battle is running.'), h('button', { class: 'btn quiet', onclick: () => { bt.autoOn = false; redraw(); } }, 'Take control'));
    setTimeout(() => { if (app.battle === bt && bt.autoOn && !b.over && app.view === 'battle') { auto(b); redraw(); } }, 450);
  } else if (bt.pick) {
    controls.append(h('p', { class: 'muted' }, 'Choose a target.'), h('button', { class: 'btn quiet', onclick: () => { bt.pick = null; redraw(); } }, 'Cancel'));
  } else if (cur) {
    controls.append(h('p', {}, `${cur.name}'s turn`),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => setPick({ need: 'enemy', type: 'attack' }) }, 'Attack'),
        h('button', { class: 'btn', onclick: () => { act(b, { type: 'guard' }); redraw(); } }, 'Guard'),
        h('button', { class: 'btn quiet', onclick: () => { bt.autoOn = true; redraw(); } }, 'Auto')),
      h('div', { class: 'row' }, CHARACTERS[cur.id].skills.map((s) => {
        const sk = SKILLS[s];
        return h('button', { class: 'btn', disabled: cur.mp < sk.cost, title: sk.text, onclick: () => setPick({ need: sk.target, type: 'skill', skill: s }) }, `${sk.name} (${sk.cost} MP)`);
      })),
      h('div', { class: 'row' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) =>
        h('button', { class: 'btn quiet', title: ITEMS[id].text, onclick: () => setPick({ need: 'ally', type: 'item', item: id }) }, `${ITEMS[id].name} ×${n}`))));
  }

  return [h('h2', {}, bt.ctx.kind === 'boss' ? `Boss: ${bt.ctx.entry.boss}` : bt.ctx.zone.name),
    h('div', { class: 'battle' },
      h('div', { class: 'side' }, b.enemies.map(unit)),
      h('div', { class: 'log', 'aria-live': 'polite' }, b.log.slice(-8).map((l) => h('p', {}, l))),
      h('div', { class: 'side' }, b.party.map(unit)), controls)];
}
