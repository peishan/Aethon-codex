// Router and shared app context. Each screen is a function that returns DOM nodes for #app.
import { h, toast } from './ui/dom.js';
import { newGame, save, load, level, ensureCore } from './state.js';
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
import { initAudio, playMusic, musicForView } from './audio.js';
import { renderHud } from './ui/hud.js';
import { renderBattle, beginBattle } from './ui/battle.js';

const root = document.getElementById('app');
const hud = document.getElementById('hud');
const tabs = document.getElementById('tabs');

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
    hud.hidden = tabs.hidden = view === 'title';
    document.body.classList.toggle('in-game', view !== 'title');
    document.body.classList.toggle('in-story', view === 'read');
    for (const b of tabs.querySelectorAll('button')) {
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
    renderHud(app, hud);
    playMusic(app.view === 'title' ? 'story' : musicForView(app));
  },
  startQuest(entry) { app.state.reading = { id: entry.id }; app.persist(true); app.read(entry, false); },
  read(entry, replay) { app.readEntry = entry; app.replay = replay; app.go('read'); },
  startBoss(entry) { beginBattle(app, { kind: 'boss', entry, enemies: [bossFor(entry, app.state.active.length)] }); },
  startHunt(zone) { beginBattle(app, { kind: 'hunt', zone, enemies: zoneEncounter(zone, level(app.state), makeRng()) }); },
  showQuestResult(entry, r) { app.result = { entry, r }; app.go('result'); }
};
tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && app.state) app.go(b.dataset.view); });

// The splash: book cover, title, tagline and quote, then Enter the Codex (or Continue / New Game when there is a save).
function renderTitle() {
  const saved = load();
  const newGameBtn = (cls) => h('button', { class: cls, onclick: () => {
    if (saved && !confirm('Start over? Your saved game on this browser will be replaced.')) return;
    enter(newGame());
  } }, saved ? 'New Game' : 'Enter the Codex');
  return [h('section', { class: 'splash' },
    h('img', { class: 'splash-cover', src: 'assets/splash/cover.jpg', alt: 'The Aethon Codex, Book 1' }),
    h('h1', { class: 'splash-title' }, 'The Aethon Codex'),
    h('p', { class: 'splash-sub' }, 'Legends of Daybreak'),
    h('p', { class: 'splash-quote' }, '“Every story is a spell. Every spell is a promise. And some promises outlive the stars themselves.”'),
    h('div', { class: 'stack splash-btns' },
      saved ? h('button', { class: 'btn begin', onclick: () => enter(saved) }, 'Continue the Journey') : null,
      newGameBtn(saved ? 'btn quiet' : 'btn begin')))];
}

async function enter(state) {
  ensureCore(state);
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
initAudio();
app.go('title');
window.__aethon = app; // for tests and debugging
