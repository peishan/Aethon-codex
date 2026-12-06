import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChapter, inline } from '../src/story.js';
import { validate, newGame, addMember, save, load, parseImport, SAVE_KEY } from '../src/state.js';

const sample = `---
id: t1
title: Test
---
First paragraph
over two lines.

> A quote.

@choice A | x=1 | reply=Yes
@choice B | y=2
@battle static_wisp,static_wisp

@reward xp=5 gold=2 item=tonic
@join soel`;

test('parses prose, quotes, grouped choices and directives', () => {
  const { meta, blocks } = parseChapter(sample);
  assert.equal(meta.id, 't1');
  assert.deepEqual(blocks.map((b) => b.type), ['prose', 'quote', 'choice', 'battle', 'reward', 'join']);
  assert.equal(blocks[0].text, 'First paragraph over two lines.');
  assert.equal(blocks[2].options.length, 2);
  assert.deepEqual(blocks[3].enemies, ['static_wisp', 'static_wisp']);
  assert.deepEqual(blocks[4], { type: 'reward', xp: 5, gold: 2, items: ['tonic'] });
});

test('rejects bad chapters', () => {
  assert.throws(() => parseChapter('no front matter'));
  assert.throws(() => parseChapter('---\ntitle: x\n---\nhi'), /id/);
  assert.throws(() => parseChapter('---\nid: a\ntitle: x\n---\n@nope hi'), /Unknown directive/);
});

test('inline markdown is escaped', () => {
  assert.equal(inline('<b>*hi* **there**</b>'), '&lt;b&gt;<em>hi</em> <strong>there</strong>&lt;/b&gt;');
});

test('save validates, round-trips and rejects junk', () => {
  const store = new Map();
  const storage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) ?? null };
  const s = newGame(); addMember(s, 'soel');
  assert.ok(validate(s));
  assert.equal(save(s, storage), true);
  assert.deepEqual(load(storage), s);
  store.set(SAVE_KEY, '{"v":1}');
  assert.equal(load(storage), null);
  store.set(SAVE_KEY, 'not json');
  assert.equal(load(storage), null);
  assert.throws(() => parseImport('{"v":99}'));
  assert.equal(addMember(s, 'soel'), false, 'no duplicate members');
});
