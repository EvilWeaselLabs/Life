'use strict';

// Keeps this device's copy in step with a Life server: pull, merge, then push only when this device has newer records.
LF.Sync = (function () {
  const LINK = 'server';
  const STALL_MS = 15000;
  const EVERY_MS = 60000;
  let base = null;
  let rev = 0;
  let state = 'off';
  let detail = '';
  let busy = null;
  let again = false;
  let timer = 0;
  const listeners = [];

  function set(s, d) {
    state = s;
    detail = d || '';
    for (const fn of listeners) fn(state, detail);
  }

  // 'my-pi.tailnet.ts.net' becomes 'https://my-pi.tailnet.ts.net'; '' means the server that serves this page.
  function normalise(addr) {
    let a = String(addr || '').trim().replace(/\/+$/, '');
    if (a && !/^https?:\/\//i.test(a)) a = 'https://' + a;
    return a;
  }

  async function request(method, body) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), STALL_MS);
    try {
      const res = await fetch(base + '/data', {
        method, signal: stop.signal, cache: 'no-store', credentials: 'omit',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      });
      const json = await res.json().catch(() => null);
      if (res.status === 409 && json) return { conflict: true, json };
      if (!res.ok || !json) throw new Error('The Life server answered with an error (' + res.status + ')');
      return { json };
    } catch (err) {
      if (err instanceof TypeError || err.name === 'AbortError') throw Object.assign(new Error('Could not reach the Life server'), { offline: true });
      throw err;
    } finally {
      clearTimeout(t);
    }
  }

  async function load() {
    const link = await LF.Store.getKV(LINK);
    if (link && typeof link.base === 'string') { base = link.base; rev = link.rev || 0; }
    if (base == null) return false;
    start();
    return true;
  }

  // A page served by a Life server finds it without being told.
  async function detect() {
    if (base != null || !/^https?:$/.test(location.protocol)) return false;
    try {
      const res = await fetch('data', { cache: 'no-store', credentials: 'omit' });
      const json = res.ok ? await res.json() : null;
      if (!json || typeof json.rev !== 'number') return false;
    } catch (e) { return false; }
    await connect(new URL('.', location.href).href, true);
    return true;
  }

  async function connect(addr, quiet) {
    const prev = base;
    base = normalise(addr);
    rev = 0;
    try {
      const { json } = await request('GET');
      if (typeof json.rev !== 'number') throw new Error('That address is not a Life server');
    } catch (err) {
      base = prev;
      throw err;
    }
    await LF.Store.setKV(LINK, { base, rev });
    start();
    await sync();
    if (!quiet) LF.toast('Connected to the Life server');
  }

  async function disconnect() {
    base = null;
    rev = 0;
    clearInterval(timer);
    await LF.Store.setKV(LINK, null);
    set('off');
  }

  function start() {
    clearInterval(timer);
    timer = setInterval(() => { if (document.visibilityState === 'visible') sync(); }, EVERY_MS);
  }

  function sync() {
    if (base == null) return Promise.resolve();
    if (busy) { again = true; return busy; }
    busy = run().finally(() => {
      busy = null;
      if (again) { again = false; sync(); }
    });
    return busy;
  }

  async function run() {
    set('syncing');
    try {
      for (let tries = 0; tries < 4; tries++) {
        const { json } = await request('GET');
        const remote = LF.Store.normalise(json.data || {});
        const before = LF.Store.fingerprint(LF.Store.doc());
        const merged = LF.Store.merge(LF.Store.doc(), remote);
        if (LF.Store.fingerprint(merged) !== before) LF.Store.replace(merged);
        rev = json.rev;
        if (LF.Store.fingerprint(merged) === LF.Store.fingerprint(remote)) {
          await LF.Store.setKV(LINK, { base, rev });
          set('ok', new Date().toISOString());
          return;
        }
        const put = await request('PUT', { rev, data: merged });
        if (!put.conflict) {
          rev = put.json.rev;
          await LF.Store.setKV(LINK, { base, rev });
          set('ok', new Date().toISOString());
          return;
        }
      }
      throw new Error('The Life server kept changing; try again');
    } catch (err) {
      set(err.offline ? 'offline' : 'error', err.message);
    }
  }

  const soon = LF.debounce(() => sync(), 1200);

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  window.addEventListener('online', () => sync());

  return {
    load, detect, connect, disconnect, sync, soon,
    on: fn => listeners.push(fn),
    state: () => state,
    detail: () => detail,
    address: () => base,
    linked: () => base != null
  };
})();

// A JSON file that this device saves to after each change; only browsers with file access (Chrome, Edge) can do this.
LF.File = (function () {
  const LINK = 'file';
  let handle = null;
  const can = 'showSaveFilePicker' in window;

  async function load() {
    if (!can) return;
    handle = (await LF.Store.getKV(LINK)) || null;
  }

  async function permitted(ask) {
    if (!handle) return false;
    const opts = { mode: 'readwrite' };
    if (await handle.queryPermission(opts) === 'granted') return true;
    return ask ? (await handle.requestPermission(opts)) === 'granted' : false;
  }

  async function choose() {
    handle = await window.showSaveFilePicker({ suggestedName: 'life.json', types: [{ description: 'Life data', accept: { 'application/json': ['.json'] } }] });
    const existing = await (await handle.getFile()).text();
    if (existing.trim()) {
      try { LF.Store.mergeIn(JSON.parse(existing)); } catch (e) { /* an empty or foreign file is overwritten */ }
    }
    await LF.Store.setKV(LINK, handle);
    await write();
    LF.toast('Saving to ' + handle.name);
  }

  async function unlink() {
    handle = null;
    await LF.Store.setKV(LINK, null);
  }

  async function write() {
    if (!handle || !await permitted(false)) return;
    const w = await handle.createWritable();
    await w.write(JSON.stringify(LF.Store.snapshot(), null, 1));
    await w.close();
  }

  const soon = LF.debounce(() => write().catch(err => LF.toastError('Could not save the data file: ' + err.message)), 1500);

  return { can, load, choose, unlink, write, soon, permitted, name: () => handle ? handle.name : '' };
})();
