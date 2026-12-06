import { h, art } from './dom.js';
import { inline } from '../story.js';
import { loadChapter } from '../content.js';
import { portraitFor } from '../data/characters.js';
import { completeQuest } from '../engine/quests.js';
import { CHARACTERS } from '../data/characters.js';

const sizes = [1, 1.1, 1.2, 1.35, 1.5, 1.7];
let sizeIdx = Math.max(0, Math.min(sizes.length - 1, Number(localStorage.getItem('aethon_read_size')) || 2));
export function applyReadingSize() {
  document.documentElement.style.setProperty('--read', sizes[sizeIdx] + 'rem');
  localStorage.setItem('aethon_read_size', sizeIdx);
}

// replay=true: a finished chapter opened from the quest list, with no rewards.
export async function renderReader(app, entry, replay) {
  const ch = await loadChapter(entry);
  const { state } = app;
  const prose = h('div', { class: 'prose' });
  for (const b of ch.blocks) {
    if (b.type === 'prose') prose.append(h('p', { html: inline(b.text) }));
    else if (b.type === 'quote') prose.append(h('blockquote', { html: inline(b.text) }));
    else if (b.type === 'codex') prose.append(h('div', { class: 'codex' }, b.text));
    else if (b.type === 'say') {
      const pic = portraitFor(b.speaker);
      prose.append(h('div', { class: 'say' },
        pic ? art(pic, '', 'say-face') : null,
        h('div', {}, h('div', { class: 'say-name' }, b.speaker), h('p', { html: inline(b.text) }))));
    }
  }
  const footer = h('div', { class: 'choices' });
  if (replay) footer.append(h('button', { onclick: () => app.go('quests') }, 'Back to quests'));
  else if (entry.boss) footer.append(h('button', { onclick: () => app.startBoss(entry) }, `Face ${entry.boss}`));
  else footer.append(h('button', { onclick: () => finish(app, entry) }, 'Complete quest'));

  return [
    h('div', { class: 'reading-tools' },
      h('button', { 'aria-label': 'Smaller text', onclick: () => { sizeIdx = Math.max(0, sizeIdx - 1); applyReadingSize(); } }, 'A−'),
      h('button', { 'aria-label': 'Larger text', onclick: () => { sizeIdx = Math.min(sizes.length - 1, sizeIdx + 1); applyReadingSize(); } }, 'A+')),
    h('header', { class: 'chapter-head' },
      h('div', { class: 'kicker' }, `Chapter ${entry.number}` + (entry.written ? ' · Draft' : '')), h('h1', {}, ch.meta.title),
      ch.meta.quote ? h('p', { class: 'quote' }, ch.meta.quote) : null),
    prose, footer
  ];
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
