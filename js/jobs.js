'use strict';

// Jobs: things to do by a date or none, grouped in lists if wanted, that stay until done or dropped, with a history of finished ones.
LF.Jobs = (function () {
  const h = LF.h, D = LF.D;
  let showHistory = false;
  let showLater = false;
  const openLists = new Set();

  const open = () => LF.Store.all('jobs').filter(j => !j.finished).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.created || 0) - (b.created || 0));
  const history = () => LF.Store.all('jobs').filter(j => j.finished).sort((a, b) => b.finished - a.finished);
  const peopleOf = j => (j.contactIds || []).map(id => LF.Store.get('contacts', id)).filter(Boolean);

  // Place of a dated job among the jobs shown on the same day; unplaced ones follow, by date.
  const byDay = (a, b) => (a.dayOrder != null ? a.dayOrder : 1e15) - (b.dayOrder != null ? b.dayOrder : 1e15) || (a.date || '').localeCompare(b.date || '') || (a.created || 0) - (b.created || 0);

  // Open jobs dated on or before today in their day order, with the gift jobs showing today.
  function due(today) {
    return open().filter(j => j.date && j.date <= today).sort(byDay).concat(giftJobs(today, today));
  }

  // A card of jobs for one day that can be dragged into order; gift jobs stay at the end.
  function dayCard(jobs, today, cls) {
    const real = jobs.filter(j => !j.gift);
    return LF.sortable(h('div', { class: cls || 'card' }, jobs.map(j => row(j, today))), { item: '.job-row:not(.gift-job)', drop: (a, b) => moveJob(real, a, b, 'dayOrder') });
  }

  // Gift jobs: worked out from occasions without a bought gift, shown from some days before until the day.
  // Ticking one off saves a finished job with the same id, which stops it coming back.
  let finding = false;
  function giftJobs(from, to) {
    const lead = LF.settings().giftJob;
    const today = D.today();
    // Occasions read the calendar, which asks for gift jobs in turn.
    if (finding || lead == null || lead < 0 || to < today) return [];
    const start = from > today ? from : today;
    finding = true;
    let occs;
    try { occs = LF.Gifts.occasions(start, D.diff(start, D.add(to, lead))); } finally { finding = false; }
    const out = [];
    for (const o of occs) {
      if (o.state === 'bought' || o.state === 'given') continue;
      const shown = D.add(o.date, -lead) > today ? D.add(o.date, -lead) : today;
      if (shown < from || shown > to) continue;
      const id = 'gift-' + (o.ev ? o.ev.id + '-' + o.date : o.contact.id + '-' + o.name.toLowerCase().replace(/[^a-z]/g, '') + '-' + o.year);
      if (LF.Store.get('jobs', id)) continue;
      const people = o.ev ? o.people : [o.contact];
      out.push({ id, title: 'Find a gift for ' + (o.ev ? o.name : LF.People.shortName(o.contact)), date: shown, occasionDate: o.date, contactIds: people.map(c => c.id), gift: o, created: 0 });
    }
    return out;
  }

  // Opens a new gift for a gift job's person and occasion.
  function giftFor(j) {
    const o = j.gift;
    if (o.ev) LF.Gifts.edit(null, { eventId: o.ev.id, occasion: o.ev.title, year: o.year, contactIds: (o.ev.people || []).slice() });
    else LF.Gifts.edit(null, { contactIds: [o.contact.id], occasion: o.name, year: o.year });
  }

  const giftWhen = j => (j.gift.ev ? '' : j.gift.name + ' ') + D.fmt(j.occasionDate, 'day') + ' \u00b7 ' + D.rel(j.occasionDate);

  // The day an open job shows on in the calendar: its own date, today once that has passed, or none without a date.
  function shownOn(j, today) {
    if (!j.date) return null;
    return j.date < today ? today : j.date;
  }

  // Names of the job lists in use, in the saved order, then any others by name.
  function lists() {
    const names = new Set(LF.Store.all('jobs').filter(j => !j.finished && j.list).map(j => j.list));
    const saved = (LF.settings().jobListOrder || []).filter(n => names.has(n));
    const rest = [...names].filter(n => !saved.includes(n)).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    return saved.concat(rest);
  }

  // Place of a job within its list, or among the undated jobs in no list.
  const rank = j => j.order != null ? j.order : j.created || 0;
  const byRank = (a, b) => rank(a) - rank(b);

  // Moves one job between its new neighbours, renumbering the group only when there is no room.
  // key is order for a list place, or dayOrder for a place among the jobs on one day.
  function moveJob(group, from, to, key) {
    key = key || 'order';
    const rank = j => j[key] != null ? j[key] : key === 'order' ? j.created || 0 : 1e15;
    const moved = group[from], rest = group.filter(j => j !== moved);
    const prev = rest[to - 1], next = rest[to];
    const order = prev && next ? (rank(prev) + rank(next)) / 2 : prev ? rank(prev) + 1000 : next ? rank(next) - 1000 : 0;
    if (group.every(j => j[key] != null || key === 'order') && (!prev || order > rank(prev)) && (!next || order < rank(next))) { LF.Store.put('jobs', Object.assign({}, moved, { [key]: order })); return; }
    rest.splice(to, 0, moved);
    rest.forEach((j, i) => { if (j[key] !== i * 1000) LF.Store.put('jobs', Object.assign({}, j, { [key]: i * 1000 })); });
  }

  // An order for a new job at a place in a group, renumbering the group when there is no room.
  function orderAt(group, n) {
    const prev = group[n - 1], next = group[n];
    if (!prev && !next) return 0;
    if (!prev) return rank(next) - 1000;
    if (!next) return rank(prev) + 1000;
    const o = (rank(prev) + rank(next)) / 2;
    if (o > rank(prev) && o < rank(next)) return o;
    group.forEach((j, i) => { if (j.order !== i * 1000) LF.Store.put('jobs', Object.assign({}, j, { order: i * 1000 })); });
    return n * 1000 - 500;
  }

  function moveList(from, to) {
    const names = lists();
    names.splice(to, 0, names.splice(from, 1)[0]);
    LF.Store.setSetting('jobListOrder', names);
  }

  const REPEATS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['fortnightly', 'Every 2 weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']];
  const repeatText = r => (REPEATS.find(x => x[0] === r) || [])[1] || '';

  // A repeating job's next date after d that is later than today; monthly and yearly keep to the day of the month it was set for.
  function nextDate(d, r, dayOfMonth) {
    const months = (x, n) => { const m = D.addMonths(x, n); return D.make(D.year(m), D.month(m), Math.min(dayOfMonth || D.day(x), D.daysIn(D.year(m), D.month(m)))); };
    const step = x => r === 'daily' ? D.add(x, 1) : r === 'weekdays' ? D.add(x, D.weekday(x) === 5 ? 3 : D.weekday(x) === 6 ? 2 : 1)
      : r === 'weekly' ? D.add(x, 7) : r === 'fortnightly' ? D.add(x, 14) : r === 'monthly' ? months(x, 1) : months(x, 12);
    const today = D.today();
    let n = step(d);
    while (n <= today) n = step(n);
    return n;
  }

  function finish(j, outcome) {
    if (j.gift) j = { id: j.id, title: j.title, date: j.occasionDate, contactIds: j.contactIds, gift: true };
    // A repeating job leaves this time in the history and moves on to its next date.
    if (j.repeat && j.date) {
      const next = nextDate(j.date, j.repeat, j.repeatDay);
      const past = Object.assign({}, j, { id: LF.uid(), finished: Date.now(), outcome });
      for (const k of ['repeat', 'repeatDay', 'order', 'created', 'updated']) delete past[k];
      LF.Store.put('jobs', past);
      const fresh = Object.assign({}, j, { date: next });
      if (j.items) fresh.items = j.items.map(x => ({ text: x.text }));
      LF.Store.put('jobs', fresh);
      LF.haptic();
      LF.toast((outcome === 'done' ? 'Done: ' : 'Not done: ') + j.title + '. Next ' + D.fmt(next));
      return;
    }
    LF.Store.put('jobs', Object.assign({}, j, { finished: Date.now(), outcome }));
    LF.haptic();
    LF.toast(outcome === 'done' ? 'Done: ' + j.title : 'Not done: ' + j.title);
  }

  function reopen(j) {
    // A gift job comes back by itself once its finished record is gone.
    if (j.gift) { LF.Store.remove('jobs', j.id); return; }
    const rec = Object.assign({}, j);
    delete rec.finished;
    delete rec.outcome;
    LF.Store.put('jobs', rec);
  }

  function whenText(j, today) {
    if (!j.date) return j.list || 'No date';
    if (j.date < today) return 'Since ' + D.fmt(j.date) + ' (' + D.rel(j.date).toLowerCase() + ')';
    return D.fmt(j.date, 'day') + ' \u00b7 ' + D.rel(j.date);
  }

  // One open job: a tick to finish it, and the rest opens it; bare leaves out the list.
  function row(j, today, bare) {
    const ppl = peopleOf(j);
    const late = j.date && j.date < today;
    const todo = j.items && j.items.length ? j.items.filter(x => x.done).length + '/' + j.items.length + ' done' : '';
    const sub = [j.gift ? giftWhen(j) : j.date ? whenText(j, today) + (j.list && !bare ? ' \u00b7 ' + j.list : '') : bare ? '' : whenText(j, today), todo, j.gift ? '' : ppl.map(LF.People.shortName).join(', ')].filter(Boolean).join(' \u00b7 ');
    return h('div', { class: 'job-row' + (late ? ' late' : '') + (j.gift ? ' gift-job' : '') },
      h('button', { class: 'job-tick', 'aria-label': 'Done: ' + j.title, title: 'Done', onclick: () => finish(j, 'done') }, LF.iconEl('check', 16)),
      h('button', { class: 'job-text', onclick: () => edit(j) },
        h('span', { class: 'person-name' }, j.gift ? LF.iconEl('gift', 14, 'job-gift-icon') : null, j.title, j.repeat && j.date ? h('span', { class: 'job-repeat', title: repeatText(j.repeat) }, LF.iconEl('repeat', 13)) : null),
        sub ? h('span', { class: 'person-sub', text: sub }) : null),
      ppl.length ? h('span', { class: 'avatar-stack' }, ppl.slice(0, 3).map(c => h('a', { class: 'avatar-link', href: '#/people/' + c.id, title: LF.People.name(c), 'aria-label': 'Open ' + LF.People.name(c) }, LF.avatar(c, 24)))) : null);
  }

  function historyRow(j) {
    const ppl = peopleOf(j);
    const done = j.outcome === 'done';
    return h('div', { class: 'job-row finished' },
      h('span', { class: 'job-mark ' + (done ? 'done' : 'dropped'), title: done ? 'Done' : 'Not done' }, LF.iconEl(done ? 'check' : 'close', 14)),
      h('span', { class: 'job-text' },
        h('span', { class: 'person-name', text: j.title }),
        h('span', { class: 'person-sub', text: (done ? 'Done ' : 'Not done ') + D.fmt(D.key(new Date(j.finished))) + (j.date ? ' \u00b7 was for ' + D.fmt(j.date) : '') + (ppl.length ? ' \u00b7 ' + ppl.map(LF.People.shortName).join(', ') : '') })),
      h('button', { class: 'text-btn small', text: 'Reopen', onclick: () => reopen(j) }),
      h('button', { class: 'icon-btn small', html: LF.icon('trash', 16), title: 'Delete from history', 'aria-label': 'Delete from history', onclick: async e => {
        if (await LF.confirm('Delete "' + j.title + '" from the history?', 'Delete', true, e.currentTarget)) LF.undoable('Deleted ' + j.title, () => LF.Store.remove('jobs', j.id));
      } }));
  }

  function render(main) {
    main.className = 'view jobs';
    const today = D.today();
    const list = open();
    const late = list.filter(j => j.date && j.date < today).sort(byDay);
    const now = list.filter(j => j.date === today).sort(byDay).concat(giftJobs(today, today));
    const later = list.filter(j => j.date && j.date > today).sort((a, b) => a.date.localeCompare(b.date) || byDay(a, b));
    const days = [];
    for (const j of later) { if (!days.length || days[days.length - 1][0].date !== j.date) days.push([]); days[days.length - 1].push(j); }
    const todo = list.filter(j => !j.date && !j.list).sort(byRank);
    const past = history();
    const section = (title, items) => items.length ? h('section', { class: 'block' }, h('h3', { text: title }), dayCard(items, today)) : null;
    const folder = name => {
      const items = list.filter(j => j.list === name).sort(byRank);
      if (!items.length) return null;
      const shown = openLists.has(name);
      return h('div', { class: 'job-list' + (shown ? ' open' : '') },
        h('button', { class: 'job-list-head', 'aria-expanded': String(shown), onclick: () => { shown ? openLists.delete(name) : openLists.add(name); render(main); } },
          LF.iconEl('next', 16, 'job-list-arrow'), h('span', { class: 'grow', text: name }),
          listPeople(name).length ? h('span', { class: 'avatar-stack' }, listPeople(name).slice(0, 3).map(id => LF.avatar(LF.Store.get('contacts', id), 22))) : null,
          h('span', { class: 'muted', text: String(items.length) })),
        shown ? LF.spread(LF.sortable(h('div', { class: 'job-list-body' }, items.map(j => row(j, today, true)),
          h('div', { class: 'job-list-tools' },
            h('button', { class: 'text-btn', onclick: () => edit(null, { list: name }) }, LF.iconEl('plus', 16), 'Add'),
            h('button', { class: 'text-btn', text: 'Edit list', onclick: () => renameList(name) }))), { item: '.job-row', drop: (a, b) => moveJob(items, a, b) }), { item: '.job-row', add: n => edit(null, { list: name, order: orderAt(items, n) }) }) : null);
    };
    const folders = lists().map(folder).filter(Boolean);
    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-top' },
        h('div', { class: 'list-head' }, h('h1', { text: 'Jobs' }), h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'Add a job', 'aria-label': 'Add a job', onclick: () => edit(null) }))),
      list.length ? null : h('p', { class: 'muted pad-s', text: 'Nothing to do. Add a job with +; it shows on its day in the calendar and stays on today until you tick it off. A job without a date, or with a list, goes under Lists.' }),
      LF.draftBlock('jobs', r => r.title, id => edit(id ? LF.Store.get('jobs', id) : null)),
      section('Overdue', late), section('Today', now),
      later.length ? h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'Coming up' }),
          h('button', { class: 'text-btn', text: showLater ? 'Hide' : 'Show ' + later.length, onclick: () => { showLater = !showLater; render(main); } })),
        showLater ? h('div', { class: 'card' }, days.map(d => dayCard(d, today, 'job-day'))) : null) : null,
      h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'Lists' }),
          h('span', { class: 'block-tools' },
            h('button', { class: 'text-btn', text: 'New list', onclick: newList }),
            h('button', { class: 'icon-btn small', html: LF.icon('plus', 18), title: 'Add a job without a date', 'aria-label': 'Add a job without a date', onclick: () => edit(null, { date: '' }) }))),
        todo.length || folders.length ? null : h('p', { class: 'muted pad-s', text: 'Jobs without a date, for ideas to act on some day, and lists to group jobs in. Give one a date to schedule it too.' }),
        todo.length ? LF.spread(LF.sortable(h('div', { class: 'card' }, todo.map(j => row(j, today, true))), { item: '.job-row', drop: (a, b) => moveJob(todo, a, b) }), { item: '.job-row', add: n => edit(null, { date: '', order: orderAt(todo, n) }) }) : null,
        folders.length ? LF.sortable(h('div', { class: 'card job-lists' }, folders), { item: '.job-list', handle: '.job-list-head', drop: moveList }) : null),
      past.length ? h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'History' }),
          h('button', { class: 'text-btn', text: showHistory ? 'Hide' : 'Show ' + past.length, onclick: () => { showHistory = !showHistory; render(main); } })),
        showHistory ? h('div', { class: 'card' }, past.map(historyRow)) : null) : null));
  }

  function edit(j, preset) {
    if (j && j.gift && !j.finished) { giftFor(j); return; }
    const isNew = !j;
    const key = 'jobs:' + (j ? j.id : 'new');
    const draft = LF.drafts.get(key);
    const rec = draft || (j ? Object.assign({}, j) : Object.assign({ date: preset && 'list' in preset ? '' : D.today() }, preset || {}));
    if (!j && !draft && rec.list && !rec.contactIds) { const ppl = listPeople(rec.list); if (ppl.length) rec.contactIds = ppl; }
    const listWas = j ? j.list || '' : '';
    const names = lists();
    const f = {
      title: LF.input(rec.title, { placeholder: 'What needs doing?', autofocus: true }),
      date: LF.input(rec.date || '', { type: 'date' }),
      repeat: LF.select(rec.repeat || '', REPEATS),
      list: LF.input(rec.list || '', { placeholder: 'None', autocapitalize: 'sentences' }),
      people: LF.People.picker(rec.contactIds || [], false, null, { open: id => { sheet.close('dismiss'); location.hash = '#/people/' + id; } }),
      notes: h('textarea', { rows: 3, text: rec.notes || '', placeholder: 'Details' }),
      items: checklist(rec.items || [])
    };
    const collect = () => {
      rec.title = f.title.value.trim();
      rec.date = f.date.value;
      rec.repeat = rec.date ? f.repeat.value : '';
      rec.repeatDay = rec.repeat ? D.day(rec.date) : '';
      rec.list = f.list.value.trim();
      rec.contactIds = f.people.lfValue();
      rec.notes = f.notes.value.trim();
      rec.items = f.items.lfValue();
      if (!rec.items.length) delete rec.items;
      for (const k of ['date', 'repeat', 'repeatDay', 'list', 'notes']) if (!rec[k]) delete rec[k];
      if (!rec.contactIds.length) delete rec.contactIds;
      return rec;
    };
    const read = () => {
      collect();
      if (!rec.title) { LF.toastError('Say what needs doing'); return false; }
      if (rec.list && rec.list !== listWas) {
        const ids = [...new Set((rec.contactIds || []).concat(listPeople(rec.list)))];
        if (ids.length) rec.contactIds = ids;
      }
      return true;
    };
    const hint = h('span', { class: 'field-hint' });
    const noDate = h('button', { type: 'button', class: 'text-btn', text: 'No date', onclick: () => { f.date.value = ''; showHint(); } });
    const showHint = () => {
      hint.textContent = !f.date.value ? 'No date: it waits under Lists' : f.repeat.value ? 'When ticked off, it moves on to its next date' : 'Shows on this day, then on today until it is ticked off';
      noDate.hidden = !f.date.value;
      repeatField.hidden = !f.date.value;
    };
    const repeatField = LF.field('Repeat', f.repeat);
    f.repeat.addEventListener('change', showHint);
    f.date.addEventListener('input', showHint);
    f.date.addEventListener('change', showHint);
    const listChips = names.length ? h('div', { class: 'chips job-list-chips' }, names.map(n => h('button', { type: 'button', class: 'chip', text: n, onclick: () => { f.list.value = f.list.value.trim() === n ? '' : n; markChips(); } }))) : null;
    const markChips = () => { if (listChips) for (const c of listChips.children) c.classList.toggle('on', c.textContent === f.list.value.trim()); };
    f.list.addEventListener('input', markChips);
    markChips();
    const dateField = LF.field('Do by', h('div', { class: 'job-date' }, f.date, noDate));
    dateField.append(hint);
    showHint();
    const body = h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      isNew ? null : h('div', { class: 'job-finish' },
        h('button', { type: 'button', class: 'pill-btn ghost job-done', onclick: () => { if (read()) { finish(rec, 'done'); sheet.close(); } } }, LF.iconEl('check', 16), 'Job done'),
        h('button', { type: 'button', class: 'pill-btn ghost', onclick: () => { if (read()) { finish(rec, 'dropped'); sheet.close(); } } }, LF.iconEl('close', 16), 'Not done'),
        h('button', { type: 'button', class: 'pill-btn ghost job-delete', 'aria-label': 'Delete job', title: 'Delete job', onclick: async () => {
          if (await LF.confirm('Delete "' + j.title + '"' + (j.repeat ? ', every time it repeats' : '') + '? It will not go into the history.', 'Delete', true)) { LF.undoable('Deleted ' + j.title, () => LF.Store.remove('jobs', j.id)); sheet.close(); }
        } }, LF.iconEl('trash', 16), 'Delete')),
      LF.field('Job', f.title),
      dateField,
      repeatField,
      LF.field('List', h('div', {}, f.list, listChips), 'Shows the job in this list under Lists, with or without a date'),
      LF.field('With', f.people),
      LF.field('Notes', f.notes),
      h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'To do' }), f.items));
    const sheet = LF.sheet.open({ title: isNew ? 'New job' : 'Job', body, doneLabel: 'Save', done: () => { if (!read()) return false; LF.Store.put('jobs', rec); },
      draft: { key, read: collect, restored: !!draft, discard: () => edit(j, preset) } });
  }

  // A job's to do items: tick, delete, drag to reorder, and type to add.
  function checklist(start) {
    let items = start.map(x => Object.assign({}, x));
    const box = h('div', { class: 'todo-items' });
    const add = LF.input('', { placeholder: 'Add an item', autocapitalize: 'sentences', enterkeyhint: 'done', 'aria-label': 'Add an item' });
    const draw = () => box.replaceChildren(...items.map((x, i) => h('div', { class: 'todo-item' + (x.done ? ' done' : '') },
      h('button', { type: 'button', class: 'job-tick' + (x.done ? ' on' : ''), 'aria-label': (x.done ? 'Not done: ' : 'Done: ') + x.text, onclick: () => { x.done = !x.done; if (!x.done) delete x.done; draw(); } }, LF.iconEl('check', 14)),
      h('span', { class: 'todo-text', text: x.text, role: 'button', tabindex: 0, onclick: e => rename(e.currentTarget, x) }),
      h('button', { type: 'button', class: 'icon-btn small', html: LF.icon('close', 14), 'aria-label': 'Delete ' + x.text, onclick: () => { items.splice(i, 1); draw(); } }))));
    // Swaps the text for a box to change it; emptying it deletes the item.
    const rename = (span, x) => {
      if (box.classList.contains('sorting')) return;
      const edit = LF.input(x.text, { class: 'todo-edit', autocapitalize: 'sentences', enterkeyhint: 'done', 'aria-label': 'Edit item' });
      let done = false;
      const commit = () => {
        if (done) return;
        done = true;
        const t = edit.value.trim();
        if (t) x.text = t; else items.splice(items.indexOf(x), 1);
        draw();
      };
      edit.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } else if (e.key === 'Escape') { e.stopPropagation(); edit.value = x.text; commit(); } });
      edit.addEventListener('blur', commit);
      span.replaceWith(edit);
      edit.focus();
      edit.setSelectionRange(edit.value.length, edit.value.length);
    };
    LF.sortable(box, { item: '.todo-item', drop: (a, b) => { items.splice(b, 0, items.splice(a, 1)[0]); draw(); } });
    const push = () => { const t = add.value.trim(); if (!t) return; items.push({ text: t }); add.value = ''; draw(); };
    add.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); push(); } });
    add.addEventListener('blur', push);
    draw();
    const wrap = h('div', { class: 'todo' }, box, add);
    wrap.lfValue = () => { push(); return items.map(x => x.done ? { text: x.text, done: true } : { text: x.text }); };
    return wrap;
  }

  // The people a list puts on its new jobs, kept in the settings by list name.
  const listPeople = name => ((LF.settings().jobListPeople || {})[name] || []).filter(id => LF.Store.get('contacts', id));
  function setListPeople(name, ids, old) {
    const all = Object.assign({}, LF.settings().jobListPeople);
    if (old) delete all[old];
    if (name && ids.length) all[name] = ids; else if (name) delete all[name];
    LF.Store.setSetting('jobListPeople', all);
  }

  // Asks for a list's name, then adds its first job.
  function newList() {
    const name = LF.input('', { placeholder: 'e.g. Ideas', autofocus: true, autocapitalize: 'sentences' });
    const people = LF.People.picker([], false);
    const go = () => {
      const n = name.value.trim();
      if (!n) { LF.toastError('Give the list a name'); return false; }
      setListPeople(n, people.lfValue());
      openLists.add(n);
      setTimeout(() => edit(null, { list: n }), 250);
    };
    name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (go() !== false) s.close(); } });
    const s = LF.sheet.open({ title: 'New list', body: h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      LF.field('Name', name, 'Add its first job next; the list stays while it has jobs'),
      LF.field('People', people, 'Added to each new job in this list')), doneLabel: 'Next', done: go });
  }

  // Renames a list on all its jobs, and sets its people; an empty name takes them out of it.
  function renameList(old) {
    const name = LF.input(old, { autocapitalize: 'sentences' });
    const people = LF.People.picker(listPeople(old), false);
    const go = () => {
      const n = name.value.trim();
      setListPeople(n, people.lfValue(), old);
      if (n === old) return;
      for (const j of LF.Store.all('jobs')) {
        if (j.list !== old) continue;
        const rec = Object.assign({}, j);
        if (n) rec.list = n; else delete rec.list;
        LF.Store.put('jobs', rec);
      }
      openLists.delete(old);
      if (n) openLists.add(n);
      const order = LF.settings().jobListOrder || [];
      if (order.includes(old)) LF.Store.setSetting('jobListOrder', n && !order.includes(n) ? order.map(x => x === old ? n : x) : order.filter(x => x !== old));
      LF.toast(n ? 'Renamed to ' + n : 'List removed');
    };
    name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); s.close(); } });
    const s = LF.sheet.open({ title: 'Edit list', body: h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      LF.field('Name', name, 'Leave empty to take its jobs out of the list'),
      LF.field('People', people, 'Added to each new job in this list, and to a job moved into it')), doneLabel: 'Save', done: go });
  }

  // A person's open jobs, for their page.
  function section(c) {
    const today = D.today();
    const mine = open().filter(j => (j.contactIds || []).includes(c.id));
    if (!mine.length) return null;
    return h('section', { class: 'block' }, h('h3', { text: 'Jobs' }), h('div', { class: 'card' }, mine.map(j => row(j, today))));
  }

  return { dayCard, render, edit, due, open, shownOn, section, row, finish, giftJobs };
})();
