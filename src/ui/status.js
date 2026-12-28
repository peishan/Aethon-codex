import { h, meter } from './dom.js';
import { level, dayNumber } from '../state.js';
import { xpToReach } from '../engine/progress.js';
import { currentQuestIndex, mainQuestStatus } from '../engine/quests.js';
import { unlockedZones } from '../data/enemies.js';
import { CHARACTERS } from '../data/characters.js';

export function objective(app) {
  const { state, chapters } = app;
  const i = currentQuestIndex(state, chapters);
  if (i < 0) return h('section', { class: 'card objective' }, h('h3', {}, 'Objective'), h('p', {}, 'Every written chapter is complete. More are on the way. Hunt, claim bounties and replay the story in the meantime.'));
  const c = chapters[i], status = mainQuestStatus(state, chapters, i), lvl = level(state);
  const card = h('section', { class: 'card objective' }, h('div', { class: 'muted' }, `Main quest · Chapter ${c.number}`), h('h3', {}, c.title));
  if (c.draft) card.append(h('p', { class: 'muted' }, 'This chapter only has a summary so far.'));
  if (status === 'needs-level') {
    const zone = unlockedZones(lvl).at(-1);
    card.append(h('p', {}, `Requires level ${c.level}. You are level ${lvl}.`),
      h('p', { class: 'muted' }, `Hunt in ${zone.name} to gain levels.`),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => app.go('hunt') }, 'Go hunting')));
  } else {
    const resume = state.reading && state.reading.id === c.id;
    card.append(h('p', {}, c.boss ? `Read the chapter, then face ${c.boss}.` : 'Read the chapter to complete the quest.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => app.startQuest(c) }, resume ? 'Continue quest' : 'Begin quest')));
  }
  return card;
}

export function renderStatus(app) {
  const { state } = app;
  const lvl = level(state), lo = xpToReach(lvl), hi = xpToReach(lvl + 1);
  const claimable = state.bounties.list.filter((b) => !b.claimed && b.have >= b.need).length;
  return [
    h('h2', {}, 'Status'),
    h('section', { class: 'card' },
      h('div', { class: 'row', style: 'justify-content:space-between' }, h('strong', {}, `Level ${lvl}`), h('span', { class: 'muted' }, `Day ${dayNumber(state)} · ${state.gold} gold`)),
      h('div', { class: 'muted' }, `XP ${state.xp - lo} / ${hi - lo}`), meter('xp', state.xp - lo, hi - lo)),
    objective(app),
    claimable ? h('section', { class: 'card' }, h('p', {}, `${claimable} bounty reward${claimable > 1 ? 's' : ''} ready to claim.`),
      h('button', { class: 'btn', onclick: () => app.go('quests') }, 'Open quests')) : null,
    h('section', { class: 'card' }, h('h3', {}, 'System log'),
      h('div', { class: 'log' }, state.log.slice(-8).reverse().map((l) => h('p', {}, l)))),
    h('p', { class: 'muted' }, `Party: ${state.active.map((id) => CHARACTERS[id].name).join(', ')}`)
  ];
}
