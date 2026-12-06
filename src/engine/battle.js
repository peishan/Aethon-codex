// Turn-based battle rules. No DOM in here: the UI drives it through step()/act() and reads state.
import { CHARACTERS, SKILLS, ITEMS, ENEMIES } from '../data/characters.js';

export function createBattle(members, enemyIds, rng) {
  const party = members.map((m) => ({
    side: 'party', id: m.id, name: CHARACTERS[m.id].name, icon: CHARACTERS[m.id].icon, ref: m,
    stats: { ...m.stats }, hp: m.hp, mp: m.mp, guard: 0, atkBonus: 0, weak: 0
  }));
  const enemies = enemyIds.map((eid, i) => {
    const e = ENEMIES[eid];
    return { side: 'enemy', id: eid + '#' + i, name: e.name, icon: e.icon, def: e,
      stats: { hp: e.hp, mp: 0, atk: e.atk, def: e.def, mag: e.mag, spd: e.spd }, hp: e.hp, mp: 0, guard: 0, atkBonus: 0, weak: 0 };
  });
  const b = { party, enemies, rng, log: [], round: 0, queue: [], current: null, over: false, won: false };
  startRound(b);
  return b;
}

const alive = (xs) => xs.filter((x) => x.hp > 0);

function startRound(b) {
  b.round += 1;
  b.queue = alive([...b.party, ...b.enemies]).sort((a, c) => c.stats.spd - a.stats.spd);
  advance(b);
}

// Moves b.current to the next living combatant; enemies are resolved automatically.
export function advance(b) {
  for (;;) {
    if (checkEnd(b)) return;
    if (!b.queue.length) { startRound(b); return; }
    const next = b.queue.shift();
    if (next.hp <= 0) continue;
    b.current = next;
    next.guard = 0;
    if (next.side === 'enemy') { enemyTurn(b, next); continue; }
    return;
  }
}

function checkEnd(b) {
  if (!alive(b.enemies).length) { b.over = true; b.won = true; b.current = null; b.log.push('Victory.'); return true; }
  if (!alive(b.party).length) { b.over = true; b.won = false; b.current = null; b.log.push('The party falls.'); return true; }
  return false;
}

export function physicalDamage(att, def, rng, power = 1) {
  const base = (att.stats.atk + att.atkBonus) * power - def.stats.def * 0.5;
  const roll = 0.9 + rng() * 0.2;
  const d = Math.max(1, Math.round(base * roll * (def.guard ? 0.5 : 1) * (def.weak ? 1.25 : 1)));
  return d;
}
function magicDamage(att, def, rng, power) {
  const base = att.stats.mag * power - def.stats.def * 0.33;
  const roll = 0.9 + rng() * 0.2;
  return Math.max(1, Math.round(base * roll * (def.guard ? 0.5 : 1) * (def.weak ? 1.25 : 1)));
}

function hit(b, target, dmg, who, verb) {
  target.hp = Math.max(0, target.hp - dmg);
  b.log.push(`${who.name} ${verb} ${target.name} for ${dmg}.` + (target.hp === 0 ? ` ${target.name} is down.` : ''));
}

function enemyTurn(b, e) {
  const targets = alive(b.party);
  if (!targets.length) return;
  // prefers the weakest-defended target, with a little randomness
  targets.sort((x, y) => x.stats.def - y.stats.def);
  const t = b.rng() < 0.6 ? targets[0] : targets[Math.floor(b.rng() * targets.length)];
  hit(b, t, physicalDamage(e, t, b.rng), e, 'strikes');
}

// action: {type:'attack'|'guard'|'skill'|'item', target?: combatant, skill?: id, item?: id}
// Returns false (and does nothing) if the action is not allowed.
export function act(b, action) {
  const a = b.current;
  if (!a || b.over || a.side !== 'party') return false;
  const rng = b.rng;
  switch (action.type) {
    case 'attack': {
      const t = action.target;
      if (!t || t.side !== 'enemy' || t.hp <= 0) return false;
      hit(b, t, physicalDamage(a, t, rng), a, 'attacks');
      break;
    }
    case 'guard':
      a.guard = 1; b.log.push(`${a.name} braces.`);
      break;
    case 'skill': {
      const s = SKILLS[action.skill];
      if (!s || !CHARACTERS[a.id].skills.includes(action.skill) || a.mp < s.cost) return false;
      const t = action.target;
      if (!t || t.hp <= 0 || (s.target === 'enemy') !== (t.side === 'enemy')) return false;
      a.mp -= s.cost;
      if (s.kind === 'damage') {
        const finisher = action.skill === 'sneak_attack' && t.hp < t.stats.hp * 0.5 ? 1.4 : 1;
        const d = s.stat === 'mag' ? magicDamage(a, t, rng, s.power * finisher) : physicalDamage(a, t, rng, s.power * finisher);
        hit(b, t, d, a, `uses ${s.name} on`);
      } else if (s.kind === 'weaken') {
        hit(b, t, magicDamage(a, t, rng, s.power), a, `uses ${s.name} on`);
        t.weak = 1; b.log.push(`${t.name} is exposed.`);
      } else if (s.kind === 'heal') {
        const amt = Math.round(a.stats[s.stat] * s.power * (0.9 + rng() * 0.2));
        const before = t.hp; t.hp = Math.min(t.stats.hp, t.hp + amt);
        b.log.push(`${a.name} uses ${s.name}: ${t.name} recovers ${t.hp - before} HP.`);
      } else if (s.kind === 'guard') {
        t.guard = 1; b.log.push(`${a.name} uses ${s.name}: ${t.name} is guarded.`);
      } else if (s.kind === 'boost') {
        t.atkBonus += 10; b.log.push(`${a.name} uses ${s.name}: ${t.name} grows stronger.`);
      }
      break;
    }
    case 'item': {
      const it = ITEMS[action.item]; const t = action.target;
      if (!it || !t || t.side !== 'party' || t.hp <= 0 || !action.consume || !action.consume(it.id)) return false;
      if (it.heal) t.hp = Math.min(t.stats.hp, t.hp + it.heal);
      if (it.mp) t.mp = Math.min(t.stats.mp, t.mp + it.mp);
      b.log.push(`${a.name} uses ${it.name} on ${t.name}.`);
      break;
    }
    default: return false;
  }
  advance(b);
  return true;
}

// Writes surviving HP/MP back to the saved members and totals the rewards for a win.
export function settle(b) {
  for (const p of b.party) { p.ref.hp = Math.max(1, p.hp); p.ref.mp = p.mp; }
  if (!b.won) return { xp: 0, gold: 0 };
  return b.enemies.reduce((r, e) => ({ xp: r.xp + e.def.xp, gold: r.gold + e.def.gold }), { xp: 0, gold: 0 });
}
