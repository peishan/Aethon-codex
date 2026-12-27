import { h } from './dom.js';
import { parseImport } from '../state.js';
import { musicOn, musicVolume, setMusicOn, setMusicVolume } from '../audio.js';

export function renderMenu(app) {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { app.state = parseImport(await f.text()); app.persist(true); app.toast('Save restored.'); app.go('status'); }
    catch (err) { app.toast(err.message); }
  } });
  const st = app.state.stats, lvl = app.level();
  const row = (icon, title, sub, btn) => h('div', { class: 'set-row' }, h('span', { class: 'set-ic', 'aria-hidden': 'true' }, icon), h('div', { class: 'set-t' }, h('div', {}, title), h('div', { class: 'muted' }, sub)), btn);
  return [h('h2', {}, 'Menu'),
    h('section', { class: 'set-card' }, h('h3', {}, 'Your journey'),
      h('div', { class: 'tiles' },
        [['Level', lvl], ['Chapters', app.state.completed.length], ['Battles', st.battles], ['Kills', st.kills], ['Bosses', st.bossKills], ['Party', app.state.party.length]]
          .map(([k, v]) => h('div', { class: 'tile' }, h('div', { class: 'tile-v' }, v), h('div', { class: 'tile-k' }, k))))),
    h('section', { class: 'set-card' }, h('h3', {}, 'Sound'),
      h('label', { class: 'set-row' }, h('span', { class: 'set-ic', 'aria-hidden': 'true' }, '🎵'), h('div', { class: 'set-t' }, 'Background music'),
        h('input', { type: 'checkbox', class: 'switch', checked: musicOn(), 'aria-label': 'Play background music', onchange: (e) => setMusicOn(e.target.checked) })),
      h('label', { class: 'set-row' }, h('span', { class: 'set-ic', 'aria-hidden': 'true' }, '🔊'), h('div', { class: 'set-t' }, 'Volume'),
        h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: musicVolume(), 'aria-label': 'Music volume', class: 'vol', oninput: (e) => setMusicVolume(Number(e.target.value)) })),
      h('p', { class: 'muted fine' }, 'Tracks from Legends of Daybreak v2. Music streams while you play and is not saved for offline use.')),
    h('section', { class: 'set-card' }, h('h3', {}, 'Save data'),
      row('💾', 'Save now', 'The game also saves automatically.', h('button', { class: 'btn', onclick: () => app.persist() }, 'Save')),
      row('⬇️', 'Back up', 'Download your save as a file.', h('button', { class: 'btn quiet', onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' })), download: 'aethon-codex-save.json' });
        a.click(); URL.revokeObjectURL(a.href);
      } }, 'Download')),
      row('⬆️', 'Restore', 'Load a backup file. Replaces this save.', h('button', { class: 'btn quiet', onclick: () => file.click() }, 'Choose file')), file),
    h('a', { class: 'btn wide comic-btn', href: 'comic/index.html' }, '📖 Read the comic (Books 1–6)'),
    h('button', { class: 'btn quiet wide', onclick: () => { app.persist(true); app.state = null; app.go('title'); } }, '⌂ Title screen')];
}
