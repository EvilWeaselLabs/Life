'use strict';

// Events: the editor, the detail page and the row used in every list.
LF.Events = (function () {
  const h = LF.h, D = LF.D;
  const REPEATS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['fortnightly', 'Every 2 weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']];
  // Reminder times of an event; older events have a single remind.
  const leadsOf = ev => ev.reminders || (ev.remind != null ? [ev.remind] : []);

  function repeatValue(r) {
    if (!r || !r.freq) return '';
    if (r.freq === 'weekly' && r.interval === 2) return 'fortnightly';
    return r.freq;
  }

  function repeatText(ev) {
    const r = ev.repeat;
    if (!r || !r.freq) return '';
    const v = REPEATS.find(x => x[0] === repeatValue(r));
    let s = v ? v[1] : 'Repeats';
    if (r.freq === 'weekly') s += ' on ' + D.DAYS[D.weekday(ev.start)];
    if (r.until) s += ' until ' + D.fmt(r.until, 'dmy');
    return s;
  }

  function when(o) {
    if (o.kind !== 'event') return 'All day';
    const ev = o.ev;
    if (!ev.startTime) return o.end > o.date ? D.fmt(o.date) + ' to ' + D.fmt(o.end) : 'All day';
    if (o.end > o.date) return D.fmt(o.date) + ' ' + D.time(ev.startTime) + ' to ' + D.fmt(o.end) + ' ' + D.time(ev.endTime || ev.startTime);
    return D.time(ev.startTime) + (ev.endTime && ev.endTime !== ev.startTime ? ' to ' + D.time(ev.endTime) : '');
  }

  function subtitle(o) {
    if (o.kind === 'birthday') return o.age != null ? 'Turns ' + o.age : 'Birthday';
    if (o.kind === 'date') return o.age != null && o.age > 0 ? o.age + (o.age === 1 ? ' year' : ' years') : o.label;
    if (o.kind === 'holiday') return LF.Store.calendarMap()[o.cal].name;
    if (o.kind === 'job') return [o.late ? 'Overdue since ' + D.fmt(o.job.date) : o.job.gift ? 'Gift needed ' + D.rel(o.job.occasionDate).toLowerCase() : 'Job', ...(o.job.contactIds || []).map(id => LF.Store.get('contacts', id)).filter(Boolean).map(LF.People.shortName)].join(' \u00b7 ');
    const bits = [];
    if (o.ev.location) bits.push(o.ev.location);
    const ppl = (o.ev.people || []).map(id => LF.Store.get('contacts', id)).filter(Boolean).map(LF.People.shortName);
    if (ppl.length) bits.push(ppl.join(', '));
    return bits.join(' \u00b7 ');
  }

  // One occurrence as a row; showDate adds the date for lists that cross days.
  function row(o, showDate) {
    const icon = o.kind === 'birthday' ? 'cake' : o.kind === 'date' ? 'heart' : o.kind === 'holiday' ? 'sun' : o.kind === 'job' ? 'job' : null;
    const sub = subtitle(o);
    const timed = o.kind === 'event' && o.ev.startTime;
    return h('button', { class: 'ev-row' + (o.past ? ' past' : '') + (showDate ? ' dated' : ''), style: '--c:' + o.colour, onclick: () => open(o) },
      h('span', { class: 'ev-when' },
        showDate ? h('span', { class: 'ev-date', text: D.fmt(o.date) }) : null,
        h('span', { class: 'ev-time', text: timed ? D.time(o.ev.startTime) : (o.kind === 'event' && o.end > o.date ? D.diff(o.date, o.end) + 1 + ' days' : 'All day') })),
      h('span', { class: 'ev-bar' }),
      h('span', { class: 'ev-text' },
        h('span', { class: 'ev-title' }, icon ? LF.iconEl(icon, 15, 'ev-icon') : null, o.title),
        sub ? h('span', { class: 'ev-sub', text: sub }) : null),
      o.kind === 'event' && o.ev.gift ? LF.iconEl('gift', 14, 'ev-flag') : null,
      o.kind === 'event' && o.ev.repeat && o.ev.repeat.freq ? LF.iconEl('repeat', 14, 'ev-flag') : null);
  }

  function open(o) {
    if (o.kind === 'birthday' || o.kind === 'date') { location.hash = '#/people/' + o.contact.id; return; }
    if (o.kind === 'holiday') { LF.toast(o.title + ', ' + D.fmt(o.date, 'long')); return; }
    if (o.kind === 'job') { LF.Jobs.edit(o.job); return; }
    location.hash = '#/event/' + o.ev.id + '/' + o.date;
  }

  // The full page for one event on one date, with Back to where it was opened from.
  function page(main, id, date) {
    const fallback = '#/day/' + (D.valid(date) ? date : D.today());
    main.className = 'view detail-page';
    const ev = LF.Store.get('events', id);
    if (!ev || !D.valid(date)) {
      main.replaceChildren(LF.backBar(fallback), h('div', { class: 'detail-body' }, h('p', { class: 'muted', text: 'This event no longer exists.' })));
      return;
    }
    const cals = LF.Store.calendarMap();
    const o = LF.Occ.between(date, date).find(x => x.kind === 'event' && x.ev.id === id && x.date === date)
      || { kind: 'event', ev, date, end: date, colour: (cals[ev.calendar] || cals.personal).colour };
    const done = () => LF.App.back(fallback);
    const cal = LF.Store.calendarMap()[ev.calendar] || LF.Store.calendarMap().personal;
    const ppl = (ev.people || []).map(id => LF.Store.get('contacts', id)).filter(Boolean);
    const line = (icon, content) => h('div', { class: 'info-line' }, LF.iconEl(icon, 18), h('span', { class: 'info-value' }, content));
    const body = h('div', { class: 'ev-detail', style: '--c:' + o.colour },
      h('div', { class: 'ev-detail-head' }, h('span', { class: 'ev-dot' }), h('h2', { text: ev.title || 'Untitled' })),
      h('div', { class: 'muted', text: D.fmt(o.date, 'long') + ' \u00b7 ' + when(o) }),
      h('div', { class: 'card info' },
        repeatText(ev) ? line('repeat', repeatText(ev)) : null,
        ev.location ? line('pin', h('a', { href: 'https://maps.apple.com/?q=' + encodeURIComponent(ev.location), target: '_blank', rel: 'noopener', text: ev.location })) : null,
        ppl.length ? line('people', ppl.map(c => h('a', { class: 'chip person-chip', href: '#/people/' + c.id }, LF.avatar(c, 20), LF.People.name(c)))) : null,
        leadsOf(ev).length ? line('bell', LF.leadText(leadsOf(ev))) : null,
        line('calendar', cal ? cal.name : 'Personal')),
      ev.notes ? h('div', { class: 'card notes', text: ev.notes }) : null,
      giftBlock(ev, o),
      h('div', { class: 'confirm-row' },
        h('button', { class: 'pill-btn ghost', text: 'Delete', onclick: e => removeAsk(ev, o.date, done, e.currentTarget) }),
        h('button', { class: 'pill-btn', text: 'Edit', onclick: () => edit(ev) })));
    main.replaceChildren(LF.backBar(fallback), h('div', { class: 'detail-body' }, body));
  }

  function giftBlock(ev, o) {
    const gifts = LF.Gifts.forEvent(ev, o.date);
    if (!ev.gift && !gifts.length) return null;
    const add = () => { LF.Gifts.edit(null, { eventId: ev.id, occasion: ev.title, year: D.year(o.date), contactIds: (ev.people || []).slice() }); };
    return h('div', { class: 'block-s' },
      h('div', { class: 'block-head' }, h('h3', { text: 'Gifts' }), h('button', { class: 'text-btn', text: 'Add gift', onclick: add })),
      h('div', { class: 'card' }, gifts.length ? h('div', { class: 'gift-list' }, gifts.map(g => LF.Gifts.row(g, false))) : h('p', { class: 'muted small pad-s', text: 'No gift yet. Gift reminders: ' + LF.leadText(LF.settings().giftLead).toLowerCase() + '.' })));
  }

  async function removeAsk(ev, date, done, anchor) {
    if (ev.repeat && ev.repeat.freq) {
      LF.menu.open([
        LF.menuItem('Delete only ' + D.fmt(date), () => { LF.undoable('Deleted ' + (ev.title || 'event') + ' on ' + D.fmt(date), () => LF.Store.put('events', Object.assign({}, ev, { skip: (ev.skip || []).concat(date) }))); done(); }),
        LF.menuItem('Delete every time', () => { LF.undoable('Deleted ' + (ev.title || 'event'), () => LF.Store.remove('events', ev.id)); done(); }, 'danger')
      ], anchor);
      return;
    }
    if (await LF.confirm('Delete ' + (ev.title || 'this event') + '?', 'Delete', true)) { LF.undoable('Deleted ' + (ev.title || 'event'), () => LF.Store.remove('events', ev.id)); done(); }
  }

  // Opens the editor; preset fills a new event (date, time, people).
  function edit(ev, preset) {
    const isNew = !ev;
    const key = 'events:' + (ev ? ev.id : 'new');
    const draft = LF.drafts.get(key);
    const p = preset || {};
    const start = p.date || D.today();
    const hour = start === D.today() ? Math.min(22, new Date().getHours() + 1) : 9;
    const t = p.allDay ? '' : p.time || D.pad(hour) + ':00';
    const rec = draft || ev ? JSON.parse(JSON.stringify(draft || ev)) : { start, end: start, startTime: t, endTime: t ? D.pad(Math.min(23, +t.slice(0, 2) + 1)) + t.slice(2) : '', calendar: p.calendar || 'personal', people: p.people || [] };
    const allDay = h('input', { type: 'checkbox', checked: !rec.startTime });
    const gift = h('input', { type: 'checkbox', checked: !!rec.gift });
    const f = {
      title: LF.input(rec.title, { placeholder: 'Title', autofocus: true, class: 'big-input' }),
      start: LF.input(rec.start, { type: 'date', required: true }),
      startTime: LF.input(rec.startTime || '09:00', { type: 'time', step: 300 }),
      end: LF.input(rec.end || rec.start, { type: 'date' }),
      endTime: LF.input(rec.endTime || rec.startTime || '10:00', { type: 'time', step: 300 }),
      repeat: LF.select(repeatValue(rec.repeat), REPEATS),
      until: LF.input(rec.repeat && rec.repeat.until || '', { type: 'date' }),
      calendar: LF.select(rec.calendar || 'personal', LF.Store.calendars().filter(c => !c.fixed).map(c => [c.id, c.name])),
      location: LF.input(rec.location, { placeholder: 'Location' }),
      remind: LF.leadPicker(leadsOf(rec)),
      notes: h('textarea', { rows: 3, text: rec.notes || '', placeholder: 'Notes' })
    };
    const people = LF.People.picker(rec.people, false, null, { open: id => { sheet.close('dismiss'); location.hash = '#/people/' + id; } });
    const untilField = LF.field('Until', f.until, 'Leave empty to repeat for ever');
    const times = [f.startTime, f.endTime];
    const sync = () => {
      times.forEach(t => { t.hidden = allDay.checked; });
      untilField.hidden = !f.repeat.value;
    };
    allDay.onchange = sync;
    f.repeat.onchange = sync;
    let lastStart = f.start.value;
    f.start.addEventListener('change', () => {
      if (!D.valid(f.start.value)) return;
      if (D.valid(lastStart) && D.valid(f.end.value)) f.end.value = D.add(f.start.value, Math.max(0, D.diff(lastStart, f.end.value)));
      lastStart = f.start.value;
    });
    f.startTime.addEventListener('change', () => {
      if (f.end.value === f.start.value && f.endTime.value <= f.startTime.value) f.endTime.value = D.pad(Math.min(23, +f.startTime.value.slice(0, 2) + 1)) + f.startTime.value.slice(2);
    });
    sync();
    const body = h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      f.title,
      h('label', { class: 'switch-line' }, allDay, h('b', { text: 'All day' })),
      h('div', { class: 'group cols when' }, LF.field('Starts', h('div', { class: 'dt' }, f.start, f.startTime)), LF.field('Ends', h('div', { class: 'dt' }, f.end, f.endTime))),
      h('div', { class: 'group cols' }, LF.field('Repeat', f.repeat), LF.field('Calendar', f.calendar)),
      untilField,
      LF.field('Location', f.location),
      LF.field('People', people),
      LF.field('Reminders', f.remind, 'Choose any number; the event shows on Today from the earliest'),
      h('label', { class: 'switch-line' }, gift, h('span', null, h('b', { text: 'Gift needed' }), h('span', { class: 'field-hint', text: 'For weddings, new babies and the like: reminds me on Today and Gifts, like a birthday' }))),
      LF.field('Notes', f.notes),
      isNew ? null : h('button', { type: 'button', class: 'danger-btn', text: 'Delete event', onclick: async () => {
        if (await LF.confirm('Delete ' + (ev.title || 'this event') + (ev.repeat && ev.repeat.freq ? ', every time it repeats' : '') + '?', 'Delete', true)) { LF.undoable('Deleted ' + (ev.title || 'event'), () => LF.Store.remove('events', ev.id)); sheet.close(); }
      } }));
    const collect = () => {
      rec.title = f.title.value.trim();
      rec.start = f.start.value;
      rec.end = D.valid(f.end.value) && f.end.value > rec.start ? f.end.value : rec.start;
      if (allDay.checked) { rec.startTime = ''; rec.endTime = ''; }
      else {
        rec.startTime = f.startTime.value || '09:00';
        rec.endTime = f.endTime.value || rec.startTime;
        if (rec.end === rec.start && rec.endTime < rec.startTime) rec.endTime = rec.startTime;
      }
      const rv = f.repeat.value;
      rec.repeat = rv ? { freq: rv === 'fortnightly' ? 'weekly' : rv, interval: rv === 'fortnightly' ? 2 : 1 } : null;
      if (rec.repeat && D.valid(f.until.value)) rec.repeat.until = f.until.value;
      rec.calendar = f.calendar.value;
      rec.location = f.location.value.trim();
      rec.people = people.lfValue();
      rec.reminders = f.remind.lfValue();
      delete rec.remind;
      rec.notes = f.notes.value.trim();
      if (gift.checked) rec.gift = true; else delete rec.gift;
      for (const k of Object.keys(rec)) if (rec[k] === '' || rec[k] == null || (Array.isArray(rec[k]) && !rec[k].length)) delete rec[k];
      if (!rec.startTime) rec.startTime = '';
      return rec;
    };
    const sheet = LF.sheet.open({
      title: isNew ? 'New event' : 'Edit event', body, doneLabel: 'Save',
      done: () => {
        if (!f.title.value.trim()) { LF.toastError('Give it a title'); return false; }
        if (!D.valid(f.start.value)) { LF.toastError('Choose a start date'); return false; }
        collect();
        LF.Store.put('events', rec);
        LF.toast(isNew ? 'Added to ' + D.fmt(rec.start) : 'Saved');
      },
      draft: { key, read: collect, restored: !!draft, discard: () => edit(ev, preset) }
    });
  }

  // Events from their earliest reminder until the day: { o, days, due }, where due means one of its reminders is today.
  function reminders(today) {
    const out = [];
    for (const o of LF.Occ.between(today, D.add(today, 61))) {
      const leads = o.kind === 'event' ? leadsOf(o.ev) : [];
      if (!leads.length) continue;
      const days = D.diff(today, o.date);
      if (days >= 0 && days <= Math.max(...leads)) out.push({ o, days, due: leads.includes(days) });
    }
    return out;
  }

  return { row, open, page, edit, when, reminders, repeatText, leadsOf };
})();
