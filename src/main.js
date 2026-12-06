import { CHARACTERS, SKILLS, ITEMS } from './data/characters.js';
import { newGame, addMember, save, load, parseImport } from './state.js';
import { loadIndex, loadChapter, chapterList } from './content.js';
import { inline } from './story.js';
import { createBattle, act, settle } from './engine/battle.js';
import { makeRng } from './engine/rng.js';
import { gainXp, xpForNext } from './engine/progress.js';

const app = document.getElementById('app');
const bar = document.getElementById('bar');
let state = null;
let view = 'title';
let battle = null;       // active battle UI state
let pick = null;         // battle target-picking state

// ---------- helpers ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
const meter = (cls, cur, max) => h('div', { class: 'meter ' + cls, role: 'meter', 'aria-valuenow': cur, 'aria-valuemax': max }, h('i', { style: `width:${Math.max(0, Math.min(100, (cur / max) * 100))}%` }));
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
function persist(quiet) {
  if (!state) return;
  const ok = save(state);
  if (!ok) toast('Could not save in this browser. Use Menu → Back up save.');
  else if (!quiet) toast('Saved.');
}
function setView(v) {
  view = v;
  bar.hidden = v === 'title';
  for (const b of bar.querySelectorAll('button')) {
    if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  render();
  app.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && state) setView(b.dataset.view); });

// reading size
const sizes = [1, 1.1, 1.2, 1.35, 1.5, 1.7];
let sizeIdx = Math.max(0, Math.min(sizes.length - 1, Number(localStorage.getItem('aethon_read_size')) || 2));
function applySize() { document.documentElement.style.setProperty('--read', sizes[sizeIdx] + 'rem'); localStorage.setItem('aethon_read_size', sizeIdx); }
applySize();

// ---------- views ----------
function render() {
  app.replaceChildren();
  if (view === 'title') return renderTitle();
  if (view === 'party') return renderParty();
  if (view === 'menu') return renderMenu();
  if (view === 'battle') return renderBattle();
  return renderStory();
}

function renderTitle() {
  const saved = load();
  app.append(h('section', { class: 'title' },
    h('h1', {}, 'The Aethon Codex'),
    h('p', {}, 'Legends of Daybreak'),
    h('div', { class: 'stack' },
      saved && h('button', { class: 'btn', onclick: () => { state = saved; start(); } }, 'Continue'),
      h('button', { class: saved ? 'btn quiet' : 'btn', onclick: () => {
        if (saved && !confirm('Start over? Your saved game on this browser will be replaced.')) return;
        state = newGame(); start(true);
      } }, 'New Game'))));
}

async function start(fresh) {
  await loadIndex();
  if (!state.chapter) state.chapter = chapterList()[0].id;
  persist(true);
  setView('story');
}

async function renderStory() {
  const ch = await loadChapter(state.chapter);
  if (view !== 'story') return;
  const prose = h('div', { class: 'prose' });
  const wrap = h('article', {},
    h('div', { class: 'reading-tools' },
      h('button', { 'aria-label': 'Smaller text', onclick: () => { sizeIdx = Math.max(0, sizeIdx - 1); applySize(); } }, 'A−'),
      h('button', { 'aria-label': 'Larger text', onclick: () => { sizeIdx = Math.min(sizes.length - 1, sizeIdx + 1); applySize(); } }, 'A+')),
    h('header', { class: 'chapter-head' },
      h('div', { class: 'kicker' }, ch.book),
      h('h1', {}, ch.meta.title),
      ch.meta.quote && h('p', { class: 'quote' }, ch.meta.quote)),
    ch.meta.art && h('img', { class: 'chapter-art', src: ch.meta.art, alt: '', onerror: (e) => e.target.remove() }),
    prose);
  app.append(wrap);
  continueReading(ch, prose);
}

