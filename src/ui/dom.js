// Tiny DOM helpers shared by every screen.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

export const meter = (cls, cur, max) => h('div', { class: 'meter ' + cls, role: 'meter', 'aria-valuenow': cur, 'aria-valuemin': 0, 'aria-valuemax': max },
  h('i', { style: `width:${Math.max(0, Math.min(100, (cur / Math.max(1, max)) * 100))}%` }));

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
}

// An image that removes itself if the file is missing, so art stays optional.
export const art = (src, alt, cls) => h('img', { class: cls, src, alt, loading: 'lazy', onerror: (e) => e.target.remove() });
