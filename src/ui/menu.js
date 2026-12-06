import { h } from './dom.js';
import { parseImport } from '../state.js';

export function renderMenu(app) {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { app.state = parseImport(await f.text()); app.persist(true); app.toast('Save restored.'); app.go('status'); }
    catch (err) { app.toast(err.message); }
  } });
  return [h('h2', {}, 'Menu'), h('div', { class: 'stack' },
    h('button', { class: 'btn', onclick: () => app.persist() }, 'Save now'),
    h('button', { class: 'btn quiet', onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' })), download: 'aethon-codex-save.json' });
      a.click(); URL.revokeObjectURL(a.href);
    } }, 'Back up save (download)'),
    h('button', { class: 'btn quiet', onclick: () => file.click() }, 'Restore from backup'), file,
    h('button', { class: 'btn quiet', onclick: () => { app.persist(true); app.state = null; app.go('title'); } }, 'Title screen'))];
}
