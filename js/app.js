'use strict';

// Start-up, navigation, the sidebar, settings and import and export.
LF.App = (function () {
  const h = LF.h, D = LF.D;
  const $ = id => document.getElementById(id);
  const ACCENTS = [['orange', 'Orange', '#ff8a3d'], ['amber', 'Amber', '#f5b453'], ['coral', 'Coral', '#ff6b6b'], ['rose', 'Rose', '#f472b6'],
    ['violet', 'Violet', '#a78bfa'], ['blue', 'Blue', '#60a5fa'], ['teal', 'Teal', '#2dd4bf'], ['green', 'Green', '#84cc16']];
  const TABS = [['today', 'Today', 'sun'], ['calendar', 'Calendar', 'calendar'], ['jobs', 'Jobs', 'job'], ['people', 'People', 'people'], ['gifts', 'Gifts', 'gift'], ['weather', 'Weather', 'partly']];
  let route = ['today'];
  let miniMonth = D.today().slice(0, 7) + '-01';
  let drawQueued = false;
  let moved = false;

  async function start() {
    try { await LF.Store.load(); }
    catch (err) { console.error(err); LF.toastError('Could not open storage on this device: ' + err.message, 8000); }
    applyTheme();
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
    buildShell();

    LF.Store.on(fromSync => {
      applyTheme();
      queueDraw();
      if (!fromSync) LF.Sync.soon();
      LF.File.soon();
    });
    LF.Sync.on(drawSync);
    window.addEventListener('lf-drafts', queueDraw);
    window.addEventListener('lf-weather', queueDraw);
    LF.Weather.start();
    window.addEventListener('hashchange', () => { moved = true; readRoute(); draw(true); });
    window.addEventListener('resize', LF.debounce(() => { if (route[0] === 'calendar') draw(); }, 200));
    document.addEventListener('keydown', keys);
    // The page stays at one size: no pinch zoom on iPhone, which ignores the viewport's own setting.
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    setInterval(() => { if (document.visibilityState === 'visible' && !LF.sheet.isOpen()) queueDraw(); }, 5 * 60000);

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      LF.Update.start().catch(err => console.warn('Offline cache unavailable', err));
    }

    readRoute();
    draw(true);
    drawSync();

    try { await LF.File.load(); } catch (err) { console.error(err); }
    try { if (!await LF.Sync.load()) await LF.Sync.detect(); else LF.Sync.sync(); }
    catch (err) { console.error(err); }
  }

  function applyTheme() {
    const t = LF.settings().theme;
    const accent = ACCENTS.find(a => a[0] === LF.settings().accent) || ACCENTS[0];
    document.documentElement.style.setProperty('--accent-base', accent[2]);
    const dark = t === 'dark' || (t === 'system' && !matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.font = LF.settings().font || 'sans';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0b0b0c' : '#f7f6f2';
  }

  function buildShell() {
    const navLinks = cls => TABS.map(([r, label, icon]) => h('a', { class: cls, href: '#/' + r, 'data-route': r }, LF.iconEl(icon, 22), h('span', { text: label })));
    $('nav').replaceChildren(...navLinks('nav-link'));
    $('tabbar').replaceChildren(...navLinks('tab'));
    document.querySelectorAll('[data-icon]').forEach(b => b.insertAdjacentHTML('afterbegin', LF.icon(b.dataset.icon)));
    $('btn-search').onclick = $('btn-search-top').onclick = () => LF.Search.open();
    $('btn-settings').onclick = $('btn-menu-top').onclick = () => settings();
    $('sync-status').onclick = $('sync-dot-top').onclick = e => syncMenu(e.currentTarget);
    $('version').textContent = $('top-version').textContent = 'v' + LF.VERSION;
  }

  function readRoute() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    route = parts.length && (TABS.some(t => t[0] === parts[0]) || ['tags', 'connections', 'day', 'event'].includes(parts[0])) ? parts : ['today'];
  }

  function queueDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => { drawQueued = false; draw(false); });
  }

  // Draws the current view; a redraw after a data change keeps the scroll position.
  function draw(navigated) {
    const main = $('main');
    const keep = navigated ? null : { win: window.scrollY, inner: [...main.querySelectorAll('.people-list, .people-detail, .week-scroll')].map(el => el.scrollTop) };
    const section = route[0] === 'tags' || route[0] === 'connections' ? 'people' : route[0] === 'day' || route[0] === 'event' ? 'calendar' : route[0];
    document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('on', a.dataset.route === section));
    // How many jobs are due, on the Jobs tab.
    const dueJobs = LF.Jobs.due(D.today()).length;
    document.querySelectorAll('[data-route="jobs"]').forEach(a => { let b = a.querySelector('.tab-count'); if (!b) { b = h('b', { class: 'tab-count' }); a.append(b); } b.textContent = dueJobs || ''; b.hidden = !dueJobs; });
    document.body.dataset.route = route[0];
    const tab = TABS.find(t => t[0] === section);
    $('top-title').textContent = route[0] === 'tags' ? 'Tags' : route[0] === 'connections' ? 'Connections' : tab ? tab[1] : 'Life';
    try {
      if (route[0] === 'calendar') LF.Calendar.render(main, route.slice(1));
      else if (route[0] === 'day') LF.Calendar.dayPage(main, route[1]);
      else if (route[0] === 'event') LF.Events.page(main, route[1], route[2]);
      else if (route[0] === 'people') LF.People.render(main, route[1]);
      else if (route[0] === 'tags') LF.Tags.render(main, route[1]);
      else if (route[0] === 'connections') LF.Connections.render(main, route[1]);
      else if (route[0] === 'gifts') LF.Gifts.render(main);
      else if (route[0] === 'jobs') LF.Jobs.render(main);
      else if (route[0] === 'weather') LF.Weather.render(main, route[1]);
      else LF.Today.render(main);
    } catch (err) {
      console.error(err);
      main.replaceChildren(h('p', { class: 'pad error-text', text: 'Something went wrong drawing this page: ' + err.message }));
    }
    if (keep) {
      window.scrollTo(0, keep.win);
      [...main.querySelectorAll('.people-list, .people-detail, .week-scroll')].forEach((el, i) => { if (keep.inner[i] != null) el.scrollTop = keep.inner[i]; });
    } else if (navigated && route[0] !== 'calendar') {
      window.scrollTo(0, 0);
    }
    drawSidebar();
  }

  function drawSidebar() {
    if (route[0] === 'calendar') miniMonth = LF.Calendar.cursor().slice(0, 7) + '-01';
    const today = D.today();
    const y = D.year(miniMonth), m = D.month(miniMonth);
    const start = D.weekStart(miniMonth);
    const map = LF.Occ.byDay(LF.Occ.between(start, D.add(start, 41)));
    const ws = LF.settings().weekStart;
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = D.add(start, i);
      if (i >= 35 && D.month(d) !== m) break;
      const n = (map[d] || []).length;
      cells.push(h('a', { class: 'mm-day' + (D.month(d) !== m ? ' out' : '') + (d === today ? ' today' : '') + (route[0] === 'calendar' && d === LF.Calendar.cursor() ? ' sel' : ''), href: '#/calendar/' + (LF.Calendar.view() === 'year' ? 'month' : LF.Calendar.view()) + '/' + d },
        h('span', { text: D.day(d) }), n ? h('i', { style: 'background:' + map[d][0].colour }) : null));
    }
    $('mini-month').replaceChildren(
      h('div', { class: 'mm-head' },
        h('b', { text: D.MONTHS[m - 1] + ' ' + y }),
        h('button', { class: 'icon-btn small', html: LF.icon('back', 16), 'aria-label': 'Previous month', onclick: () => { miniMonth = D.addMonths(miniMonth, -1); drawSidebar(); } }),
        h('button', { class: 'icon-btn small', html: LF.icon('next', 16), 'aria-label': 'Next month', onclick: () => { miniMonth = D.addMonths(miniMonth, 1); drawSidebar(); } })),
      h('div', { class: 'mm-grid' }, Array.from({ length: 7 }, (_, i) => h('span', { class: 'mm-dow', text: D.DAYS[(ws + i) % 7][0] })), cells));
    $('cal-list').replaceChildren(h('div', { class: 'side-label', text: 'Calendars' }), ...LF.Store.calendars().map(c =>
      h('label', { class: 'cal-toggle', style: '--c:' + c.colour },
        h('input', { type: 'checkbox', checked: !c.hidden, onchange: e => { c.hidden = !e.target.checked; LF.Store.putCalendar(c); } }),
        h('span', { class: 'cal-box' }), h('span', { text: c.name }))));
  }

  // The sync dot's menu: where things stand, Sync now, and the sync settings.
  function syncMenu(anchor) {
    const st = LF.Sync.state();
    if (st === 'off') { settings('sync'); return; }
    const status = h('div', { class: 'menu-note', text: anchor.title });
    const now = h('button', { text: st === 'syncing' ? 'Syncing...' : 'Sync now', disabled: st === 'syncing', onclick: async () => {
      now.disabled = true;
      now.textContent = 'Syncing...';
      await LF.Sync.sync();
      LF.menu.close();
      const after = LF.Sync.state();
      if (after === 'ok') LF.toast('Synced');
      else LF.toastError(after === 'offline' ? 'Server not reachable; changes are kept' : LF.Sync.detail() || 'Sync problem');
    } });
    LF.menu.open([status, now, LF.menuItem('Sync settings', () => settings('sync'))], anchor);
  }

  function drawSync() {
    const st = LF.Sync.state();
    const text = { off: 'On this device only', ok: 'Synced with your Life server', syncing: 'Syncing', offline: 'Server not reachable; changes are kept', error: LF.Sync.detail() || 'Sync problem' }[st];
    for (const el of [$('sync-status'), $('sync-dot-top')]) {
      el.dataset.state = st;
      el.title = text;
    }
    $('sync-text').textContent = st === 'ok' && LF.Sync.detail() ? 'Synced ' + new Date(LF.Sync.detail()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : text;
  }

  function keys(e) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!LF.sheet.isOpen()) LF.Search.open(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || LF.sheet.isOpen()) return;
    if (e.key === '/') { e.preventDefault(); LF.Search.open(); }
    else if (e.key === 'n') { e.preventDefault(); LF.Events.edit(null, { date: route[0] === 'calendar' ? LF.Calendar.cursor() : D.today() }); }
    else if (e.key === 'p') { e.preventDefault(); LF.People.edit(null); }
    else if (e.key === 'g') { e.preventDefault(); LF.Gifts.edit(null); }
    else if (e.key >= '1' && e.key <= String(TABS.length)) location.hash = '#/' + TABS[+e.key - 1][0];
    else if (route[0] === 'calendar' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const btn = document.querySelector('.cal-nav .icon-btn[aria-label="' + (e.key === 'ArrowLeft' ? 'Previous' : 'Next') + '"]');
      if (btn) btn.click();
    } else if (route[0] === 'calendar' && e.key === 't') LF.Calendar.go(null, D.today());
  }

  function pickFile(accept) {
    return new Promise(resolve => {
      const input = h('input', { type: 'file', accept, hidden: true });
      input.onchange = () => { resolve(input.files[0] || null); input.remove(); };
      document.body.append(input);
      input.click();
    });
  }

  async function importVCard() {
    const file = await pickFile('.vcf,text/vcard,text/x-vcard');
    if (!file) return;
    try {
      const r = await LF.VCard.importText(await file.text());
      LF.toast(r.found ? r.added + ' added, ' + r.updated + ' updated, from ' + r.found + ' contacts' : 'No contacts found in that file', 4000);
      if (r.added) location.hash = '#/people';
    } catch (err) {
      console.error(err);
      LF.toastError('Could not read that file: ' + err.message);
    }
  }

  async function importJSON() {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!data || data.format !== 'life') throw new Error('this is not a Life backup');
    } catch (err) { LF.toastError('Could not read that file: ' + err.message); return; }
    if (LF.Store.isEmpty()) { LF.Store.replace(data); LF.Sync.soon(); LF.toast('Backup restored'); return; }
    const s = LF.sheet.open({
      title: 'Restore backup',
      body: h('div', { class: 'confirm' },
        h('p', { text: 'This device already has data. Merge keeps the newest version of each person, event and gift from both. Replace throws away what is here first.' }),
        h('div', { class: 'confirm-row' },
          h('button', { class: 'pill-btn ghost', text: 'Replace', onclick: async () => {
            s.close();
            if (await LF.confirm('Replace everything on this device with the backup? Anything not in the backup is lost' + (LF.Sync.linked() ? ' here, and the server keeps its own copy until the next sync merges them.' : '.'), 'Replace', true)) { LF.Store.replace(data); LF.Sync.soon(); LF.toast('Backup restored'); }
          } }),
          h('button', { class: 'pill-btn', text: 'Merge', onclick: () => { s.close(); LF.Store.mergeIn(data); LF.Sync.soon(); LF.toast('Backup merged'); } })))
    });
  }

  function exportJSON() {
    LF.download('life-' + D.today() + '.json', JSON.stringify(LF.Store.snapshot(), null, 1));
  }

  // Settings; part opens one section, such as 'sync'.
  function settings(part) {
    const s = LF.settings();
    const set = (k, v) => LF.Store.setSetting(k, v);
    const seg = (k, opts) => h('div', { class: 'seg small' }, opts.map(([v, label]) => h('button', { type: 'button', class: String(s[k]) === String(v) ? 'on' : '', text: label, onclick: e => { set(k, v); e.target.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); } })));
    const row = (label, control, hint) => h('div', { class: 'set-row' }, h('div', null, h('div', { text: label }), hint ? h('div', { class: 'field-hint', text: hint }) : null), control);

    // The town for weather, looked up when it changes; empty turns weather off.
    function weatherRow() {
      const p = LF.Weather.place();
      const hint = h('div', { class: 'field-hint', text: p ? p.name : 'Type a town to show the weather on Today and the calendar' });
      const input = LF.input(p ? p.name.split(', ')[0] : '', { placeholder: 'Town', autocapitalize: 'words', class: 'town-input' });
      let last = input.value;
      const apply = async () => {
        const v = input.value.trim();
        if (v === last) return;
        last = v;
        if (!v) { set('weather', null); hint.textContent = 'Weather is off'; return; }
        hint.textContent = 'Looking up ' + v + '\u2026';
        try {
          const r = await LF.Weather.find(v);
          if (!r) { hint.textContent = 'Could not find ' + v; return; }
          set('weather', r);
          hint.textContent = r.name;
          LF.Weather.refresh(true);
        } catch (e) { hint.textContent = 'Could not look that up; check the connection'; last = ''; }
      };
      input.addEventListener('change', apply);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
      return h('div', { class: 'set-row' }, h('div', null, h('div', { text: 'Weather' }), hint), input);
    }

    const calBox = h('div', { class: 'cal-edit' });
    const drawCals = () => calBox.replaceChildren(...LF.Store.calendars().map(c => {
      const nameIn = LF.input(c.name, { 'aria-label': 'Calendar name', disabled: c.fixed ? true : null });
      nameIn.addEventListener('change', () => { if (nameIn.value.trim()) { c.name = nameIn.value.trim(); LF.Store.putCalendar(c); } });
      const swatches = h('div', { class: 'swatches' }, LF.PALETTE.map(col => h('button', { type: 'button', class: 'swatch' + (col === c.colour ? ' on' : ''), style: 'background:' + col, 'aria-label': 'Colour', onclick: () => { c.colour = col; LF.Store.putCalendar(c); drawCals(); } })));
      return h('div', { class: 'cal-edit-row' },
        h('span', { class: 'cal-dot', style: 'background:' + c.colour }), nameIn, swatches,
        c.fixed ? h('span', { class: 'sheet-spacer' }) : h('button', { type: 'button', class: 'icon-btn small', html: LF.icon('trash', 16), 'aria-label': 'Delete calendar', onclick: async () => {
          const n = LF.Store.all('events').filter(e => e.calendar === c.id).length;
          if (n && !await LF.confirm('Delete ' + c.name + '? Its ' + n + ' events move to Personal.', 'Delete', true)) return;
          for (const ev of LF.Store.all('events').filter(e => e.calendar === c.id)) { ev.calendar = 'personal'; LF.Store.put('events', ev); }
          LF.Store.remove('calendars', c.id);
          drawCals();
        } }));
    }), h('button', { type: 'button', class: 'add-line', onclick: () => { LF.Store.putCalendar({ id: LF.uid(), name: 'New calendar', colour: LF.PALETTE[LF.Store.calendars().length % LF.PALETTE.length] }); drawCals(); } }, LF.iconEl('plus', 16), 'Add calendar'));
    drawCals();

    const addr = LF.input(LF.Sync.address() || '', { placeholder: 'your-pi.your-network.ts.net', inputmode: 'url', autocapitalize: 'off', spellcheck: 'false' });
    const syncBox = h('div', { class: 'sync-box' });
    const drawSyncBox = () => {
      const linked = LF.Sync.linked();
      syncBox.replaceChildren(
        h('p', { class: 'field-hint', text: linked ? 'Linked to ' + (LF.Sync.address() || 'the server this page came from') + '. ' + $('sync-text').textContent + '.' : 'A Life server keeps one shared copy, on your own Raspberry Pi or computer, so your phone and laptop both read and change the same data. This device keeps working offline and catches up later.' }),
        linked ? h('div', { class: 'confirm-row left' },
          h('button', { type: 'button', class: 'pill-btn', text: 'Sync now', onclick: async () => { await LF.Sync.sync(); drawSyncBox(); } }),
          h('button', { type: 'button', class: 'pill-btn ghost', text: 'Unlink', onclick: async () => { await LF.Sync.disconnect(); drawSyncBox(); LF.toast('This device keeps its copy and stops syncing'); } }))
          : h('form', { class: 'inline-form', onsubmit: async e => {
            e.preventDefault();
            try { await LF.Sync.connect(addr.value); drawSyncBox(); } catch (err) { LF.toastError(err.message); }
          } }, addr, h('button', { class: 'pill-btn', text: 'Connect' })));
    };
    drawSyncBox();

    const fileBox = LF.File.can ? h('div', null,
      h('p', { class: 'field-hint', text: LF.File.name() ? 'Saving a copy to ' + LF.File.name() + ' after each change.' : 'Keep a JSON copy in a file on this computer, saved after each change.' }),
      h('div', { class: 'confirm-row left' },
        h('button', { type: 'button', class: 'pill-btn ghost', text: LF.File.name() ? 'Choose another file' : 'Choose a file', onclick: async () => { try { await LF.File.choose(); sheet.close(); settings('data'); } catch (err) { if (err.name !== 'AbortError') LF.toastError(err.message); } } }),
        LF.File.name() ? h('button', { type: 'button', class: 'text-btn', text: 'Stop', onclick: async () => { await LF.File.unlink(); sheet.close(); settings('data'); } }) : null)) : null;
    if (LF.File.name()) LF.File.permitted(false).then(ok => { if (!ok && fileBox) fileBox.prepend(h('button', { type: 'button', class: 'pill-btn', text: 'Allow saving to ' + LF.File.name(), onclick: async () => { if (await LF.File.permitted(true)) { LF.File.write(); LF.toast('Saving again'); } } })); });

    const sec = (id, title, ...kids) => h('section', { class: 'set-sec', id: 'set-' + id }, h('h3', { text: title }), kids);
    const body = h('div', { class: 'settings' },
      sec('look', 'Appearance',
        row('Mode', seg('theme', [['system', 'System'], ['dark', 'Dark'], ['light', 'Light']])),
        row('Typeface', seg('font', [['mixed', 'Mixed'], ['serif', 'Serif'], ['sans', 'Sans']]), 'Mixed has serif headings'),
        row('Colour', h('div', { class: 'accent-swatches' }, ACCENTS.map(([id, label, col]) => h('button', { type: 'button', class: 'swatch' + ((s.accent || 'orange') === id ? ' on' : ''), style: 'background:' + col, title: label, 'aria-label': label, onclick: e => {
          set('accent', id);
          e.target.parentElement.querySelectorAll('.swatch').forEach(b => b.classList.toggle('on', b === e.target));
        } }))))),
      sec('cal', 'Calendar',
        row('Week starts on', seg('weekStart', [[1, 'Monday'], [0, 'Sunday']])),
        row('Clock', seg('clock', [['24', '24 hour'], ['12', '12 hour']])),
        weatherRow(),
        row('Look ahead on Today', LF.select(String(s.ahead), [['30', '30 days'], ['60', '60 days'], ['90', '90 days'], ['180', '6 months']], { onchange: e => set('ahead', +e.target.value) })),
        calBox),
      sec('gifts', 'Gifts',
        h('div', { class: 'set-row stack' },
          h('div', null, h('div', { text: 'Gift reminders' }), h('div', { class: 'field-hint', text: 'Before birthdays, Christmas and events that need a gift. Choose any number; each shows on Today from the earliest.' })),
          LF.leadPicker(s.giftLead, v => set('giftLead', v))),
        row('Gift jobs', LF.select(String(s.giftJob == null ? 7 : s.giftJob), [['-1', 'Off'], ['0', 'On the day'], ['1', '1 day before'], ['3', '3 days before'], ['7', '1 week before'], ['14', '2 weeks before'], ['30', '1 month before']], { onchange: e => set('giftJob', +e.target.value) }), 'A job to find a gift, until one is bought'),
        row('Christmas gifts', h('input', { type: 'checkbox', class: 'switch', checked: s.christmasGifts, onchange: e => set('christmasGifts', e.target.checked) }), 'For everyone with gift reminders on'),
        row('Currency symbol', LF.input(s.currency, { maxlength: 3, class: 'tiny-input', onchange: e => set('currency', e.target.value.trim()) }))),
      sec('sync', 'Life server', syncBox),
      sec('data', 'Data',
        fileBox,
        h('div', { class: 'button-list' },
          h('button', { type: 'button', onclick: exportJSON }, LF.iconEl('note', 18), 'Export a backup (JSON)'),
          h('button', { type: 'button', onclick: () => { sheet.close(); importJSON(); } }, LF.iconEl('sync', 18), 'Restore or merge a backup'),
          h('button', { type: 'button', onclick: () => { sheet.close(); importVCard(); } }, LF.iconEl('people', 18), 'Import contacts (.vcf)'),
          LF.Sample.has() ? h('button', { type: 'button', onclick: () => { LF.Sample.clear(); sheet.close(); LF.toast('Example data removed'); } }, LF.iconEl('trash', 18), 'Remove the example data') : null,
          h('button', { type: 'button', class: 'danger', onclick: async () => {
            if (!await LF.confirm('Erase all people, events and gifts on this device?' + (LF.Sync.linked() ? ' The erase also reaches your Life server on the next sync.' : ' Export a backup first if you might want them back.'), 'Erase everything', true)) return;
            for (const t of ['gifts', 'events', 'contacts']) for (const r of LF.Store.all(t)) LF.Store.remove(t, r.id);
            sheet.close();
          } }, LF.iconEl('trash', 18), 'Erase everything')),
        h('p', { class: 'field-hint', text: 'Everything is kept in this browser on this device. Each device has its own copy unless it is linked to a Life server.' })),
      sec('keys', 'Keyboard', h('div', { class: 'keys' },
        [['/ or Cmd K', 'Search'], ['N', 'New event'], ['P', 'New person'], ['G', 'New gift'], ['1 to 4', 'Today, Calendar, People, Gifts'], ['Left, Right', 'Previous, next in the calendar'], ['T', 'Back to today in the calendar']].map(([k, v]) => h('div', null, h('kbd', { text: k }), h('span', { text: v }))))),
      h('p', { class: 'field-hint center', text: 'Life v' + LF.VERSION }));
    const sheet = LF.sheet.open({ title: 'Settings', body, cancel: 'Close', wide: true, onclose: () => queueDraw() });
    if (part) requestAnimationFrame(() => { const el = body.querySelector('#set-' + part); if (el) el.scrollIntoView({ block: 'start' }); });
  }

  // Goes back within the app, or to fallback when this page was the first one opened.
  function back(fallback) {
    if (moved) history.back();
    else location.hash = fallback;
  }

  return { start, settings, importVCard, importJSON, exportJSON, back, redraw: queueDraw };
})();

LF.App.start();
