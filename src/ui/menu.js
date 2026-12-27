import { h } from './dom.js';
import { parseImport } from '../state.js';
import { musicOn, musicVolume, setMusicOn, setMusicVolume } from '../audio.js';

export function renderMenu(app) {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { app.state = parseImport(await f.text()); app.persist(true); app.toast('Save restored.'); app.go('status'); }
    catch (err) { app.toast(err.message); }
  } });
  return [h('h2', {}, 'Menu'), h('div', { class: 'stack' },
    h('section', { class: 'card' }, h('h3', {}, 'Music'),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: musicOn(), onchange: (e) => setMusicOn(e.target.checked) }), ' Play background music'),
      h('label', { class: 'row muted' }, 'Volume ', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: musicVolume(), 'aria-label': 'Music volume', style: 'flex:1',
        oninput: (e) => setMusicVolume(Number(e.target.value)) })),
      h('p', { class: 'muted' }, 'Tracks from Legends of Daybreak v2. Music loads only while you play and is not saved for offline use.')),
    h('button', { class: 'btn', onclick: () => app.persist() }, 'Save now'),
    h('button', { class: 'btn quiet', onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' })), download: 'aethon-codex-save.json' });
      a.click(); URL.revokeObjectURL(a.href);
    } }, 'Back up save (download)'),
    h('button', { class: 'btn quiet', onclick: () => file.click() }, 'Restore from backup'), file,
    h('button', { class: 'btn quiet', onclick: () => { app.persist(true); app.state = null; app.go('title'); } }, 'Title screen'))];
}
