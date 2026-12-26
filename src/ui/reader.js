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
  const gates = []; // system popups; everything after a popup stays hidden until it is answered
  for (const b of ch.blocks) {
    if (b.type === 'choice') { gates.push({ block: b, at: prose.children.length }); continue; }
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
  const items = [...prose.children];
  let step = 0; // number of popups answered
  const reveal = () => {
    const limit = step < gates.length ? gates[step].at : items.length;
    items.forEach((el, i) => { el.hidden = i >= limit; });
    footer.hidden = step < gates.length;
    if (step >= gates.length) return;
    // the popup waits until the reader gets here: tap the incoming-message bar to open it
    const bar = h('button', { class: 'sys-incoming', onclick: () => {
      bar.remove();
      askChoice(gates[step].block, () => { step++; reveal(); });
    } }, '◆ System message incoming · tap to open');
    prose.insertBefore(bar, items[limit] || null);
    bar.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  if (replay) footer.append(h('button', { onclick: () => app.go('quests') }, 'Back to quests'));
  else if (entry.boss) footer.append(h('button', { onclick: () => app.startBoss(entry) }, `Face ${entry.boss}`));
  else footer.append(h('button', { onclick: () => finish(app, entry) }, 'Complete quest'));

  setTimeout(reveal, 0);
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
