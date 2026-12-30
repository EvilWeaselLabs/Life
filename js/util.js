'use strict';
window.LF = window.LF || {};

LF.VERSION = '1.77';

// Small DOM builder: h('div', {class: 'x', onclick: fn}, child, 'text').
LF.h = function (tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c);
  return el;
};

LF.ICONS = {
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .8 3.2 2.5 3.5 5.2"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8C10.5 4 6.5 4 7 6.5S12 8 12 8zM12 8c1.5-4 5.5-4 5-1.5S12 8 12 8z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20.5 20.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chat: '<path d="M4 20l1.4-4.2A8 8 0 1 1 8.2 18.6z"/><path d="M9.5 9.5c.3 2 2.4 4.2 4.8 4.8l.9-1.2 1.6.7-.4 1.4c-3.6.3-7.4-3.5-7.1-7.1l1.4-.4.7 1.6z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  cake: '<path d="M4 20.5h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 15.5c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0M12 11.5V8M12 5.5c-.8-.8-.8-1.7 0-2.5.8.8.8 1.7 0 2.5z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  star: '<path d="M12 3.5l2.6 5.5 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.7l6-.7z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  repeat: '<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3"/>',
  sync: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M20 3.5v4h-4"/>',
  note: '<path d="M6 3.5h8.5l3.5 3.5v13.5H6z"/><path d="M9 11h6M9 14.5h6M9 18h4"/>',
  tag: '<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.3"/>',
  job: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M8 11H6.5v9.5h11V11H16"/>',
  partly: '<path d="M8 3.5v1.5M3.5 8H5M4.8 4.8l1 1M11.2 4.8l-1 1"/><path d="M5.8 10.4A3 3 0 1 1 11 7.6"/><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8.5 19.5z"/>',
  moon: '<path fill="currentColor" d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
  'partly-night': '<path fill="currentColor" d="M11.5 8.6A3.3 3.3 0 0 1 7.2 4a4.3 4.3 0 1 0 4.3 4.6z"/><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8.5 19.5z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.6A3.2 3.2 0 0 0 7 18.5z"/>',
  rain: '<path d="M7 14.5h10.5a3.8 3.8 0 0 0 .5-7.6 5.8 5.8 0 0 0-11.1 1.5A3.1 3.1 0 0 0 7 14.5z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
  snow: '<path d="M7 14.5h10.5a3.8 3.8 0 0 0 .5-7.6 5.8 5.8 0 0 0-11.1 1.5A3.1 3.1 0 0 0 7 14.5z"/><path d="M8.5 18.5h.01M12 20h.01M15.5 18.5h.01" stroke-width="2.4"/>',
  storm: '<path d="M7 14.5h10.5a3.8 3.8 0 0 0 .5-7.6 5.8 5.8 0 0 0-11.1 1.5A3.1 3.1 0 0 0 7 14.5z"/><path d="M12.5 15.5l-2 3.5h3l-2 3"/>',
  fog: '<path d="M7 12.5h10.5a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.5 1.4A2.9 2.9 0 0 0 7 12.5z"/><path d="M4.5 16h15M6.5 19.5h11"/>',
  network: '<circle cx="12" cy="5.5" r="2.3"/><circle cx="5.5" cy="18" r="2.3"/><circle cx="18.5" cy="18" r="2.3"/><path d="M10.9 7.5l-4.3 8.4M13.1 7.5l4.3 8.4M7.8 18h8.4"/>'
};

LF.icon = function (name, size) {
  const s = size || 22;
  return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (LF.ICONS[name] || '') + '</svg>';
};

LF.iconEl = function (name, size, cls) {
  return LF.h('span', { class: 'ic' + (cls ? ' ' + cls : ''), html: LF.icon(name, size) });
};

LF.toast = (function () {
  let timer = 0;
  // An action such as { label: 'Undo', fn } adds a button to the message.
  return function (msg, ms, isError, action) {
    const el = document.getElementById('toast');
    el.classList.toggle('error', !!isError);
    el.textContent = msg;
    if (action) el.append(LF.h('button', { class: 'toast-action', text: action.label, onclick: () => { clearTimeout(timer); el.classList.remove('show'); el.hidden = true; action.fn(); } }));
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(timer);
    timer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; }, 250);
    }, ms || 2600);
  };
})();

LF.toastError = function (msg, ms) { LF.toast(msg, ms || 5000, true); };

