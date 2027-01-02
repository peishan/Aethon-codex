import { h, meter, art } from './dom.js';
import { level } from '../state.js';
import { CHARACTERS, SKILLS, ITEMS } from '../data/characters.js';
import { createBattle, act, auto, settle } from '../engine/battle.js';
import { makeRng } from '../engine/rng.js';
import { addXp, statsAt } from '../engine/progress.js';
import { recordBattle, completeQuest, rest } from '../engine/quests.js';

// ctx: { kind:'hunt', zone, enemies } | { kind:'boss', entry, enemies }
export function beginBattle(app, ctx) {
  const lvl = level(app.state);
  const members = app.state.active.map((id) => { const m = app.state.party.find((p) => p.id === id); return { id, level: lvl, hp: m.hp, mp: m.mp, gear: m.gear }; });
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
  if (level(state) > before) {
    lines.push(`Level up! You are now level ${level(state)}.`);
    for (const p of bt.b.party) p.stats = statsAt(p.id, level(state), p.ref.gear); // the cards show the new maximums
  }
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

  const tags = (u) => [u.guard ? 'Guarding' : null, u.weak ? 'Exposed' : null].filter(Boolean).map((t) => h('span', { class: 'tag' }, t));
  // enemies: art card with name, level and HP; party: portrait chip with HP and MP
  const foe = (u) => {
    const clickable = needs(u.side) && u.hp > 0;
    const inner = [
      h('div', { class: 'foe-art' }, u.def.art ? art(u.def.art, '', 'foe-img') : null, h('span', { class: 'foe-icon' }, u.icon)),
      h('div', { class: 'foe-info' }, h('div', { class: 'foe-name' }, u.name, h('span', { class: 'chip lv' }, `Lv ${u.def.level}`), u.def.kind === 'boss' ? h('span', { class: 'chip boss' }, 'BOSS') : null),
        meter('hp', u.hp, u.stats.hp), h('div', { class: 'hud-num' }, `${u.hp} / ${u.stats.hp}`), ...tags(u))];
    const cls = 'foe-card' + (u.hp <= 0 ? ' down' : '') + (clickable ? ' targetable' : '') + (u.def.kind === 'boss' ? ' is-boss' : '');
    return clickable ? h('button', { class: cls, onclick: () => choose(u) }, inner) : h('div', { class: cls }, inner);
  };
  const hero = (u) => {
    const clickable = needs(u.side) && u.hp > 0;
    const c = CHARACTERS[u.id];
    const inner = [h('div', { class: 'ally-face' }, art(c.portrait, u.name, 'ally-img')), h('div', { class: 'ally-name' }, u.name),
      meter('hp', u.hp, u.stats.hp), meter('mp', u.mp, u.stats.mp), h('div', { class: 'hud-num' }, `${u.hp}/${u.stats.hp}`), ...tags(u)];
    const cls = 'ally' + (u === cur ? ' active' : '') + (u.hp <= 0 ? ' down' : '') + (clickable ? ' targetable' : '');
    return clickable ? h('button', { class: cls, onclick: () => choose(u) }, inner) : h('div', { class: cls }, inner);
  };

  const controls = h('div', { class: 'actions' });
  if (b.over) {
    const goOn = h('button', { class: 'btn wide', onclick: () => {
      if (b.won) { app.battle = null; app.go(bt.ctx.kind === 'boss' ? 'status' : 'hunt'); }
      else { rest(state); app.persist(true); app.battle = null; app.go(bt.ctx.kind === 'boss' ? 'status' : 'hunt'); }
    } }, b.won ? 'Continue' : 'Back to camp');
    controls.append(goOn);
    if (b.won) controls.append(h('div', { class: 'reward' }, ['Victory.', ...bt.rewardLines].map((l) => h('div', {}, l))));
    else controls.append(h('div', { class: 'reward' }, 'Defeated. Nobody is lost in Aethon: the party wakes at camp, fully rested.'));
  } else if (bt.autoOn) {
    controls.append(h('p', { class: 'muted' }, 'Auto-battle is running.'), h('button', { class: 'btn quiet', onclick: () => { bt.autoOn = false; redraw(); } }, 'Take control'));
    setTimeout(() => { if (app.battle === bt && bt.autoOn && !b.over && app.view === 'battle') { auto(b); redraw(); } }, 450);
  } else if (bt.pick) {
    controls.append(h('p', { class: 'muted' }, 'Choose a target.'), h('button', { class: 'btn quiet', onclick: () => { bt.pick = null; redraw(); } }, 'Cancel'));
  } else if (cur) {
    controls.append(h('div', { class: 'turn' }, `${cur.name}'s turn`),
      h('div', { class: 'act-grid' },
        h('button', { class: 'act attack', onclick: () => setPick({ need: 'enemy', type: 'attack' }) }, '⚔️ Attack'),
        h('button', { class: 'act guard', onclick: () => { act(b, { type: 'guard' }); redraw(); } }, '🛡️ Guard'),
        h('button', { class: 'act auto', onclick: () => { bt.autoOn = true; redraw(); } }, 'Auto')),
      h('div', { class: 'act-grid skills' }, CHARACTERS[cur.id].skills.map((s) => {
        const sk = SKILLS[s];
        return h('button', { class: 'act skill', disabled: cur.mp < sk.cost, title: sk.text, onclick: () => setPick({ need: sk.target, type: 'skill', skill: s }) },
          h('span', {}, sk.name), h('small', {}, `${sk.cost} MP`));
      })),
      h('div', { class: 'act-grid items' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) =>
        h('button', { class: 'act item', title: ITEMS[id].text, onclick: () => setPick({ need: 'ally', type: 'item', item: id }) }, `🧪 ${ITEMS[id].name} ×${n}`))));
  }

  const backdrop = bt.ctx.kind === 'boss' ? bt.ctx.enemies[0].art : bt.ctx.zone.art;
  const zoneArt = bt.ctx.kind === 'boss' ? null : bt.ctx.zone.art;
  return [h('div', { class: 'arena' },
    h('div', { class: 'arena-bg', style: `background-image:linear-gradient(rgba(7,20,31,.55),#07141f 92%),url(${zoneArt || backdrop})` }),
    h('div', { class: 'arena-title' }, h('h2', {}, bt.ctx.kind === 'boss' ? bt.ctx.entry.boss : bt.ctx.zone.name),
      h('span', { class: 'chip role' }, bt.ctx.kind === 'boss' ? 'Boss fight' : 'Hunt')),
    h('div', { class: 'foes' }, b.enemies.map(foe)),
    h('div', { class: 'log', 'aria-live': 'polite' }, b.log.slice(-6).map((l) => h('p', {}, l))),
    b.over ? controls : null,
    h('div', { class: 'allies' }, b.party.map(hero)),
    b.over ? null : controls)];
}
