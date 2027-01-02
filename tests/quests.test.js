import test from 'node:test';
import assert from 'node:assert/strict';
import { mainQuestStatus, currentQuestIndex, completeQuest, questReward, refreshBounties, recordBattle, claimBounty, buy, rest } from '../src/engine/quests.js';
import { newGame, level, SAVE_KEY, load, save, validate, parseImport, addMember, slotsUsed } from '../src/state.js';
import { xpToReach, statsAt } from '../src/engine/progress.js';
import { parseChapter, inline } from '../src/story.js';

const chapters = [
  { id: 'c1', number: 1, title: 'One', level: 1, join: ['soel'] },
  { id: 'c2', number: 2, title: 'Two', level: 5 },
  { id: 'c3', number: 3, title: 'Three', level: 5, boss: 'Big' }
];

test('main quests unlock in order and are gated by level', () => {
  const s = newGame();
  assert.equal(mainQuestStatus(s, chapters, 0), 'active');
  assert.equal(mainQuestStatus(s, chapters, 1), 'locked');
  completeQuest(s, chapters[0]);
  assert.equal(mainQuestStatus(s, chapters, 0), 'complete');
  assert.equal(mainQuestStatus(s, chapters, 1), 'needs-level');
  s.xp = xpToReach(5);
  assert.equal(mainQuestStatus(s, chapters, 1), 'active');
  assert.equal(currentQuestIndex(s, chapters), 1);
});

test('completing a quest pays out once, recruits, and logs', () => {
  const s = newGame();
  const r = completeQuest(s, chapters[0]);
  assert.deepEqual(r.joined, ['soel']);
  assert.ok(s.party.some((m) => m.id === 'soel') && s.active.includes('soel'));
  assert.equal(s.gold, 100 + r.gold);
  assert.equal(completeQuest(s, chapters[0]), null, 'cannot be completed twice');
  assert.ok(s.log.some((l) => l.includes('Quest complete')));
});

test('boss quests pay more XP than plain ones at the same level', () => {
  assert.ok(questReward(chapters[2]).xp > questReward(chapters[1]).xp);
});

test('new members join at the current level with full HP/MP', () => {
  const s = newGame(); s.xp = xpToReach(10);
  addMember(s, 'joel');
  const j = s.party.find((m) => m.id === 'joel');
  assert.equal(j.hp, statsAt('joel', 10).hp);
  assert.equal(addMember(s, 'joel'), false);
});

test('San, Soel and Joel take no companion slot; other companions cap at four', () => {
  const s = newGame();
  for (const id of ['soel', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki']) addMember(s, id);
  assert.deepEqual(s.active.filter((id) => ['san', 'soel', 'joel'].includes(id)).sort(), ['joel', 'san', 'soel']);
  assert.equal(slotsUsed(s), 4, 'four companions beside the core three');
  assert.equal(s.active.length, 7);
  assert.equal(s.party.length, 8);
});

test('a late core member joins the fight even when the slots are full', () => {
  const s = newGame();
  for (const id of ['aisyah', 'eliz', 'mezstorm', 'senedra', 'joel']) addMember(s, id);
  assert.ok(s.active.includes('joel'));
  assert.equal(slotsUsed(s), 4);
});

test('quest gold counts toward the gold bounty', () => {
  const s = newGame(); s.xp = xpToReach(12);
  refreshBounties(s, '2026-01-01');
  const b = s.bounties.list[0]; b.type = 'earn'; b.need = 500; b.have = 0;
  completeQuest(s, { id: 'x1', number: 1, level: 1, title: 'T', boss: null });
  assert.ok(b.have > 0);
});

test('bounties are stable per day, progress from battles, and pay once', () => {
  const s = newGame(); s.xp = xpToReach(12);
  assert.equal(refreshBounties(s, '2026-01-01'), true);
  assert.equal(refreshBounties(s, '2026-01-01'), false, 'same day does not reroll');
  const first = JSON.stringify(s.bounties.list);
  const t = newGame(); t.xp = xpToReach(12); refreshBounties(t, '2026-01-01');
  assert.equal(JSON.stringify(t.bounties.list), first, 'same date and level give the same bounties');
  assert.equal(s.bounties.list.length, 3);
  for (let i = 0; i < 12; i++) recordBattle(s, { zone: s.bounties.list.find((b) => b.zone)?.zone, enemies: [{ kind: 'elite' }, { kind: 'minion' }], gold: 120 });
  for (const b of s.bounties.list) assert.ok(b.have >= b.need, b.type);
  const xp = s.xp;
  const b0 = s.bounties.list[0];
  assert.ok(claimBounty(s, b0.id));
  assert.ok(s.xp > xp);
  assert.equal(claimBounty(s, b0.id), null, 'cannot claim twice');
  assert.equal(refreshBounties(s, '2026-01-02'), true, 'a new day rerolls');
  assert.equal(s.stats.battles, 12);
});

test('shop and rest', () => {
  const s = newGame(); s.gold = 50;
  assert.equal(buy(s, 'elixir'), false);
  assert.equal(buy(s, 'tonic'), true);
  assert.equal(s.gold, 10);
  s.party[0].hp = 1; s.party[0].mp = 0;
  rest(s);
  assert.equal(s.party[0].hp, statsAt('san', 1).hp);
});

test('saves validate, round-trip and reject junk', () => {
  const store = new Map();
  const storage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) ?? null };
  const s = newGame(); refreshBounties(s, '2026-01-01');
  assert.ok(validate(s));
  assert.equal(save(s, storage), true);
  assert.deepEqual(load(storage), s);
  store.set(SAVE_KEY, '{"v":2}');
  assert.equal(load(storage), null);
  store.set(SAVE_KEY, 'not json');
  assert.equal(load(storage), null);
  assert.throws(() => parseImport('{"v":99}'));
});

