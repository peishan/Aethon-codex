// Turn-based battle rules. No DOM in here: the UI drives it through act()/auto() and reads the state.
// Party entries are {id, level, hp, mp}; enemies are objects from data/enemies.js.
import { CHARACTERS, SKILLS, ITEMS } from '../data/characters.js';
import { statsAt } from './progress.js';

export function createBattle(members, enemies, rng) {
  const party = members.map((m) => {
    const stats = statsAt(m.id, m.level, m.gear);
    return { side: 'party', id: m.id, name: CHARACTERS[m.id].name, icon: CHARACTERS[m.id].icon, ref: m,
      stats, hp: Math.min(m.hp, stats.hp), mp: Math.min(m.mp, stats.mp), guard: 0, atkBonus: 0, weak: 0 };
  });
  const foes = enemies.map((e, i) => ({ side: 'enemy', id: `${e.id}#${i}`, name: e.name, icon: e.icon, def: e,
    stats: { ...e.stats }, hp: e.stats.hp, mp: 0, guard: 0, atkBonus: 0, weak: 0, turns: 0 }));
  const b = { party, enemies: foes, rng, log: [], round: 0, queue: [], current: null, over: false, won: false };
  startRound(b);
  return b;
}

const alive = (xs) => xs.filter((x) => x.hp > 0);
// Eliz and Soel can never be reduced below 1 HP. They stay on their feet (and keep healing) but do not count towards keeping the party alive: once everyone else is down the fight is lost.
export const UNDYING = new Set(['eliz', 'soel']);
const spent = (x) => x.side === 'party' && UNDYING.has(x.id) && x.hp <= 1;

function startRound(b) {
  b.round += 1;
  b.queue = alive([...b.party, ...b.enemies]).sort((a, c) => c.stats.spd - a.stats.spd);
  advance(b);
}

// Moves b.current to the next living party member, resolving enemy turns on the way.
export function advance(b) {
  for (;;) {
    if (checkEnd(b)) return;
    if (!b.queue.length) { startRound(b); return; }
    const next = b.queue.shift();
    if (next.hp <= 0) continue;
    b.current = next;
    next.guard = 0;
    if (next.side === 'enemy') { enemyTurn(b, next); continue; }
    next.mp = Math.min(next.stats.mp, next.mp + Math.max(1, Math.round(next.stats.mp * 0.04))); // small MP trickle each turn
    return;
  }
}

function checkEnd(b) {
  if (!alive(b.enemies).length) { b.over = true; b.won = true; b.current = null; b.log.push('Victory.'); return true; }
  if (!alive(b.party).filter((x) => !UNDYING.has(x.id)).length) { b.over = true; b.won = false; b.current = null; b.log.push('The party falls.'); return true; }
  return false;
}

const mitigate = (def) => 100 / (100 + def.stats.def);
function finish(def, raw, rng) {
  const roll = 0.9 + rng() * 0.2;
  return Math.max(1, Math.round(raw * roll * (def.guard ? 0.5 : 1) * (def.weak ? 1.25 : 1)));
}
export function physicalDamage(att, def, rng, power = 1) {
  return finish(def, (att.stats.atk + (att.atkBonus || 0)) * power * mitigate(def), rng);
}
function magicDamage(att, def, rng, power) {
  return finish(def, (att.stats.mag + (att.atkBonus || 0)) * power * mitigate(def), rng);
}

function hit(b, target, dmg, who, verb) {
  const floor = target.side === 'party' && UNDYING.has(target.id) ? 1 : 0;
  target.hp = Math.max(floor, target.hp - dmg);
  b.log.push(`${who.name} ${verb} ${target.name} for ${dmg}.` + (target.hp === 0 ? ` ${target.name} is down.` : floor && target.hp === 1 ? ` ${target.name} refuses to fall.` : ''));
}

function enemyTurn(b, e) {
  let targets = alive(b.party).filter((x) => !spent(x));
  if (!targets.length) targets = alive(b.party);
  if (!targets.length) return;
  e.turns += 1;
  // goes for the lowest-HP target about half the time, otherwise anyone
  targets.sort((x, y) => x.hp - y.hp);
  const t = b.rng() < 0.5 ? targets[0] : targets[Math.floor(b.rng() * targets.length)];
  const heavy = e.def.heavyEvery && e.turns % e.def.heavyEvery === 0;
  hit(b, t, physicalDamage(e, t, b.rng, heavy ? 1.7 : 1), e, heavy ? 'unleashes a heavy blow on' : 'strikes');
}

