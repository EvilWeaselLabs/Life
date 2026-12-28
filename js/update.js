'use strict';

// Registers the offline cache, looks for new releases, and offers them on the version label.
LF.Update = (function () {
  const h = LF.h;
  let reg = null, asked = false, offered = null;

  const ask = w => new Promise(resolve => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => resolve(String(e.data || ''));
    w.postMessage('version', [ch.port2]);
    setTimeout(() => resolve(''), 1500);
  });

  async function offer(w) {
    if (offered === w) return;
    offered = w;
    const v = await ask(w);
    const label = v ? 'Update to v' + v : 'Update';
    const btn = text => h('button', { class: 'update-btn', text, title: label, onclick: apply });
    document.getElementById('version').replaceChildren(btn(label));
    document.getElementById('top-version').replaceChildren(btn('Update'));
    LF.toast((v ? 'Life v' + v : 'A new version') + ' is ready: tap Update');
  }

  function apply() {
    if (!reg || !reg.waiting) { location.reload(); return; }
    asked = true;
    reg.waiting.postMessage('skip');
  }

  const check = () => { if (reg && reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting); };
  const look = () => { if (reg) reg.update().then(check, () => {}); };

  async function start() {
    reg = await navigator.serviceWorker.register('sw.js');
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') check(); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look(); });
    setInterval(look, 30 * 60000);
    check();
  }

  return { start };
})();