// Shows blocks from state.block until the next one needs the player (choice or battle).
function continueReading(ch, prose) {
  while (state.block < ch.blocks.length) {
    const b = ch.blocks[state.block];
    if (b.type === 'prose') prose.append(h('p', { html: inline(b.text) }));
    else if (b.type === 'quote') prose.append(h('blockquote', { html: inline(b.text) }));
    else if (b.type === 'codex') prose.append(h('div', { class: 'codex' }, b.text));
    else if (b.type === 'join') { if (addMember(state, b.id)) prose.append(h('div', { class: 'reward' }, `${CHARACTERS[b.id].name} joins the party.`)); }
    else if (b.type === 'reward') applyReward(b, prose);
    else if (b.type === 'choice') {
      const box = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choose' });
      for (const o of b.options) box.append(h('button', { onclick: () => {
        if (o.flag) state.flags[o.flag] = o.value;
        box.remove();
        if (o.reply) prose.append(h('p', { class: 'reply', html: inline(o.reply) }));
        state.block++; persist(true); continueReading(ch, prose);
      } }, o.label));
      prose.append(box); return;
    } else if (b.type === 'battle') {
      prose.append(h('div', { class: 'choices' }, h('button', { onclick: () => startBattle(b.enemies) }, 'Fight')));
      return;
    }
    state.block++;
  }
  persist(true);
  finishChapter(ch, prose);
}

function applyReward(r, prose) {
  const lines = [];
  if (r.xp) {
    const levels = [];
    for (const m of state.party) { const g = gainXp(m, r.xp); if (g) levels.push(`${CHARACTERS[m.id].name} reached level ${m.level}`); }
    lines.push(`+${r.xp} XP each`); lines.push(...levels);
  }
  if (r.gold) { state.gold += r.gold; lines.push(`+${r.gold} gold`); }
  for (const it of r.items) { state.inventory[it] = (state.inventory[it] || 0) + 1; lines.push(`Received ${ITEMS[it].name}`); }
  if (lines.length) prose.append(h('div', { class: 'reward' }, lines.join(' · ')));
}

function finishChapter(ch, prose) {
  if (!state.completed.includes(ch.meta.id)) state.completed.push(ch.meta.id);
  const next = ch.meta.next || chapterList()[chapterList().findIndex((c) => c.id === ch.meta.id) + 1]?.id;
  if (next) prose.append(h('div', { class: 'choices' }, h('button', { onclick: () => {
    state.chapter = next; state.block = 0; persist(true); setView('story');
  } }, 'Next chapter')));
  else prose.append(h('div', { class: 'reward' }, 'That is everything written so far. More chapters are coming.'));
  persist(true);
}

function renderParty() {
  if (!state.party.length) return void app.append(h('p', { class: 'muted' }, 'Your party is empty. Keep reading.'));
  app.append(h('h2', {}, 'Party'), h('p', { class: 'muted' }, `Gold: ${state.gold}`),
    h('div', { class: 'cards' }, state.party.map((m) => {
      const c = CHARACTERS[m.id];
      return h('section', { class: 'card' },
        h('img', { class: 'portrait', src: c.portrait, alt: `${c.name} portrait`, loading: 'lazy', onerror: (e) => e.target.remove() }),
        h('h3', {}, `${c.icon} ${c.name}`),
        h('div', { class: 'muted' }, `${c.role} · Level ${m.level}`),
        h('div', { class: 'muted' }, `HP ${m.hp}/${m.stats.hp}`), meter('hp', m.hp, m.stats.hp),
        h('div', { class: 'muted' }, `MP ${m.mp}/${m.stats.mp}`), meter('mp', m.mp, m.stats.mp),
        h('div', { class: 'muted' }, `XP ${m.xp}/${xpForNext(m.level)}`), meter('xp', m.xp, xpForNext(m.level)),
        h('dl', { class: 'stats' }, ['atk', 'def', 'mag', 'spd'].map((k) => h('div', {}, h('dt', {}, k.toUpperCase()), h('dd', {}, m.stats[k])))),
        h('p', { class: 'muted' }, c.skills.map((s) => SKILLS[s].name).join(' · ')));
    })),
    h('h3', {}, 'Items'),
    h('p', { class: 'muted' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(', ') || 'None'));
}

function renderMenu() {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { state = parseImport(await f.text()); persist(true); toast('Save imported.'); setView('story'); }
    catch (err) { toast(err.message); }
  } });
  app.append(h('h2', {}, 'Menu'), h('div', { class: 'stack' },
    h('button', { class: 'btn', onclick: () => persist() }, 'Save now'),
    h('button', { class: 'btn quiet', onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })), download: 'aethon-codex-save.json' });
      a.click(); URL.revokeObjectURL(a.href);
    } }, 'Back up save (download)'),
    h('button', { class: 'btn quiet', onclick: () => file.click() }, 'Restore from backup'), file,
    h('button', { class: 'btn quiet', onclick: () => { persist(true); state = null; setView('title'); } }, 'Title screen')));
}

