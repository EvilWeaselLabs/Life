'use strict';

// Jobs: things to do by a date that stay until they are done or dropped, with a history of finished ones.
LF.Jobs = (function () {
  const h = LF.h, D = LF.D;
  let showHistory = false;

  const open = () => LF.Store.all('jobs').filter(j => !j.finished).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.created || 0) - (b.created || 0));
  const history = () => LF.Store.all('jobs').filter(j => j.finished).sort((a, b) => b.finished - a.finished);
  const peopleOf = j => (j.contactIds || []).map(id => LF.Store.get('contacts', id)).filter(Boolean);

  // Open jobs on or before today.
  function due(today) {
    return open().filter(j => (j.date || today) <= today);
  }

  // The day an open job shows on in the calendar: its own date, or today once that has passed.
  function shownOn(j, today) {
    return !j.date || j.date < today ? today : j.date;
  }

  function finish(j, outcome) {
    LF.Store.put('jobs', Object.assign({}, j, { finished: Date.now(), outcome }));
    LF.haptic();
    LF.toast(outcome === 'done' ? 'Done: ' + j.title : 'Not done: ' + j.title);
  }

  function reopen(j) {
    const rec = Object.assign({}, j);
    delete rec.finished;
    delete rec.outcome;
    LF.Store.put('jobs', rec);
  }

  function whenText(j, today) {
    if (!j.date) return 'No date';
    if (j.date < today) return 'Since ' + D.fmt(j.date) + ' (' + D.rel(j.date).toLowerCase() + ')';
    return D.fmt(j.date, 'day') + ' \u00b7 ' + D.rel(j.date);
  }

  // One open job: a tick to finish it, and the rest opens it.
  function row(j, today) {
    const ppl = peopleOf(j);
    const late = j.date && j.date < today;
    return h('div', { class: 'job-row' + (late ? ' late' : '') },
      h('button', { class: 'job-tick', 'aria-label': 'Done: ' + j.title, title: 'Done', onclick: () => finish(j, 'done') }, LF.iconEl('check', 16)),
      h('button', { class: 'job-text', onclick: () => edit(j) },
        h('span', { class: 'person-name', text: j.title }),
        h('span', { class: 'person-sub', text: whenText(j, today) + (ppl.length ? ' \u00b7 ' + ppl.map(LF.People.shortName).join(', ') : '') })),
      ppl.length ? h('span', { class: 'avatar-stack' }, ppl.slice(0, 3).map(c => LF.avatar(c, 24))) : null);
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
        if (await LF.confirm('Delete "' + j.title + '" from the history?', 'Delete', true, e.currentTarget)) LF.Store.remove('jobs', j.id);
      } }));
  }

  function render(main) {
    main.className = 'view jobs';
    const today = D.today();
    const list = open();
    const late = list.filter(j => j.date && j.date < today);
    const now = list.filter(j => !j.date || j.date === today);
    const later = list.filter(j => j.date && j.date > today);
    const past = history();
    const section = (title, items) => items.length ? h('section', { class: 'block' }, h('h3', { text: title }), h('div', { class: 'card' }, items.map(j => row(j, today)))) : null;
    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-top' },
        h('div', { class: 'list-head' }, h('h1', { text: 'Jobs' }), h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'Add a job', 'aria-label': 'Add a job', onclick: () => edit(null) }))),
      list.length ? null : h('p', { class: 'muted pad-s', text: 'Nothing to do. Add a job with +; it shows on its day in the calendar and stays on today until you tick it off.' }),
      LF.draftBlock('jobs', r => r.title, id => edit(id ? LF.Store.get('jobs', id) : null)),
      section('Overdue', late), section('Today', now), section('Coming up', later),
      past.length ? h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'History' }),
          h('button', { class: 'text-btn', text: showHistory ? 'Hide' : 'Show ' + past.length, onclick: () => { showHistory = !showHistory; render(main); } })),
        showHistory ? h('div', { class: 'card' }, past.map(historyRow)) : null) : null));
  }

  function edit(j, preset) {
    const isNew = !j;
    const key = 'jobs:' + (j ? j.id : 'new');
    const draft = LF.drafts.get(key);
    const rec = draft || (j ? Object.assign({}, j) : Object.assign({ date: D.today() }, preset || {}));
    const f = {
      title: LF.input(rec.title, { placeholder: 'What needs doing?', autofocus: true }),
      date: LF.input(rec.date || '', { type: 'date' }),
      people: LF.People.picker(rec.contactIds || []),
      notes: h('textarea', { rows: 3, text: rec.notes || '', placeholder: 'Details' })
    };
    const collect = () => {
      rec.title = f.title.value.trim();
      rec.date = f.date.value;
      rec.contactIds = f.people.lfValue();
      rec.notes = f.notes.value.trim();
      for (const k of ['date', 'notes']) if (!rec[k]) delete rec[k];
      if (!rec.contactIds.length) delete rec.contactIds;
      return rec;
    };
    const read = () => {
      collect();
      if (!rec.title) { LF.toastError('Say what needs doing'); return false; }
      return true;
    };
    const body = h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      LF.field('Job', f.title),
      LF.field('Do by', f.date, 'Shows on this day, then on today until it is ticked off'),
      LF.field('With', f.people),
      LF.field('Notes', f.notes),
      isNew ? null : h('div', { class: 'job-finish' },
        h('button', { type: 'button', class: 'pill-btn', onclick: () => { if (read()) { finish(rec, 'done'); sheet.close(); } } }, LF.iconEl('check', 16), 'Done'),
        h('button', { type: 'button', class: 'pill-btn ghost', onclick: () => { if (read()) { finish(rec, 'dropped'); sheet.close(); } } }, LF.iconEl('close', 16), 'Not done')),
      isNew ? null : h('button', { type: 'button', class: 'danger-btn', text: 'Delete job', onclick: async () => {
        if (await LF.confirm('Delete "' + j.title + '"? It will not go into the history.', 'Delete', true)) { LF.Store.remove('jobs', j.id); sheet.close(); }
      } }));
    const sheet = LF.sheet.open({ title: isNew ? 'New job' : 'Job', body, doneLabel: 'Save', done: () => { if (!read()) return false; LF.Store.put('jobs', rec); },
      draft: { key, read: collect, restored: !!draft, discard: () => edit(j, preset) } });
  }

  // A person's open jobs, for their page.
  function section(c) {
    const today = D.today();
    const mine = open().filter(j => (j.contactIds || []).includes(c.id));
    if (!mine.length) return null;
    return h('section', { class: 'block' }, h('h3', { text: 'Jobs' }), h('div', { class: 'card' }, mine.map(j => row(j, today))));
  }

  return { render, edit, due, open, shownOn, section, row, finish };
})();