// Runs a deletion, then offers for a few seconds to put back every record it changed.
LF.undoable = function (message, fn) {
  const TYPES = ['contacts', 'events', 'gifts', 'jobs', 'calendars'];
  const before = {};
  for (const t of TYPES) before[t] = new Map(LF.Store.all(t).map(r => [r.id, JSON.stringify(r)]));
  fn();
  const back = [];
  for (const t of TYPES) for (const [id, was] of before[t]) {
    const now = LF.Store.get(t, id);
    if (!now || JSON.stringify(now) !== was) back.push([t, JSON.parse(was)]);
  }
  if (!back.length) return;
  LF.toast(message, 5000, false, { label: 'Undo', fn: () => { for (const [t, r] of back) LF.Store.put(t, r); LF.toast('Put back'); } });
};

LF.uid = function () {
  const r = crypto.getRandomValues(new Uint8Array(8));
  return Date.now().toString(36) + Array.from(r, b => b.toString(16).padStart(2, '0')).join('').slice(0, 8);
};

LF.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};

LF.fold = function (s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
};

LF.debounce = function (fn, ms) {
  let t = 0;
  return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
};

LF.money = function (n) {
  if (n == null || n === '' || isNaN(n)) return '';
  const v = Number(n);
  return (LF.settings().currency || '\u00a3') + (Number.isInteger(v) ? v : v.toFixed(2));
};

LF.PALETTE = ['#ff7a6b', '#f5b453', '#9bd46b', '#4fd1c5', '#63b3ed', '#a78bfa', '#f78fb3', '#a0aec0'];

LF.colourFor = function (str) {
  return LF.PALETTE[parseInt(LF.hashStr(str || '').slice(0, 6), 16) % LF.PALETTE.length];
};

// FNV-1a 32-bit, as hex.
LF.hashStr = function (str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
};

// A small square JPEG of an image, as a data URL.
LF.shrinkPhoto = async function (blob, size) {
  const bmp = await createImageBitmap(blob);
  const s = size || 240;
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = s;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, s, s);
  return c.toDataURL('image/jpeg', 0.82);
};

LF.download = function (name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
  const a = LF.h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

// Popup menu anchored to a button or opened at a point; one open at a time.
LF.menu = (function () {
  let el = null;

  function close() {
    if (el) { el.remove(); el = null; }
  }

  function open(content, at) {
    const anchor = at instanceof Element ? at : null;
    if (el && anchor && el.lfAnchor === anchor) { close(); return null; }
    close();
    el = LF.h('div', { class: 'popover', role: 'menu' }, content);
    el.lfAnchor = anchor;
    document.body.append(el);
    const w = el.offsetWidth, ht = el.offsetHeight, m = 10;
    let x, y;
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      x = r.right - w;
      y = r.bottom + 6;
      if (x < m) x = r.left;
      if (y + ht > window.innerHeight - m) y = r.top - ht - 6;
    } else {
      x = at.x;
      y = at.y + 12;
      if (y + ht > window.innerHeight - m) y = at.y - ht - 12;
    }
    el.style.left = Math.max(m, Math.min(window.innerWidth - w - m, x)) + 'px';
    el.style.top = Math.max(m, Math.min(window.innerHeight - ht - m, y)) + 'px';
    return el;
  }

  document.addEventListener('pointerdown', e => {
    if (el && !el.contains(e.target) && !(el.lfAnchor && el.lfAnchor.contains(e.target))) close();
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && el) { close(); e.stopPropagation(); }
  }, true);
  window.addEventListener('resize', close);

  return { open, close, isOpen: () => !!el };
})();

LF.menuItem = function (label, fn, cls) {
  return LF.h('button', { class: cls || '', text: label, onclick: () => { LF.menu.close(); fn(); } });
};

// Unsaved editor state on this device, keyed like 'jobs:new' or 'events:<id>'.
LF.drafts = (function () {
  const KEY = 'life.drafts';
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = m => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { LF.toastError('Could not keep the draft'); } };
  // Each entry is { rec, at }; 1.21 kept the record alone.
  const entry = d => d && d.at && 'rec' in d ? d : { rec: d, at: 0 };
  const changed = () => window.dispatchEvent(new Event('lf-drafts'));
  return {
    get: k => { const d = all()[k]; return d ? JSON.parse(JSON.stringify(entry(d).rec)) : null; },
    set: (k, rec) => { const m = all(); m[k] = { rec, at: Date.now() }; write(m); changed(); },
    clear: k => { const m = all(); if (k in m) { delete m[k]; write(m); changed(); } },
    // Drafts of one type, newest first: { key, id, rec, at }, where id is null for a new record.
    list: type => Object.entries(all()).filter(([k]) => k.startsWith(type + ':'))
      .map(([key, d]) => { const id = key.slice(type.length + 1); return Object.assign({ key, id: id === 'new' ? null : id }, entry(d)); })
      .sort((a, b) => b.at - a.at)
  };
})();