// action: {type:'attack'|'guard'|'skill'|'item', target?: combatant, skill?: id, item?: id, consume?: fn}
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
      b.log.push(`${a.name} spends ${s.cost} MP (${a.mp}/${a.stats.mp} left).`);
      if (s.kind === 'damage') {
        const finisher = action.skill === 'sneak_attack' && t.hp < t.stats.hp * 0.5 ? 1.4 : 1;
        const d = s.stat === 'mag' ? magicDamage(a, t, rng, s.power * finisher) : physicalDamage(a, t, rng, s.power * finisher);
        hit(b, t, d, a, `uses ${s.name} on`);
      } else if (s.kind === 'weaken') {
        hit(b, t, magicDamage(a, t, rng, s.power), a, `uses ${s.name} on`);
        t.weak = 1; b.log.push(`${t.name} is exposed.`);
      } else if (s.kind === 'heal') {
        const amt = Math.round(a.stats[s.stat] * s.power * 1.1 * (0.9 + rng() * 0.2));
        const before = t.hp; t.hp = Math.min(t.stats.hp, t.hp + amt);
        b.log.push(`${a.name} uses ${s.name}: ${t.name} recovers ${t.hp - before} HP.`);
      } else if (s.kind === 'guard') {
        t.guard = 1; b.log.push(`${a.name} uses ${s.name}: ${t.name} is guarded.`);
      } else if (s.kind === 'boost') {
        t.atkBonus += Math.round(t.stats.atk * 0.2); b.log.push(`${a.name} uses ${s.name}: ${t.name} grows stronger.`);
      }
      break;
    }
    case 'item': {
      const it = ITEMS[action.item]; const t = action.target;
      if (!it || !t || t.side !== 'party' || t.hp <= 0 || !action.consume || !action.consume(it.id)) return false;
      if (it.healPct) t.hp = Math.min(t.stats.hp, t.hp + Math.round(t.stats.hp * it.healPct));
      if (it.mpPct) t.mp = Math.min(t.stats.mp, t.mp + Math.round(t.stats.mp * it.mpPct));
      b.log.push(`${a.name} uses ${it.name} on ${t.name}.`);
      break;
    }
    default: return false;
  }
  advance(b);
  return true;
}

// Picks a sensible action for the current party member. Used by "Auto" and by the balance tests.
export function autoAction(b) {
  const a = b.current;
  const foes = alive(b.enemies).sort((x, y) => x.hp - y.hp);
  const hurt = alive(b.party).filter((p) => p.hp < p.stats.hp * 0.45).sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp);
  const skills = CHARACTERS[a.id].skills.map((id) => ({ id, ...SKILLS[id] })).filter((s) => a.mp >= s.cost);
  const heal = skills.find((s) => s.kind === 'heal');
  if (hurt.length && heal) return { type: 'skill', skill: heal.id, target: hurt[0] };
  const guardSk = skills.find((s) => s.kind === 'guard');
  if (hurt.length && guardSk) return { type: 'skill', skill: guardSk.id, target: hurt[0] };
  const boost = skills.find((s) => s.kind === 'boost');
  if (boost && b.round <= 2) {
    const strongest = alive(b.party).sort((x, y) => y.stats.atk - x.stats.atk)[0];
    if (!strongest.atkBonus) return { type: 'skill', skill: boost.id, target: strongest };
  }
  const dmg = skills.filter((s) => s.kind === 'damage' || s.kind === 'weaken').sort((x, y) => y.power - x.power)[0];
  const target = foes[0];
  if (dmg && (a.mp > dmg.cost * 1.5 || foes.some((f) => f.def.kind === 'boss'))) return { type: 'skill', skill: dmg.id, target };
  return { type: 'attack', target };
}
export function auto(b) { return act(b, autoAction(b)); }

// Writes surviving HP/MP back to the saved members and totals the rewards for a win.
export function settle(b) {
  for (const p of b.party) { p.ref.hp = Math.max(1, p.hp); p.ref.mp = p.mp; }
  if (!b.won) return { xp: 0, gold: 0 };
  return b.enemies.reduce((r, e) => ({ xp: r.xp + e.def.xp, gold: r.gold + e.def.gold }), { xp: 0, gold: 0 });
}
