'use strict';

// Search across people, events and gifts.
LF.Search = (function () {
  const h = LF.h, D = LF.D;

  function open(initial) {
    const input = h('input', { type: 'search', class: 'search-input big', placeholder: 'Search people, events, gifts, notes', value: initial || '', autofocus: true, autocomplete: 'off', spellcheck: 'false' });
    const results = h('div', { class: 'search-results' });
    const run = () => {
      const words = LF.fold(input.value).trim().split(/\s+/).filter(Boolean);
      results.replaceChildren();
      if (!words.length) { results.append(h('p', { class: 'muted pad-s', text: 'Try a name, a place, a tag or a gift.' })); return; }
      const hit = text => { const t = LF.fold(text); return words.every(w => t.includes(w)); };
      const today = D.today();

      const people = LF.Store.all('contacts').filter(c => hit(LF.People.haystack(c))).slice(0, 12);
      const events = LF.Store.all('events').filter(ev => {
        const names = (ev.people || []).map(id => LF.People.name(LF.Store.get('contacts', id))).join(' ');
        return hit([ev.title, ev.location, ev.notes, names].join(' '));
      }).map(ev => {
        const next = LF.Occ.nextOf(ev, today);
        return { ev, date: next || ev.start, upcoming: !!next };
      }).sort((a, b) => (b.upcoming - a.upcoming) || (a.upcoming ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date))).slice(0, 20);
      const gifts = LF.Store.all('gifts').filter(g => hit([g.title, g.notes, g.occasion, g.year, LF.People.name(LF.Store.get('contacts', g.contactId))].join(' '))).slice(0, 12);

      const close = () => s.close();
      if (people.length) results.append(h('h3', { text: 'People' }), h('div', { class: 'card' }, people.map(c => h('a', { class: 'person-row', href: '#/people/' + c.id, onclick: close },
        LF.avatar(c, 32), h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: LF.People.name(c) }), h('span', { class: 'person-sub', text: (c.tags || []).join(', ') }))))));
      if (events.length) {
        const cals = LF.Store.calendarMap();
        results.append(h('h3', { text: 'Events' }), h('div', { class: 'card mini-list' }, events.map(x => {
          const cal = cals[x.ev.calendar] || cals.personal;
          const o = { kind: 'event', id: x.ev.id, title: x.ev.title, date: x.date, end: D.add(x.date, LF.Occ.span(x.ev)), colour: cal.colour, ev: x.ev, past: !x.upcoming };
          const r = LF.Events.row(o, true);
          r.addEventListener('click', close);
          return r;
        })));
      }
      if (gifts.length) results.append(h('h3', { text: 'Gifts' }), h('div', { class: 'card gift-list' }, gifts.map(g => LF.Gifts.row(g, true))));
      if (!people.length && !events.length && !gifts.length) results.append(h('p', { class: 'muted pad-s', text: 'Nothing found.' }));
    };
    input.addEventListener('input', LF.debounce(run, 120));
    const s = LF.sheet.open({ title: 'Search', body: h('div', { class: 'search-sheet' }, input, results), cancel: 'Close', wide: true });
    run();
  }

  return { open };
})();
