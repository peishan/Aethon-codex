import { h, meter } from './dom.js';
import { level } from '../state.js';
import { mainQuestStatus, claimBounty, questReward } from '../engine/quests.js';

export function renderQuests(app) {
  const { state, chapters } = app;
  const lvl = level(state);
  const done = chapters.filter((c) => state.completed.includes(c.id));
  const upcoming = chapters.map((c, i) => ({ c, s: mainQuestStatus(state, chapters, i) })).filter((x) => x.s !== 'complete').slice(0, 4);

  const bounty = (b) => {
    const ready = b.have >= b.need && !b.claimed;
    return h('section', { class: 'qcard bounty' + (b.claimed ? ' claimed' : ready ? ' ready' : '') },
      h('div', { class: 'q-num' }, '🎯'),
      h('div', { class: 'q-main' },
        h('div', { class: 'q-top' }, h('strong', {}, b.title), h('span', { class: 'muted' }, `${Math.min(b.have, b.need)}/${b.need}`)),
        h('div', { class: 'q-meta' }, h('span', { class: 'chip role' }, 'Daily'), h('span', { class: 'muted fine' }, 'resets at midnight')),
        h('div', { class: 'muted' }, b.text), meter('xp', Math.min(b.have, b.need), b.need),
        h('div', { class: 'q-meta' }, h('span', { class: 'chip own' }, `+${b.reward.xp} XP`), h('span', { class: 'chip gold' }, `+${b.reward.gold}g`), b.reward.item ? h('span', { class: 'chip own' }, b.reward.item) : null),
        h('button', { class: 'btn wide' + (ready ? ' goldbtn' : ''), disabled: !ready, onclick: () => {
          const r = claimBounty(state, b.id);
          if (r) { app.toast(`Bounty claimed: +${r.xp} XP, +${r.gold} gold` + (r.levels ? ` · Level up!` : '')); app.persist(true); app.render(); }
        } }, b.claimed ? 'Claimed ✓' : ready ? 'Claim reward' : 'In progress')));
  };

  const tab = app.questTab || 'main';
  const seg = (id, label, n) => h('button', { class: 'seg' + (tab === id ? ' on' : ''), onclick: () => { app.questTab = id; app.render(); } }, label, n != null ? h('span', { class: 'seg-n' }, n) : null);
  const ready = state.bounties.list.filter((b) => !b.claimed && b.have >= b.need).length;

  let body;
  if (tab === 'main') {
    body = upcoming.length ? upcoming.map(({ c, s }) => {
      const r = questReward(c), can = s === 'active' && lvl >= c.level;
      const status = s === 'locked' ? ['Locked', 'locked'] : lvl >= c.level ? ['Ready', 'ready'] : [`Needs Lv ${c.level}`, 'need'];
      return h('section', { class: 'qcard ' + status[1] },
        h('div', { class: 'q-num' }, c.number),
        h('div', { class: 'q-main' },
          h('div', { class: 'q-top' }, h('strong', {}, c.title), h('span', { class: 'chip q-' + status[1] }, status[0])),
          h('div', { class: 'q-meta' }, c.boss ? h('span', { class: 'chip boss' }, `Boss: ${c.boss}`) : null, h('span', { class: 'chip own' }, `+${r.xp} XP`), h('span', { class: 'chip gold' }, `+${r.gold}g`)),
          s === 'locked' ? h('div', { class: 'muted' }, 'Finish the earlier quest first.') : null,
          can ? h('button', { class: 'btn wide', onclick: () => app.startQuest(c) }, state.reading?.id === c.id ? '▶ Continue' : '▶ Begin quest') : null));
    }) : [h('p', { class: 'muted' }, 'Every written chapter is complete. More are on the way.')];
  } else if (tab === 'daily') {
    body = state.bounties.list.map(bounty);
  } else {
    body = done.length ? done.slice().reverse().map((c) =>
      h('button', { class: 'done-row', onclick: () => app.read(c, true) }, h('span', { class: 'tick' }, '✓'), h('span', { class: 'done-t' }, `Chapter ${c.number}: ${c.title}`), h('span', { class: 'muted' }, 'Replay ▸')))
      : [h('p', { class: 'muted' }, 'Nothing completed yet.')];
  }
  return [h('h2', {}, 'Quests'),
    h('div', { class: 'segs', role: 'tablist' }, seg('main', 'Main'), seg('daily', 'Bounties', ready || null), seg('done', 'Done', done.length)),
    h('div', { class: 'stack' }, body)];
}