// The drafts of one type as a block of rows; open(id) reopens the editor, which restores the draft.
LF.draftBlock = function (type, label, open, cls) {
  const list = LF.drafts.list(type).filter(d => !d.id || LF.Store.get(type, d.id));
  if (!list.length) return null;
  const ago = at => { const m = Math.round((Date.now() - at) / 60000); return !at ? 'earlier' : m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : LF.D.fmt(LF.D.key(new Date(at))); };
  return LF.h('section', { class: 'block drafts' + (cls ? ' ' + cls : '') }, LF.h('h3', { text: 'Drafts' }),
    LF.h('div', { class: 'card' }, list.map(d => LF.h('div', { class: 'job-row draft-row' },
      LF.h('span', { class: 'draft-icon', html: LF.icon('edit', 18) }),
      LF.h('button', { class: 'job-text', onclick: () => open(d.id) },
        LF.h('span', { class: 'person-name', text: label(d.rec) || 'Untitled' }),
        LF.h('span', { class: 'person-sub', text: (d.id ? 'Changes' : 'New') + ' \u00b7 kept ' + ago(d.at) })),
      LF.h('button', { class: 'icon-btn small', html: LF.icon('trash', 16), title: 'Discard draft', 'aria-label': 'Discard draft', onclick: () => { LF.drafts.clear(d.key); LF.toast('Draft discarded'); } })))));
};

// A modal sheet: bottom sheet on a phone, centred dialog on a laptop.
// With opts.draft { key, read, restored, discard }, a tap outside or Escape keeps unsaved changes as a draft.
LF.sheet = (function () {
  const stack = [];

  function open(opts) {
    const d = opts.draft;
    // how: 'dismiss' for a tap outside or Escape, which keeps a draft; anything else drops it.
    const close = how => {
      const i = stack.indexOf(api);
      if (i < 0) return;
      if (d) {
        const now = how === 'dismiss' ? d.read() : null;
        if (now && (d.restored || JSON.stringify(now) !== start)) { LF.drafts.set(d.key, now); LF.toast('Kept as a draft'); }
        else LF.drafts.clear(d.key);
      }
      stack.splice(i, 1);
      wrap.classList.remove('show');
      setTimeout(() => wrap.remove(), 200);
      if (opts.onclose) opts.onclose();
    };
    const head = LF.h('div', { class: 'sheet-head' },
      LF.h('button', { class: 'text-btn', text: opts.cancel || 'Cancel', onclick: () => close() }),
      LF.h('div', { class: 'sheet-title', text: opts.title || '' }),
      opts.done ? LF.h('button', { class: 'text-btn strong', text: opts.doneLabel || 'Done', onclick: async () => { if (await opts.done() !== false) close(); } }) : LF.h('span', { class: 'sheet-spacer' }));
    const note = d && d.restored ? LF.h('div', { class: 'draft-note' }, LF.h('span', { class: 'grow', text: 'Draft restored' }),
      LF.h('button', { type: 'button', class: 'text-btn', text: 'Discard', onclick: () => { close(); if (d.discard) d.discard(); } })) : null;
    const body = LF.h('div', { class: 'sheet-body' }, note, opts.body);
    const box = LF.h('div', { class: 'sheet' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || '' }, head, body);
    const wrap = LF.h('div', { class: 'sheet-wrap' }, box);
    wrap.addEventListener('pointerdown', e => { if (e.target === wrap) wrap.lfDown = true; });
    wrap.addEventListener('click', e => { if (e.target === wrap && wrap.lfDown) close('dismiss'); wrap.lfDown = false; });
    document.body.append(wrap);
    void wrap.offsetWidth;
    wrap.classList.add('show');
    const api = { close, body, box };
    const start = d ? JSON.stringify(d.read()) : '';
    stack.push(api);
    const first = body.querySelector('[autofocus]');
    if (first && matchMedia('(pointer: fine)').matches) setTimeout(() => first.focus(), 60);
    return api;
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && stack.length && !LF.menu.isOpen()) { stack[stack.length - 1].close('dismiss'); e.stopPropagation(); }
  });

  return { open, isOpen: () => stack.length > 0 };
})();

