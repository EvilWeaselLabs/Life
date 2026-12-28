'use strict';

// The whole of Life is one JSON document, kept in IndexedDB on each device and merged record by record.
LF.Store = (function () {
  const TYPES = ['contacts', 'events', 'gifts', 'jobs', 'calendars'];
  const BUILT_IN = [
    { id: 'personal', name: 'Personal', colour: '#f5b453' },
    { id: 'birthdays', name: 'Birthdays and dates', colour: '#f78fb3', fixed: true },
    { id: 'holidays', name: 'Holidays and occasions', colour: '#63b3ed', fixed: true },
    { id: 'jobs', name: 'Jobs', colour: '#68d391', fixed: true }
  ];
  const SETTINGS = { theme: 'system', accent: 'orange', font: 'sans', weekStart: 1, clock: '24', giftLead: [30, 7, 1], giftJob: 7, christmasGifts: true, currency: '\u00a3', ahead: 60 };
  const TOMBSTONE_DAYS = 180;

  let doc = blank();
  const listeners = [];
  let dbp = null;

  function blank() {
    return { format: 'life', version: 1, contacts: [], events: [], gifts: [], jobs: [], calendars: [], settings: { updated: 0 } };
  }

  function open() {
    if (!dbp) {
      dbp = new Promise((resolve, reject) => {
        const r = indexedDB.open('life', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    }
    return dbp;
  }

  async function kv(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  }

  const getKV = k => kv('readonly', s => s.get(k));
  const setKV = (k, v) => kv('readwrite', s => s.put(v, k));

  async function load() {
    const saved = await getKV('doc');
    doc = normalise(saved || blank());
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  function normalise(d) {
    const out = blank();
    if (!d || typeof d !== 'object') return out;
    for (const t of TYPES) out[t] = Array.isArray(d[t]) ? d[t].filter(r => r && r.id) : [];
    out.settings = Object.assign({ updated: 0 }, d.settings || {});
    return out;
  }

  // Writes once per burst of changes, before the page can close.
  let saving = false;
  function save() {
    if (saving) return;
    saving = true;
    queueMicrotask(() => {
      saving = false;
      setKV('doc', doc).catch(err => LF.toastError('Could not save on this device: ' + err.message));
    });
  }

  function changed(fromSync) {
    save();
    for (const fn of listeners) fn(fromSync);
  }

  function all(type) {
    return doc[type].filter(r => !r.deleted);
  }

  function get(type, id) {
    return doc[type].find(r => r.id === id && !r.deleted) || null;
  }

  function put(type, rec) {
    const now = Date.now();
    rec.id = rec.id || LF.uid();
    rec.created = rec.created || now;
    rec.updated = Math.max(now, (rec.updated || 0) + 1);
    delete rec.deleted;
    const i = doc[type].findIndex(r => r.id === rec.id);
    if (i >= 0) doc[type][i] = rec; else doc[type].push(rec);
    changed();
    return rec;
  }

  function putMany(type, recs) {
    const now = Date.now();
    for (const rec of recs) {
      rec.id = rec.id || LF.uid();
      rec.created = rec.created || now;
      rec.updated = now;
      const i = doc[type].findIndex(r => r.id === rec.id);
      if (i >= 0) doc[type][i] = rec; else doc[type].push(rec);
    }
    changed();
  }

  // Deleted records stay as small markers so other devices learn about the deletion.
  function remove(type, id) {
    const i = doc[type].findIndex(r => r.id === id);
    if (i < 0) return;
    doc[type][i] = { id, deleted: true, updated: Math.max(Date.now(), (doc[type][i].updated || 0) + 1) };
    if (type === 'contacts') {
      for (const g of all('gifts')) {
        const ids = g.contactIds || (g.contactId ? [g.contactId] : []);
        if (!ids.includes(id)) continue;
        const rest = ids.filter(x => x !== id);
        if (!rest.length && !g.eventId) { remove('gifts', g.id); continue; }
        const left = Object.assign({}, g, { contactIds: rest });
        delete left.contactId;
        if (!rest.length) delete left.contactIds;
        put('gifts', left);
      }
      for (const j of all('jobs')) if ((j.contactIds || []).includes(id)) put('jobs', Object.assign({}, j, { contactIds: j.contactIds.filter(x => x !== id) }));
    }
    changed();
  }

  function settings() {
    return Object.assign({}, SETTINGS, doc.settings);
  }

  function setSetting(k, v) {
    doc.settings = Object.assign({}, doc.settings, { [k]: v, updated: Date.now() });
    changed();
  }

  // Built-in calendars plus any the user changed or added.
  function calendars() {
    const own = new Map(doc.calendars.map(c => [c.id, c]));
    const out = BUILT_IN.map(b => { const o = own.get(b.id); return o && o.deleted && !b.fixed ? null : Object.assign({}, b, o && !o.deleted ? o : {}, { fixed: b.fixed }); }).filter(Boolean);
    for (const c of doc.calendars) if (!c.deleted && !BUILT_IN.some(b => b.id === c.id)) out.push(c);
    return out;
  }

  function calendarMap() {
    const m = {};
    for (const c of calendars()) m[c.id] = c;
    return m;
  }

  function putCalendar(cal) {
    const rec = Object.assign({}, cal);
    delete rec.fixed;
    put('calendars', rec);
  }

  // Newest edit of each record wins; settings merge as one record.
  function merge(a, b) {
    const out = blank();
    for (const t of TYPES) {
      const m = new Map();
      for (const r of a[t] || []) m.set(r.id, r);
      for (const r of b[t] || []) {
        const have = m.get(r.id);
        if (!have || (r.updated || 0) > (have.updated || 0)) m.set(r.id, r);
      }
      const cutoff = Date.now() - TOMBSTONE_DAYS * LF.D.DAY;
      out[t] = [...m.values()].filter(r => !r.deleted || r.updated > cutoff);
    }
    const sa = a.settings || {}, sb = b.settings || {};
    out.settings = (sb.updated || 0) > (sa.updated || 0) ? sb : sa;
    return out;
  }

  function mergeIn(other) {
    doc = merge(doc, normalise(other));
    changed(true);
  }

  function replace(other) {
    doc = normalise(other);
    changed(true);
  }

  function snapshot() {
    return JSON.parse(JSON.stringify(Object.assign({}, doc, { exported: new Date().toISOString() })));
  }

  // Stable text of the records, for telling whether two copies differ.
  function fingerprint(d) {
    const parts = TYPES.map(t => (d[t] || []).map(r => r.id + ':' + (r.updated || 0)).sort().join(','));
    parts.push(String((d.settings || {}).updated || 0));
    return LF.hashStr(parts.join('|'));
  }

  function isEmpty() {
    return !all('contacts').length && !all('events').length && !all('gifts').length;
  }

  return {
    load, all, get, put, putMany, remove, settings, setSetting, calendars, calendarMap, putCalendar,
    merge, mergeIn, replace, snapshot, fingerprint, isEmpty, getKV, setKV, normalise,
    doc: () => doc,
    on: fn => listeners.push(fn)
  };
})();

LF.settings = () => LF.Store.settings();
