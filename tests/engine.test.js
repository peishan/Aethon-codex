import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, act, settle, physicalDamage } from '../src/engine/battle.js';
import { newMember, gainXp, xpForNext } from '../src/engine/progress.js';
import { makeRng } from '../src/engine/rng.js';
import { CHARACTERS, SKILLS, ENEMIES } from '../src/data/characters.js';

test('every character has valid skills and every skill is well formed', () => {
  for (const c of Object.values(CHARACTERS)) for (const s of c.skills) assert.ok(SKILLS[s], `${c.id} -> ${s}`);
  for (const s of Object.values(SKILLS)) { assert.ok(s.cost > 0); assert.ok(['enemy', 'ally'].includes(s.target)); }
});

test('rng is deterministic per seed', () => {
  const a = makeRng(7), b = makeRng(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('leveling consumes xp and raises stats', () => {
  const m = newMember('san');
  const hp = m.stats.hp;
  assert.equal(gainXp(m, xpForNext(1)), 1);
  assert.equal(m.level, 2);
  assert.ok(m.stats.hp > hp);
  assert.equal(m.xp, 0);
});

test('a strong party beats a wisp and rewards are paid', () => {
  const san = newMember('san'), joel = newMember('joel');
  const b = createBattle([san, joel], ['static_wisp'], makeRng(1));
  for (let i = 0; i < 60 && !b.over; i++) {
    const target = b.enemies.find((e) => e.hp > 0);
    assert.ok(act(b, { type: 'attack', target }));
  }
  assert.ok(b.over && b.won);
  const r = settle(b);
  assert.deepEqual(r, { xp: ENEMIES.static_wisp.xp, gold: ENEMIES.static_wisp.gold });
  assert.ok(san.hp >= 1);
});

test('actions are validated', () => {
  const san = newMember('san');
  const b = createBattle([san], ['static_wisp'], makeRng(2));
  const enemy = b.enemies[0];
  assert.equal(act(b, { type: 'attack', target: b.party[0] }), false, 'cannot attack an ally');
  assert.equal(act(b, { type: 'skill', skill: 'power_strike', target: enemy }), false, 'not San\'s skill');
  b.current.mp = 0;
  assert.equal(act(b, { type: 'skill', skill: 'firebolt', target: enemy }), false, 'not enough MP');
  assert.equal(act(b, { type: 'skill', skill: 'mend_memory', target: enemy }), false, 'heal needs an ally');
});

test('skills spend MP; heals do not overheal', () => {
  const san = newMember('san'), joel = newMember('joel');
  const b = createBattle([san, joel], ['static_wisp'], makeRng(3));
  const caster = b.current;
  if (caster.side !== 'party') return;
  const heal = CHARACTERS[caster.id].skills.find((s) => SKILLS[s].kind === 'heal');
  if (!heal) return;
  const mp = caster.mp;
  assert.ok(act(b, { type: 'skill', skill: heal, target: b.party[0] }));
  assert.equal(caster.mp, mp - SKILLS[heal].cost);
  assert.ok(b.party.every((p) => p.hp <= p.stats.hp));
});

test('guarding halves damage', () => {
  const rng = () => 0.5;
  const att = { stats: { atk: 60 }, atkBonus: 0 };
  const open = physicalDamage(att, { stats: { def: 20 }, guard: 0, weak: 0 }, rng);
  const guarded = physicalDamage(att, { stats: { def: 20 }, guard: 1, weak: 0 }, rng);
  assert.ok(guarded <= Math.ceil(open / 2) + 1 && guarded < open);
});

test('a lone weak fighter can lose, and losing ends the battle', () => {
  const m = newMember('eliz');
  m.hp = 1;
  const b = createBattle([m], ['hollow_sentry', 'hollow_sentry'], makeRng(5));
  for (let i = 0; i < 40 && !b.over; i++) act(b, { type: 'guard' });
  assert.ok(b.over && !b.won);
  assert.deepEqual(settle(b), { xp: 0, gold: 0 });
  assert.ok(m.hp >= 1, 'defeated members are never left at 0');
});