// ---------- battle ----------
function startBattle(enemyIds) {
  const members = state.party.slice(0, 4);
  battle = { b: createBattle(members, enemyIds, makeRng()), done: false, reward: null };
  pick = null; setView('battle');
}

function renderBattle() {
  if (!battle) return setView('story');
  const b = battle.b, cur = b.current;
  const unit = (u, asBtn) => {
    const inner = [h('strong', {}, `${u.icon} ${u.name}`), h('div', { class: 'muted' }, `HP ${u.hp}/${u.stats.hp}` + (u.side === 'party' ? ` · MP ${u.mp}/${u.stats.mp}` : '') + (u.guard ? ' · guarding' : '') + (u.weak ? ' · exposed' : '')), meter('hp', u.hp, u.stats.hp)];
    const cls = 'unit' + (u === cur ? ' active' : '') + (u.hp <= 0 ? ' down' : '');
    return asBtn ? h('button', { class: cls, onclick: () => choose(u) }, inner) : h('div', { class: cls }, inner);
  };
  const needsTarget = (side) => pick && ((pick.need === 'enemy' && side === 'enemy') || (pick.need === 'ally' && side === 'party'));
  const side = (list) => h('div', { class: 'side' }, list.map((u) => unit(u, needsTarget(u.side) && u.hp > 0)));
  const log = h('div', { class: 'log', 'aria-live': 'polite' }, b.log.slice(-8).map((l) => h('p', {}, l)));
  const controls = h('div', { class: 'stack' });
  if (b.over) {
    if (b.won && !battle.reward) { battle.reward = settle(b); applyBattleReward(); }
    controls.append(b.won ? h('div', { class: 'reward' }, `Victory. +${battle.reward.xp} XP each, +${battle.reward.gold} gold.` + (battle.levels || '')) : h('div', { class: 'reward' }, 'Defeated. Nobody is lost in Aethon. You wake at the start of the fight.'),
      h('button', { class: 'btn', onclick: () => {
        if (b.won) { battle = null; state.block++; persist(true); setView('story'); }
        else { for (const m of state.party) { m.hp = m.stats.hp; m.mp = m.stats.mp; } startBattle(b.enemies.map((e) => e.def.id)); }
      } }, b.won ? 'Continue' : 'Try again'));
  } else if (pick) {
    controls.append(h('p', { class: 'muted' }, 'Choose a target.'), h('button', { class: 'btn quiet', onclick: () => { pick = null; render(); } }, 'Cancel'));
  } else if (cur) {
    controls.append(h('p', {}, `${cur.name}'s turn`),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => setPick({ need: 'enemy', type: 'attack' }) }, 'Attack'),
        h('button', { class: 'btn', onclick: () => { act(b, { type: 'guard' }); render(); } }, 'Guard')),
      h('div', { class: 'row' }, CHARACTERS[cur.id].skills.map((s) => {
        const sk = SKILLS[s];
        return h('button', { class: 'btn', disabled: cur.mp < sk.cost, title: sk.text, onclick: () => setPick({ need: sk.target, type: 'skill', skill: s }) }, `${sk.name} (${sk.cost} MP)`);
      })),
      h('div', { class: 'row' }, Object.entries(state.inventory).filter(([, n]) => n > 0).map(([id, n]) =>
        h('button', { class: 'btn quiet', onclick: () => setPick({ need: 'ally', type: 'item', item: id }) }, `${ITEMS[id].name} ×${n}`))));
  }
  app.append(h('h2', {}, 'Battle'), h('div', { class: 'battle' }, side(b.enemies), log, side(b.party), controls));
}
function setPick(p) { pick = p; render(); }
function choose(target) {
  const action = { ...pick, target };
  if (action.type === 'item') action.consume = (id) => { if ((state.inventory[id] || 0) < 1) return false; state.inventory[id]--; return true; };
  const ok = act(battle.b, action);
  pick = null;
  if (!ok) toast('That cannot be done right now.');
  render();
}
function applyBattleReward() {
  const r = battle.reward; const lv = [];
  for (const m of state.party) { const g = gainXp(m, r.xp); if (g) lv.push(`${CHARACTERS[m.id].name} reached level ${m.level}`); }
  state.gold += r.gold;
  battle.levels = lv.length ? ' ' + lv.join('. ') + '.' : '';
  persist(true);
}

// ---------- boot ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
setView('title');
window.__aethon = { get state() { return state; } }; // for tests and debugging
