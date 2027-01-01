import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, act, auto, settle, physicalDamage } from '../src/engine/battle.js';
import { newMember, statsAt, addXp, levelFromXp, xpToReach } from '../src/engine/progress.js';
import { makeRng } from '../src/engine/rng.js';
import { CHARACTERS, SKILLS, ITEMS } from '../src/data/characters.js';
import { makeEnemy, zoneEncounter, ZONES, bossFor, bossArtKey } from '../src/data/enemies.js';
import { newGame } from '../src/state.js';

const member = (id, level = 5) => { const st = statsAt(id, level); return { id, level, hp: st.hp, mp: st.mp }; };
const wisp = (level = 3, kind = 'minion') => makeEnemy({ id: 'wisp', name: 'Wisp', level, kind });

test('every character has valid skills and every skill is well formed', () => {
  for (const c of Object.values(CHARACTERS)) for (const s of c.skills) assert.ok(SKILLS[s], `${c.id} -> ${s}`);
  for (const s of Object.values(SKILLS)) { assert.ok(s.cost > 0); assert.ok(['enemy', 'ally'].includes(s.target)); }
});

test('rng is deterministic per seed', () => {
  const a = makeRng(7), b = makeRng(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('level curve is monotonic and round-trips', () => {
  for (let l = 1; l < 98; l++) assert.ok(xpToReach(l + 1) > xpToReach(l));
  for (const l of [1, 2, 10, 30, 60]) assert.equal(levelFromXp(xpToReach(l)), l);
  assert.equal(levelFromXp(xpToReach(10) - 1), 9);
});

test('gaining a level raises stats and heals partway', () => {
  const s = newGame();
  s.party[0].hp = 10;
  const gained = addXp(s, xpToReach(3));
  assert.equal(gained, 2);
  assert.ok(statsAt('san', 3).hp > statsAt('san', 1).hp);
  assert.ok(s.party[0].hp > 10 && s.party[0].hp <= statsAt('san', 3).hp);
});

test('a party beats a weak enemy and rewards are paid', () => {
  const b = createBattle([member('san'), member('joel')], [wisp()], makeRng(1));
  for (let i = 0; i < 60 && !b.over; i++) assert.ok(act(b, { type: 'attack', target: b.enemies.find((e) => e.hp > 0) }));
  assert.ok(b.over && b.won);
  const r = settle(b);
  assert.deepEqual(r, { xp: wisp().xp, gold: wisp().gold });
  assert.ok(b.party.every((p) => p.ref.hp >= 1));
});

test('actions are validated', () => {
  const b = createBattle([member('san')], [wisp()], makeRng(2));
  const enemy = b.enemies[0];
  assert.equal(act(b, { type: 'attack', target: b.party[0] }), false, 'cannot attack an ally');
  assert.equal(act(b, { type: 'skill', skill: 'power_strike', target: enemy }), false, "not San's skill");
  assert.equal(act(b, { type: 'skill', skill: 'mend_memory', target: enemy }), false, 'heal needs an ally');
  b.current.mp = 0;
  assert.equal(act(b, { type: 'skill', skill: 'firebolt', target: enemy }), false, 'not enough MP');
});

test('skills spend MP and heals never overheal', () => {
  const b = createBattle([member('eliz'), member('joel')], [wisp()], makeRng(3));
  const caster = b.party.find((p) => p === b.current) || b.current;
  const heal = CHARACTERS[caster.id].skills.find((s) => SKILLS[s].kind === 'heal');
  if (!heal) return;
  const mp = caster.mp;
  assert.ok(act(b, { type: 'skill', skill: heal, target: b.party[0] }));
  assert.ok(caster.mp <= mp - SKILLS[heal].cost + Math.round(caster.stats.mp * 0.04) + 1);
  assert.ok(b.party.every((p) => p.hp <= p.stats.hp));
});

test('items scale with the target and are consumed through the callback', () => {
  const weak = wisp(20); weak.stats.atk = 1; // so the enemy's reply barely scratches
  const b = createBattle([member('san', 20)], [weak], makeRng(4));
  const t = b.party[0]; t.hp = 1;
  let used = 0;
  assert.ok(act(b, { type: 'item', item: 'tonic', target: t, consume: () => { used++; return true; } }));
  assert.equal(used, 1);
  assert.ok(t.hp >= Math.round(t.stats.hp * ITEMS.tonic.healPct) - 2);
  const b2 = createBattle([member('san')], [wisp()], makeRng(4));
  assert.equal(act(b2, { type: 'item', item: 'tonic', target: b2.party[0], consume: () => false }), false, 'no item, no effect');
});

test('guarding reduces damage', () => {
  const rng = () => 0.5;
  const att = { stats: { atk: 80 }, atkBonus: 0 };
  const open = physicalDamage(att, { stats: { def: 40 }, guard: 0, weak: 0 }, rng);
  const guarded = physicalDamage(att, { stats: { def: 40 }, guard: 1, weak: 0 }, rng);
  assert.ok(guarded < open);
});

test('a weak party can lose; losing ends the battle and nobody is left at 0 HP', () => {
  const m = member('eliz', 1); m.hp = 1;
  const b = createBattle([m], [wisp(30, 'boss')], makeRng(5));
  for (let i = 0; i < 40 && !b.over; i++) act(b, { type: 'guard' });
  assert.ok(b.over && !b.won);
  assert.deepEqual(settle(b), { xp: 0, gold: 0 });
  assert.ok(m.hp >= 1);
});

test('auto-battle finishes fights', () => {
  const b = createBattle([member('san'), member('joel'), member('eliz')], [wisp(5), wisp(5)], makeRng(6));
  for (let i = 0; i < 200 && !b.over; i++) assert.ok(auto(b));
  assert.ok(b.over);
});

test('encounters stay inside the zone and bosses are tougher than elites', () => {
  const rng = makeRng(9);
  for (const z of ZONES) for (let i = 0; i < 30; i++) {
    const es = zoneEncounter(z, z.min, rng);
    assert.ok(es.length >= 1 && es.length <= 3);
    for (const e of es) assert.ok(e.level >= z.min && e.level <= z.max + 1, `${z.id} level ${e.level}`);
  }
  const elite = wisp(20, 'elite'), boss = wisp(20, 'boss');
  assert.ok(boss.stats.hp > elite.stats.hp && elite.stats.hp > wisp(20).stats.hp);
  assert.ok(boss.heavyEvery > 0);
});

test('boss art keys match the art file names', () => {
  assert.equal(bossArtKey('Skarrowyn, the Split Horizon'), 'skarrowyn');
  assert.equal(bossArtKey('The Foreman'), 'theforeman');
  assert.equal(bossArtKey('Robin C.'), 'robin');
  assert.equal(bossFor({ boss: 'Frost Queen', level: 18 }).art, 'assets/bosses/frostqueen.jpg');
});

test('Eliz and Soel are never reduced below 1 HP and do not keep a lost party alive', () => {
  const strong = makeEnemy({ id: 'brute', name: 'Brute', level: 60, kind: 'boss' });
  const b = createBattle([member('eliz', 3), member('soel', 3), member('san', 3)], [strong], makeRng(4));
  for (let i = 0; i < 60 && !b.over; i++) auto(b);
  for (const p of b.party.filter((x) => x.id === 'eliz' || x.id === 'soel')) assert.ok(p.hp >= 1, `${p.id} hp ${p.hp}`);
  assert.ok(b.over && !b.won, 'the party falls once the others are down');
  settle(b);
  assert.ok(b.party.every((p) => p.ref.hp >= 1));
});