test('chapter parser handles narration, dialogue, codex lines and bad input', () => {
  const { meta, blocks } = parseChapter(`---
id: t1
title: Test
---
Narration over
two lines.

@say Joel | “Hello | there.”

@codex Ping

> A quote.`);
  assert.equal(meta.id, 't1');
  assert.deepEqual(blocks.map((b) => b.type), ['prose', 'say', 'codex', 'quote']);
  assert.equal(blocks[0].text, 'Narration over two lines.');
  assert.deepEqual([blocks[1].speaker, blocks[1].text], ['Joel', '“Hello | there.”']);
  assert.throws(() => parseChapter('no front matter'));
  assert.throws(() => parseChapter('---\ntitle: x\n---\nhi'), /id/);
  assert.throws(() => parseChapter('---\nid: a\ntitle: x\n---\n@nope hi'), /Unknown directive/);
  assert.throws(() => parseChapter('---\nid: a\ntitle: x\n---\n@say no bar'), /Speaker/);
  assert.equal(inline('<b>*hi* **there**</b>'), '&lt;b&gt;<em>hi</em> <strong>there</strong>&lt;/b&gt;');
});

test('@choice parses right, wrong and free options', () => {
  const ch = parseChapter('---\nid: x\ntitle: T\n---\n@choice Accept? | ACCEPT | DECLINE ! | error: No.\n\n@choice Pick | A => one | B => two');
  assert.equal(ch.blocks[0].type, 'choice');
  assert.deepEqual(ch.blocks[0].options.map((o) => [o.label, o.wrong]), [['ACCEPT', false], ['DECLINE', true]]);
  assert.equal(ch.blocks[0].error, 'No.');
  assert.equal(ch.blocks[1].options[1].reply, 'two');
  assert.throws(() => parseChapter('---\nid: x\ntitle: T\n---\n@choice Q | A !| B !'), /at least two|right option/);
});

import { GEAR, GEAR_LIST, VENDORS } from '../src/data/gear.js';
import { buyGear, equip, free, gearBonus, stockFor, chapterReached, vendorOpen } from '../src/engine/gear.js';
import { statsAt as statsAtG } from '../src/engine/progress.js';

test('gear is gated by story progress and sold by the right trader', () => {
  const s = newGame();
  assert.equal(chapterReached(s), 1);
  assert.ok(stockFor(s, 'codex').every((g) => g.chapter <= 1));
  assert.ok(!vendorOpen(s, 'jorvin') && !vendorOpen(s, 'zul'));
  s.gold = 99999; s.completed = ['a075'];
  assert.ok(vendorOpen(s, 'jorvin') && vendorOpen(s, 'zul'));
  assert.ok(buyGear(s, 'charge_blade'));
  assert.ok(!buyGear(s, 'held_line_blade'), 'chapter 107 stock is not open yet');
  for (const g of GEAR_LIST) assert.ok(VENDORS[g.vendor] && g.chapter >= VENDORS[g.vendor].from, g.id);
});

test('equipping gear raises stats, one copy per owner', () => {
  const s = newGame(); s.gold = 999;
  s.party.push({ id: 'joel', hp: 1, mp: 1 });
  assert.ok(buyGear(s, 'rainworn_blade'));
  assert.ok(equip(s, 'san', 'weapon', 'rainworn_blade'));
  assert.ok(!equip(s, 'joel', 'weapon', 'rainworn_blade'), 'only one copy owned');
  assert.ok(!equip(s, 'san', 'armor', 'rainworn_blade'), 'wrong slot');
  const san = s.party.find((m) => m.id === 'san');
  assert.equal(statsAtG('san', 5, san.gear).atk, statsAtG('san', 5).atk + GEAR.rainworn_blade.bonus.atk);
  assert.equal(free(s, 'rainworn_blade'), 0);
  assert.ok(equip(s, 'san', 'weapon', null));
  assert.equal(free(s, 'rainworn_blade'), 1);
  assert.deepEqual(gearBonus({}), {});
});
