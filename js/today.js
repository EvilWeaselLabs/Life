'use strict';

// The home view: today, what needs doing, what is coming and what happened on this day before.
LF.Today = (function () {
  const h = LF.h, D = LF.D;

  function render(main) {
    main.className = 'view today';
    const today = D.today();
    const s = LF.settings();
    const y = D.year(today);
    const dayOfYear = D.diff(D.make(y, 1, 1), today) + 1;
    const yearDays = D.leap(y) ? 366 : 365;
    const todays = LF.Occ.between(today, today).filter(o => o.kind !== 'job');
    const ahead = LF.Occ.between(D.add(today, 1), D.add(today, 14)).filter(o => o.kind !== 'job');
    const jobs = LF.Jobs.due(today);
    const birthdays = LF.Occ.between(D.add(today, 1), D.add(today, s.ahead)).filter(o => o.kind === 'birthday' || o.kind === 'date');
    const reminders = LF.Events.reminders(today).filter(r => r.days > 0);
    const giftLead = s.giftLead || [];
    // An occasion with a gift job in the Jobs list is not listed again.
    const asJob = o => jobs.some(j => j.gift && j.gift.date === o.date && (o.ev ? j.gift.ev === o.ev : j.gift.contact === o.contact && j.gift.name === o.name));
    const gifts = giftLead.length ? LF.Gifts.occasions(today, Math.max(...giftLead)).filter(o => o.state !== 'given' && o.state !== 'bought' && !asJob(o)) : [];
    const now = D.nowMinutes();

    const page = h('div', { class: 'page' });
    page.append(h('header', { class: 'today-head' },
      h('div', { class: 'today-kicker', text: D.DAYS[D.weekday(today)] }),
      h('h1', { class: 'today-date', text: D.day(today) + ' ' + D.MONTHS[D.month(today) - 1] }),
      LF.Weather.line(today),
      h('div', { class: 'year-progress', title: 'Day ' + dayOfYear + ' of ' + yearDays },
        h('div', { class: 'yp-bar' }, h('i', { style: 'width:' + (dayOfYear / yearDays * 100).toFixed(1) + '%' })),
        h('span', { text: yearDays - dayOfYear === 0 ? 'Last day of ' + y : (yearDays - dayOfYear) + ' days left in ' + y }))));

    if (LF.Store.isEmpty()) {
      page.append(welcome());
      main.replaceChildren(page);
      return;
    }

    const drafts = LF.draftBlock('events', r => r.title, id => LF.Events.edit(id ? LF.Store.get('events', id) : null));
    if (drafts) page.append(drafts);
    page.append(h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', { text: 'Today' }), h('button', { class: 'text-btn', text: 'Add', onclick: () => LF.Events.edit(null, { date: today }) })),
      todays.length ? h('div', { class: 'card mini-list' }, todays.map(o => {
        const done = o.kind === 'event' && o.ev.startTime && D.mins(o.ev.endTime || o.ev.startTime) < now;
        return LF.Events.row(Object.assign({}, o, { past: done }));
      })) : h('p', { class: 'muted pad-s', text: 'Nothing planned. A clear day.' })));

    if (jobs.length) {
      page.append(h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'Jobs' }), h('a', { class: 'text-btn', href: '#/jobs', text: 'All jobs' })),
        h('div', { class: 'card' }, jobs.map(j => LF.Jobs.row(j, today)))));
    }

    if (gifts.length || reminders.length) {
      page.append(h('section', { class: 'block' },
        h('h3', { text: 'Get ahead' }),
        h('div', { class: 'card' },
          reminders.map(r => h('button', { class: 'todo-row' + (r.due ? ' due' : ''), style: '--c:' + r.o.colour, onclick: () => LF.Events.open(r.o) },
            LF.iconEl('bell', 18, 'todo-icon'),
            h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: r.o.title }), h('span', { class: 'person-sub', text: D.fmt(r.o.date, 'day') + ' \u00b7 ' + D.rel(r.o.date) })),
            r.due ? h('span', { class: 'state state-due', text: LF.leadLabel(r.days) + ' to go' }) : null)),
          gifts.map(o => h(o.ev ? 'button' : 'a', Object.assign({ class: 'todo-row' + (giftLead.includes(D.diff(today, o.date)) ? ' due' : '') }, LF.Gifts.occTarget(o)),
            LF.iconEl('gift', 18, 'todo-icon'),
            h('span', { class: 'person-text' },
              h('span', { class: 'person-name', text: (o.state === 'none' ? 'Find a gift for ' : 'Choose a gift for ') + (o.ev ? o.name : LF.People.shortName(o.contact)) }),
              h('span', { class: 'person-sub', text: (o.ev ? D.fmt(o.date, 'day') : o.name + ' \u00b7 ' + D.fmt(o.date, 'dm')) + ' \u00b7 ' + D.rel(o.date) })),
            LF.Gifts.stateChip(o))))));
    }

    if (birthdays.length) {
      page.append(h('section', { class: 'block' },
        h('div', { class: 'block-head' }, h('h3', { text: 'Birthdays and dates' }), h('span', { class: 'muted small', text: 'next ' + s.ahead + ' days' })),
        h('div', { class: 'bday-strip' }, birthdays.map(o => h('a', { class: 'bday-card', href: '#/people/' + o.contact.id, style: '--c:' + o.colour },
          LF.avatar(o.contact, 52),
          h('b', { text: LF.People.shortName(o.contact) }),
          h('span', { class: 'small', text: o.kind === 'birthday' ? (o.age != null ? 'Turns ' + o.age : 'Birthday') : o.label }),
          h('span', { class: 'bday-when', text: D.fmt(o.date) }),
          h('span', { class: 'bday-count', text: D.rel(o.date) }))))));
    }

    const byDay = {};
    for (const o of ahead) if (o.kind !== 'birthday' && o.kind !== 'date') (byDay[o.date] = byDay[o.date] || []).push(o);
    page.append(h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', { text: 'Next two weeks' }), h('a', { class: 'text-btn', href: '#/calendar/agenda/' + today, text: 'Agenda' })),
      Object.keys(byDay).length ? h('div', { class: 'card' }, Object.keys(byDay).map(d => h('div', { class: 'ahead-day' },
        h('div', { class: 'ahead-date' }, h('b', { text: D.fmt(d) }), h('span', { class: 'muted small', text: D.rel(d) })),
        h('div', { class: 'mini-list' }, byDay[d].map(o => LF.Events.row(o))))))
        : h('p', { class: 'muted pad-s', text: 'Nothing in the next two weeks yet.' })));

    const back = [];
    for (let i = 1; i <= 10; i++) {
      const d = D.make(y - i, D.month(today), Math.min(D.day(today), D.daysIn(y - i, D.month(today))));
      for (const o of LF.Occ.between(d, d)) if (o.kind === 'event' && !(o.ev.repeat && o.ev.repeat.freq)) back.push(Object.assign({}, o, { past: true }));
    }
    const givenLast = LF.Store.all('gifts').filter(g => g.status === 'given' && g.date && g.date.slice(5) === today.slice(5) && g.date < today);
    if (back.length || givenLast.length) {
      page.append(h('section', { class: 'block' },
        h('h3', { text: 'On this day' }),
        h('div', { class: 'card mini-list' }, back.map(o => LF.Events.row(o, true)), givenLast.map(g => LF.Gifts.row(g, true)))));
    }

    main.replaceChildren(page);
  }

  function welcome() {
    return h('section', { class: 'welcome card' },
      h('h2', { text: 'Welcome to Life' }),
      h('p', { class: 'muted', text: 'People, dates and gifts in one place, so you can see the year ahead and the years behind. Everything stays on this device unless you connect your own Life server.' }),
      h('div', { class: 'welcome-actions' },
        h('button', { class: 'pill-btn', text: 'Add a person', onclick: () => LF.People.edit(null) }),
        h('button', { class: 'pill-btn ghost', text: 'Import contacts (.vcf)', onclick: () => LF.App.importVCard() }),
        h('button', { class: 'pill-btn ghost', text: 'Connect a Life server', onclick: () => LF.App.settings('sync') }),
        h('button', { class: 'pill-btn ghost', text: 'Restore a backup', onclick: () => LF.App.importJSON() }),
        h('button', { class: 'text-btn', text: 'Try it with made-up example data', onclick: () => LF.Sample.load() })));
  }

  return { render };
})();
