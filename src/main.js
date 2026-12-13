// Router and shared app context. Each screen is a function that returns DOM nodes for #app.
import { h, toast } from './ui/dom.js';
import { newGame, save, load, level } from './state.js';
import { loadIndex } from './content.js';
import { refreshBounties } from './engine/quests.js';
import { bossFor, zoneEncounter } from './data/enemies.js';
import { makeRng } from './engine/rng.js';
import { renderStatus } from './ui/status.js';
import { renderQuests } from './ui/quests.js';
import { renderHunt } from './ui/hunt.js';
import { renderParty } from './ui/party.js';
import { renderMenu } from './ui/menu.js';
import { renderReader, applyReadingSize, questResultView } from './ui/reader.js';
import { renderBattle, beginBattle } from './ui/battle.js';

const root = document.getElementById('app');
const bar = document.getElementById('bar');

const app = {
  state: null, chapters: [], renderToken: 0, view: 'title', battle: null, readEntry: null, replay: false, result: null,
  toast,
  level: () => level(app.state),
  persist(quiet) {
    if (!app.state) return;
    if (!save(app.state)) toast('Could not save in this browser. Use Menu → Back up save.');
    else if (!quiet) toast('Saved.');
  },
  go(view) {
    app.view = view;
    bar.hidden = view === 'title';
    for (const b of bar.querySelectorAll('button')) {
      if (b.dataset.view === view || (view === 'read' && b.dataset.view === 'quests') || (view === 'battle' && b.dataset.view === 'hunt')) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    app.render();
    root.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  },
  async render() {
    const token = ++app.renderToken;
    let nodes;
    try {
      if (app.view === 'title') nodes = renderTitle();
      else if (app.view === 'status') nodes = renderStatus(app);
      else if (app.view === 'quests') nodes = renderQuests(app);
      else if (app.view === 'hunt') nodes = renderHunt(app);
      else if (app.view === 'party') nodes = renderParty(app);
      else if (app.view === 'menu') nodes = renderMenu(app);
      else if (app.view === 'battle') nodes = renderBattle(app);
      else if (app.view === 'result') nodes = questResultView(app, app.result.entry, app.result.r);
      else if (app.view === 'read') nodes = await renderReader(app, app.readEntry, app.replay);
    } catch (e) { nodes = [h('p', {}, 'Something went wrong loading this screen: ' + e.message)]; console.error(e); }
    if (token !== app.renderToken) return; // a newer render started while this one was loading
    root.replaceChildren(...(nodes || []).filter(Boolean));
  },
  startQuest(entry) { app.state.reading = { id: entry.id }; app.persist(true); app.read(entry, false); },
  read(entry, replay) { app.readEntry = entry; app.replay = replay; app.go('read'); },
  startBoss(entry) { beginBattle(app, { kind: 'boss', entry, enemies: [bossFor(entry)] }); },
  startHunt(zone) { beginBattle(app, { kind: 'hunt', zone, enemies: zoneEncounter(zone, level(app.state), makeRng()) }); },
  showQuestResult(entry, r) { app.result = { entry, r }; app.go('result'); }
};
bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && app.state) app.go(b.dataset.view); });

function renderTitle() {
  const saved = load();
  return [h('section', { class: 'title' },
    h('h1', {}, 'The Aethon Codex'), h('p', {}, 'Books 1–2 · more chapters coming'),
    h('div', { class: 'stack' },
      saved ? h('button', { class: 'btn', onclick: () => enter(saved) }, 'Continue') : null,
      h('button', { class: saved ? 'btn quiet' : 'btn', onclick: () => {
        if (saved && !confirm('Start over? Your saved game on this browser will be replaced.')) return;
        enter(newGame());
      } }, 'New Game')))];
}

async function enter(state) {
  app.state = state;
  app.chapters = await loadIndex();
  refreshBounties(state);
  app.persist(true);
  app.go('status');
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
applyReadingSize();
app.go('title');
window.__aethon = app; // for tests and debugging