LF.confirm = function (message, okLabel, danger) {
  return new Promise(resolve => {
    let answered = false;
    const s = LF.sheet.open({
      title: '',
      body: LF.h('div', { class: 'confirm' },
        LF.h('p', { text: message }),
        LF.h('div', { class: 'confirm-row' },
          LF.h('button', { class: 'pill-btn ghost', text: 'Cancel', onclick: () => s.close() }),
          LF.h('button', { class: 'pill-btn' + (danger ? ' danger' : ''), text: okLabel || 'OK', onclick: () => { answered = true; s.close(); } }))),
      onclose: () => resolve(answered)
    });
  });
};

// Reminder times, in days before.
LF.LEADS = [[0, 'On the day'], [1, '1 day'], [2, '2 days'], [3, '3 days'], [7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [30, '1 month'], [42, '6 weeks'], [60, '2 months']];

LF.leadLabel = function (d) {
  const l = LF.LEADS.find(x => x[0] === d);
  return l ? l[1] : d + ' days';
};

// '1 month, 1 week and 1 day before', with 'on the day' last.
LF.leadText = function (list) {
  const ds = [...new Set(list)].sort((a, b) => b - a);
  const before = ds.filter(d => d > 0).map(LF.leadLabel);
  const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  if (!ds.length) return 'No reminders';
  if (!before.length) return 'On the day';
  return join(before) + ' before' + (ds.includes(0) ? ', and on the day' : '');
};

// Chips to switch reminder times on and off; onchange gets the list, longest first.
LF.leadPicker = function (selected, onchange) {
  let chosen = new Set(selected || []);
  const box = LF.h('div', { class: 'chips lead-picker' });
  const value = () => [...chosen].sort((a, b) => b - a);
  for (const [d, label] of LF.LEADS) {
    box.append(LF.h('button', { type: 'button', class: 'chip' + (chosen.has(d) ? ' on' : ''), text: label, 'aria-pressed': String(chosen.has(d)), onclick: e => {
      if (chosen.has(d)) chosen.delete(d); else chosen.add(d);
      e.currentTarget.classList.toggle('on', chosen.has(d));
      e.currentTarget.setAttribute('aria-pressed', String(chosen.has(d)));
      if (onchange) onchange(value());
    } }));
  }
  box.lfValue = value;
  return box;
};

// A Back button for full pages; goes to fallback when the page was opened directly.
LF.backBar = function (fallback) {
  return LF.h('div', { class: 'back-bar' }, LF.h('button', { class: 'back-btn', onclick: () => LF.App.back(fallback) }, LF.iconEl('back', 20), LF.h('span', { text: 'Back' })));
};

// Calls onswipe(-1) for a swipe to the right and onswipe(1) for a swipe to the left, by touch or two-finger trackpad.
LF.swipe = (function () {
  // One trackpad listener on the window, for whichever view is showing: after a redraw the browser can keep sending wheel events to the removed element until the pointer moves.
  let current = null, sum = 0, used = false, quiet = 0, last = 0;
  // A horizontal list that scrolls by itself, such as the month pills, never swipes the view.
  const own = t => t && t.closest && t.closest('[data-noswipe]');
  window.addEventListener('wheel', e => {
    if (!current || !current.el.isConnected) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || own(e.target)) return;
    const r = current.el.getBoundingClientRect();
    const inside = current.el.contains(e.target) || !e.target.isConnected || (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
    if (!inside) return;
    e.preventDefault();
    const size = Math.abs(e.deltaX);
    // A sudden rise after the glide has slowed is a new swipe.
    if (used && last < 8 && size > last * 2 + 6) { used = false; sum = 0; }
    last = size;
    clearTimeout(quiet);
    quiet = setTimeout(() => { sum = 0; used = false; last = 0; }, 250);
    if (used) return;
    sum += e.deltaX;
    if (Math.abs(sum) > 60) { used = true; current.onswipe(sum > 0 ? 1 : -1); }
  }, { passive: false });
  return function (el, onswipe) {
    current = { el, onswipe };
    let x = 0, y = 0, on = false;
    el.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || own(e.target)) { on = false; return; }
      on = true; x = e.touches[0].clientX; y = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchend', e => {
      if (!on) return;
      on = false;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onswipe(dx < 0 ? 1 : -1);
    }, { passive: true });
  };
})();

