import { h, art } from './dom.js';
import { inline } from '../story.js';
import { loadChapter } from '../content.js';
import { portraitFor } from '../data/characters.js';
import { completeQuest } from '../engine/quests.js';
import { CHARACTERS } from '../data/characters.js';
import { SCENE_ART } from '../data/scenes.js';
import { ZONES, bossArtKey } from '../data/enemies.js';

const sizes = [1, 1.1, 1.2, 1.35, 1.5, 1.7];
let sizeIdx = Math.max(0, Math.min(sizes.length - 1, Number(localStorage.getItem('aethon_read_size')) || 2));
export function applyReadingSize() {
  document.documentElement.style.setProperty('--read', sizes[sizeIdx] + 'rem');
  localStorage.setItem('aethon_read_size', sizeIdx);
}

// The chapter plays as a visual novel: one beat at a time over scene art, with a portrait box for speech,
// a plain box for narration, a system panel for the Codex and a popup for its questions.
function backdropFor(entry) {
  const zone = ZONES.filter((z) => entry.level >= z.min && entry.level <= z.max).at(-1) || ZONES[0];
  return zone.art;
}
const sceneFor = (entry) => (SCENE_ART.has(entry.number) ? `assets/scenes/${entry.number}.jpg` : backdropFor(entry));

// replay=true: a finished chapter opened from the quest list, with no rewards.
export async function renderReader(app, entry, replay) {
  const ch = await loadChapter(entry);
  const beats = ch.blocks;
  const total = beats.length;
  const zoneArt = sceneFor(entry), mapArt = backdropFor(entry);
  const answered = new Set();
  let i = 0;

  const img = h('img', { src: zoneArt, alt: '', onerror: (e) => { if (!e.target.dataset.fb) { e.target.dataset.fb = 1; e.target.src = mapArt; } else e.target.style.visibility = 'hidden'; } });
  const stage = h('div', { class: 'vn-stage' }, img, h('div', { class: 'vn-fade' }),
    h('h1', { class: 'vn-chapter-label' }, `Chapter ${entry.number} · `, h('span', {}, ch.meta.title)));
  const boxHost = h('div', { class: 'vn-dialogue-wrap' });
  const nav = h('div', { class: 'vn-nav' });
  const tools = h('div', { class: 'reading-tools' },
    h('button', { 'aria-label': 'Smaller text', onclick: () => { sizeIdx = Math.max(0, sizeIdx - 1); applyReadingSize(); } }, 'A−'),
    h('button', { 'aria-label': 'Larger text', onclick: () => { sizeIdx = Math.min(sizes.length - 1, sizeIdx + 1); applyReadingSize(); } }, 'A+'));

  const finalButton = () => replay ? h('button', { class: 'vn-next-btn', onclick: () => app.go('quests') }, 'Back to quests')
    : entry.boss ? h('button', { class: 'vn-next-btn boss', onclick: () => app.startBoss(entry) }, `Face ${entry.boss}`)
    : h('button', { class: 'vn-next-btn', onclick: () => finish(app, entry) }, 'Complete quest');

  const boxFor = (b) => {
    if (b.type === 'say') {
      const pic = portraitFor(b.speaker);
      return h('div', { class: 'vn-box' }, pic ? h('div', { class: 'vn-portrait' }, art(pic, b.speaker)) : null,
        h('div', { class: 'vn-body' }, h('div', { class: 'vn-speaker' }, b.speaker), h('div', { class: 'vn-text', html: inline(b.text) })));
    }
    if (b.type === 'codex') return h('div', { class: 'vn-box vn-system' }, h('div', { class: 'vn-body' },
      h('div', { class: 'vn-speaker' }, '◆ SYSTEM'), h('div', { class: 'vn-text', html: inline(b.text) })));
    if (b.type === 'choice') return h('div', { class: 'vn-box vn-system' }, h('div', { class: 'vn-body' },
      h('div', { class: 'vn-speaker' }, '◆ SYSTEM'), h('div', { class: 'vn-text', html: inline(b.prompt) })));
    if (b.type === 'quote') return h('div', { class: 'vn-box vn-narrator vn-quote' }, h('div', { class: 'vn-body' }, h('div', { class: 'vn-text', html: inline(b.text) })));
    return h('div', { class: 'vn-box vn-narrator' }, h('div', { class: 'vn-body' },
      h('div', { class: 'vn-speaker' }, 'Narrator'), h('div', { class: 'vn-text', html: inline(b.text) })));
  };

  const draw = () => {
    const b = beats[i], last = i === total - 1;
    const box = boxFor(b);
    if (!last) { box.classList.add('tappable'); box.addEventListener('click', () => { if (b.type !== 'choice' || answered.has(i)) go(1); }); }
    boxHost.replaceChildren(box);
    const waiting = b.type === 'choice' && !answered.has(i);
    nav.replaceChildren(
      h('button', { class: 'vn-back', 'aria-label': 'Previous', disabled: i === 0, onclick: () => go(-1) }, '◂'),
      h('span', { class: 'vn-progress' }, `${i + 1} / ${total}`),
      last && !waiting ? finalButton() : h('button', { class: 'vn-next-btn', disabled: waiting, onclick: () => go(1) }, 'Next ▸'));
    img.style.visibility = '';
    if (entry.boss && last) img.src = `assets/bosses/${bossArtKey(entry.boss)}.jpg`;
    else if (img.getAttribute('src') !== zoneArt) { img.dataset.fb = ''; img.src = zoneArt; }
    if (waiting) askChoice(b, () => { answered.add(i); if (i < total - 1) go(1); else draw(); });
  };
  const go = (d) => { i = Math.max(0, Math.min(total - 1, i + d)); draw(); };
  draw();

  return [h('div', { class: 'vn-view' }, tools, stage, boxHost, nav)];
}

