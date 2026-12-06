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
    return h('section', { class: 'card bounty' + (b.claimed ? ' done' : '') },
      h('strong', {}, b.title), h('div', { class: 'muted' }, b.text),
      h('div', { class: 'muted' }, `${b.have} / ${b.need}`), meter('xp', b.have, b.need),
      h('div', { class: 'muted' }, `Reward: ${b.reward.xp} XP, ${b.reward.gold} gold${b.reward.item ? ', ' + b.reward.item : ''}`),
      h('button', { class: 'btn', disabled: !ready, onclick: () => {
        const r = claimBounty(state, b.id);
        if (r) { app.toast(`Bounty claimed: +${r.xp} XP, +${r.gold} gold` + (r.levels ? ` · Level up!` : '')); app.persist(true); app.render(); }
      } }, b.claimed ? 'Claimed' : ready ? 'Claim reward' : 'In progress'));
  };

  return [
    h('h2', {}, 'Quests'),
    h('h3', {}, 'Main quests'),
    h('div', { class: 'stack' }, upcoming.map(({ c, s }) => {
      const r = questReward(c);
      return h('section', { class: 'card quest ' + s },
        h('div', { class: 'muted' }, `Chapter ${c.number}${c.boss ? ' · Boss: ' + c.boss : ''}`),
        h('strong', {}, c.title),
        h('div', { class: 'muted' }, s === 'locked' ? 'Finish the earlier quest first.' : lvl >= c.level ? `Ready · reward ${r.xp} XP, ${r.gold} gold` : `Requires level ${c.level}`),
        s === 'active' ? h('button', { class: 'btn', onclick: () => app.startQuest(c) }, state.reading?.id === c.id ? 'Continue' : 'Begin') : null);
    })),
    h('h3', {}, 'Daily bounties'),
    h('div', { class: 'stack' }, state.bounties.list.map(bounty)),
    h('h3', {}, `Completed (${done.length})`),
    done.length ? h('div', { class: 'stack' }, done.slice().reverse().map((c) =>
      h('button', { class: 'btn quiet', style: 'text-align:left', onclick: () => app.read(c, true) }, `Chapter ${c.number}: ${c.title}`))) : h('p', { class: 'muted' }, 'Nothing yet.')
  ];
}