// A short buzz: vibrate where the browser allows it, else tap a hidden switch, which iPhone Safari answers with a haptic.
LF.haptic = (function () {
  let label = null;
  return function () {
    if (navigator.vibrate) { navigator.vibrate(8); return; }
    if (!label) {
      label = LF.h('label', { class: 'haptic', 'aria-hidden': 'true' }, LF.h('input', { type: 'checkbox', switch: true, tabindex: -1 }));
      document.body.append(label);
    }
    label.click();
  };
})();

// Drag to reorder a container's items: press and hold on touch, or press and move with a mouse; drop(from, to) gets the indexes.
LF.sortable = function (box, opts) {
  const items = () => [...box.children].filter(el => el.matches(opts.item));
  const grab = t => { const hd = t.closest && t.closest(opts.handle || opts.item); const el = hd && hd.closest(opts.item); return el && el.parentElement === box ? el : null; };
  let start = null, drag = null, timer = 0, scroller = 0, skipClick = false;
  const EASE = 'transform .2s cubic-bezier(.2, .8, .2, 1)';
  function begin() {
    const el = start.el, r = el.getBoundingClientRect();
    drag = { el, from: items().indexOf(el), y: start.y, grab: start.y - r.top, h: r.height };
    box.classList.add('sorting');
    el.classList.add('dragging');
    el.style.transition = 'none';
    place();
    LF.haptic();
    // Scrolls the page while held near the top or bottom edge.
    scroller = setInterval(() => {
      // A held item the page has redrawn away has nothing left to move.
      if (!drag.el.isConnected) { end(); return; }
      const edge = drag.y < 70 ? -1 : drag.y > innerHeight - 90 ? 1 : 0;
      if (edge) { scrollBy(0, edge * 12); move(drag.y); }
    }, 16);
  }
  // Where the held item's top would be for the pointer, in the box's own space.
  const wantTop = () => drag.y - drag.grab - box.getBoundingClientRect().top - box.clientTop;
  // Keeps the held item under the pointer, lifted above the rest.
  function place() {
    drag.el.style.transform = 'translateY(' + (wantTop() - drag.el.offsetTop) + 'px) scale(1.02)';
  }
  function move(y) {
    drag.y = y;
    const mid = wantTop() + drag.h / 2;
    const others = items().filter(o => o !== drag.el);
    const n = others.filter(o => mid > o.offsetTop + o.offsetHeight / 2).length;
    if (items().indexOf(drag.el) !== n) {
      // The others slide from where they were to their new places.
      const before = others.map(o => o.offsetTop);
      if (others[n]) others[n].before(drag.el); else others[others.length - 1].after(drag.el);
      others.forEach((o, i) => {
        const d = before[i] - o.offsetTop;
        if (!d) return;
        o.style.transition = 'none';
        o.style.transform = 'translateY(' + d + 'px)';
        void o.offsetWidth;
        o.style.transition = EASE;
        o.style.transform = '';
      });
    }
    place();
  }
  function end() {
    clearTimeout(timer);
    start = null;
    if (!drag) return false;
    clearInterval(scroller);
    const d = drag, to = items().indexOf(d.el);
    drag = null;
    // Settles into its place, then saves.
    d.el.style.transition = EASE;
    d.el.style.transform = '';
    setTimeout(() => {
      d.el.classList.remove('dragging');
      box.classList.remove('sorting');
      for (const o of items()) { o.style.transition = ''; o.style.transform = ''; }
      if (to !== d.from && d.el.isConnected) opts.drop(d.from, to);
    }, 200);
    return true;
  }
  // Mouse: a drag starts once the pointer moves a few pixels.
  const mmove = e => {
    if (!start) return;
    if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) { begin(); getSelection().removeAllRanges(); }
    if (drag) { e.preventDefault(); move(e.clientY); }
  };
  const mup = e => {
    removeEventListener('pointermove', mmove);
    removeEventListener('pointerup', mup);
    removeEventListener('pointercancel', mup);
    removeEventListener('blur', mup);
    if (end() && e.type === 'pointerup') { skipClick = true; setTimeout(() => { skipClick = false; }, 0); }
  };
  box.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button) return;
    const el = grab(e.target);
    if (!el) return;
    start = { el, x: e.clientX, y: e.clientY };
    addEventListener('pointermove', mmove);
    addEventListener('pointerup', mup);
    // A cancelled pointer or a window losing focus also ends the drag, as no pointerup follows.
    addEventListener('pointercancel', mup);
    addEventListener('blur', mup);
  });
  // The browser's own drag of a photo or link would cancel the pointer.
  box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('click', e => { if (skipClick) { e.preventDefault(); e.stopPropagation(); skipClick = false; } }, true);
  // Touch: a drag starts after holding still; moving first scrolls as usual.
  box.addEventListener('touchstart', e => {
    // A second finger is a different gesture, so a pending hold is dropped.
    if (e.touches.length !== 1) { if (!drag) { clearTimeout(timer); start = null; } return; }
    const el = grab(e.target);
    if (!el) return;
    start = { el, x: e.touches[0].clientX, y: e.touches[0].clientY };
    timer = setTimeout(begin, 350);
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (drag) { e.preventDefault(); move(t.clientY); }
    else if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) { clearTimeout(timer); start = null; }
  }, { passive: false });
  const tend = e => { if (end() && e.cancelable) e.preventDefault(); };
  box.addEventListener('touchend', tend);
  box.addEventListener('touchcancel', tend);
  return box;
};