export function finish(app, entry) {
  const r = completeQuest(app.state, entry);
  app.persist(true);
  app.showQuestResult(entry, r);
}

export function questResultView(app, entry, r) {
  const names = (r.joined || []).map((id) => CHARACTERS[id].name);
  return [
    h('h2', {}, 'Quest complete'), h('h3', {}, entry.title),
    h('section', { class: 'card' },
      h('p', {}, `+${r.xp} XP · +${r.gold} gold`),
      r.levels ? h('p', { class: 'good' }, `Level up! You are now level ${app.level()}.`) : null,
      ...names.map((n) => h('p', { class: 'good' }, `${n} has joined your party.`))),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => app.go('status') }, 'Continue'))
  ];
}

// A system popup. Wrong answers are rejected with an error and the same question is asked again.
function askChoice(block, done) {
  const overlay = h('div', { class: 'sys-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'System message' });
  const close = () => { overlay.remove(); done(); };
  const show = (kind, title, text, buttons) => {
    overlay.replaceChildren(h('div', { class: 'sys-popup ' + kind },
      h('div', { class: 'sys-title' }, title), h('p', { html: inline(text) }),
      h('div', { class: 'sys-buttons' }, ...buttons)));
    overlay.querySelector('button')?.focus();
  };
  const ask = () => show('', '◆ SYSTEM MESSAGE', block.prompt, block.options.map((o) =>
    h('button', { class: 'btn', onclick: () => pick(o) }, o.label)));
  const pick = (o) => {
    if (o.wrong) {
      const right = block.options.filter((x) => !x.wrong).map((x) => x.label).join(' / ');
      show('error', '⚠ ERROR', block.error || `Invalid response. The Codex cannot continue on this input. Please select: ${right}.`,
        [h('button', { class: 'btn', onclick: ask }, 'Try again')]);
    } else if (o.reply) {
      show('', '◆ SYSTEM MESSAGE', o.reply, [h('button', { class: 'btn', onclick: close }, 'Continue')]);
    } else close();
  };
  ask();
  document.body.append(overlay);
}