// Two fingers pulled apart over a container's items open a gap there; letting go once it is wide enough calls add(index).
LF.spread = function (box, opts) {
  const READY = 44, MOST = 64;
  const items = () => [...box.children].filter(el => el.matches(opts.item));
  const ys = e => [e.touches[0].clientY, e.touches[1].clientY];
  let s = null;
  box.addEventListener('touchstart', e => {
    if (e.touches.length !== 2 || s) return;
    const [a, b] = ys(e), mid = (a + b) / 2, list = items();
    if (!list.length) return;
    const n = list.filter(el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 < mid; }).length;
    const gap = LF.h('div', { class: 'spread-gap' }, LF.h('span', { text: 'Pull apart to add' }));
    if (list[n]) list[n].before(gap); else list[list.length - 1].after(gap);
    s = { n, d0: Math.abs(a - b), gap, ready: false };
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!s || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = ys(e);
    const size = Math.max(0, Math.min(MOST, Math.abs(a - b) - s.d0));
    s.gap.style.height = size + 'px';
    const ready = size >= READY;
    if (ready !== s.ready) {
      s.ready = ready;
      s.gap.classList.toggle('ready', ready);
      s.gap.firstChild.textContent = ready ? 'Let go to add a job' : 'Pull apart to add';
      if (ready) LF.haptic();
    }
  }, { passive: false });
  // Lifting either finger ends it; a cancelled touch never adds.
  const end = e => {
    if (!s || e.touches.length > 1) return;
    const done = s;
    s = null;
    if (done.ready && e.type === 'touchend') { done.gap.remove(); opts.add(done.n); return; }
    done.gap.style.transition = 'height .15s';
    done.gap.style.height = '0px';
    setTimeout(() => done.gap.remove(), 160);
  };
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
  return box;
};

// Form field helpers for the editors.
LF.field = function (label, input, hint) {
  return LF.h('label', { class: 'field' }, LF.h('span', { class: 'field-label', text: label }), input, hint ? LF.h('span', { class: 'field-hint', text: hint }) : null);
};

LF.input = function (value, props) {
  return LF.h('input', Object.assign({ type: 'text', value: value == null ? '' : value, autocomplete: 'off' }, props || {}));
};

LF.select = function (value, options, props) {
  const el = LF.h('select', props || {}, options.map(o => LF.h('option', { value: o[0], text: o[1] })));
  el.value = value == null ? '' : value;
  return el;
};

LF.avatar = function (c, size) {
  const s = size || 40;
  const name = LF.People ? LF.People.name(c) : (c.first || '');
  const style = 'width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * 0.4) + 'px;';
  if (c.photo) return LF.h('span', { class: 'avatar', style: style + 'background-image:url("' + c.photo + '")' });
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  return LF.h('span', { class: 'avatar initials', style: style + 'background:' + LF.colourFor(c.id) + '33;color:' + LF.colourFor(c.id), text: initials });
};
