'use strict';

// Gift ideas and the gifts given, per person, per occasion and year.
LF.Gifts = (function () {
  const h = LF.h, D = LF.D;
  const OCCASIONS = ['Birthday', 'Christmas', 'Anniversary', "Valentine's Day", "Mother's Day", "Father's Day", 'Just because', 'Other'];
  const STATUS = { idea: 'Idea', bought: 'Bought', given: 'Given' };
  let year = new Date().getFullYear();
  let query = '';

  // The people a gift is for; older gifts have a single contactId.
  const ids = g => g.contactIds || (g.contactId ? [g.contactId] : []);
  const peopleOf = g => ids(g).map(id => LF.Store.get('contacts', id)).filter(Boolean);
  const names = list => list.length < 3 ? list.join(' and ') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  const forContact = id => LF.Store.all('gifts').filter(g => ids(g).includes(id));

  // Birthdays and Christmas for people with gift reminders, from a day for a number of days.
  function occasions(from, days) {
    const to = D.add(from, days);
    const out = [];
    const people = LF.Store.all('contacts').filter(c => c.giftReminders);
    for (const c of people) {
      for (let y = D.year(from); y <= D.year(to); y++) {
        const nb = LF.Occ.nextBirthday(c, D.make(y, 1, 1));
        if (nb && nb.date >= from && nb.date <= to && D.year(nb.date) === y) out.push(occasion(c, 'Birthday', nb.date, nb.age));
        const xmas = D.make(y, 12, 25);
        if (LF.settings().christmasGifts && xmas >= from && xmas <= to) out.push(occasion(c, 'Christmas', xmas));
      }
      for (const x of c.dates || []) {
        if (!/anniversary/i.test(x.label || '') || !x.date) continue;
        for (let y = D.year(from); y <= D.year(to); y++) {
          const k = D.make(y, +x.date.slice(-5, -3), +x.date.slice(-2));
          if (k >= from && k <= to) out.push(occasion(c, 'Anniversary', k));
        }
      }
    }
    for (const o of LF.Occ.between(from, to)) if (o.kind === 'event' && o.ev.gift) out.push(eventOccasion(o));
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : who(a).localeCompare(who(b)));
  }

  function who(o) { return o.ev ? o.name : LF.People.nickFirst(o.contact); }

  // Gifts for one day of an event; a repeating event matches by year.
  function forEvent(ev, date) {
    const repeats = ev.repeat && ev.repeat.freq;
    return LF.Store.all('gifts').filter(g => g.eventId === ev.id && (!repeats || +g.year === D.year(date)));
  }

  function eventOccasion(o) {
    const linked = forEvent(o.ev, o.date);
    const state = linked.some(g => g.status === 'given') ? 'given' : linked.some(g => g.status === 'bought') ? 'bought' : linked.length ? 'planned' : 'none';
    const people = (o.ev.people || []).map(id => LF.Store.get('contacts', id)).filter(Boolean);
    return { ev: o.ev, occ: o, contact: people[0] || null, people, name: o.title, date: o.date, age: null, year: D.year(o.date), linked, ideas: [], state };
  }

  // Where an occasion row leads: the person's page, or the event.
  function occTarget(o) {
    return o.ev ? { onclick: () => LF.Events.open(o.occ) } : { href: '#/people/' + o.contact.id };
  }

  function occIcon(o, size) {
    return o.ev ? h('span', { class: 'avatar initials', style: 'width:' + size + 'px;height:' + size + 'px;background:' + o.occ.colour + '33;color:' + o.occ.colour, html: LF.icon('gift', Math.round(size * 0.55)) }) : LF.avatar(o.contact, size);
  }

  function occasion(c, name, date, age) {
    const y = D.year(date);
    const gifts = forContact(c.id);
    const linked = gifts.filter(g => g.occasion === name && +g.year === y);
    const ideas = gifts.filter(g => g.status === 'idea' && !g.year);
    const state = linked.some(g => g.status === 'given') ? 'given' : linked.some(g => g.status === 'bought') ? 'bought' : linked.length ? 'planned' : ideas.length ? 'ideas' : 'none';
    return { contact: c, name, date, age, year: y, linked, ideas, state };
  }

  function stateChip(o) {
    const text = { given: 'Given', bought: 'Bought', planned: 'Planned', ideas: o.ideas.length + (o.ideas.length === 1 ? ' idea' : ' ideas'), none: 'No idea yet' }[o.state];
    return h('span', { class: 'state state-' + o.state, text });
  }

  // Gifts follow their dragged order, else newest first.
  const rank = g => g.order != null ? g.order : -(g.created || 0);
  const byRank = (a, b) => rank(a) - rank(b);

  // Moves a gift within a group, renumbering the group when there is no room between its neighbours.
  function moveGift(group, from, to) {
    const moved = group[from], rest = group.filter(g => g !== moved);
    const prev = rest[to - 1], next = rest[to];
    const order = prev && next ? (rank(prev) + rank(next)) / 2 : prev ? rank(prev) + 1000 : next ? rank(next) - 1000 : 0;
    if ((!prev || order > rank(prev)) && (!next || order < rank(next))) { LF.Store.put('gifts', Object.assign({}, moved, { order })); return; }
    rest.splice(to, 0, moved);
    rest.forEach((g, i) => { if (g.order !== i * 1000) LF.Store.put('gifts', Object.assign({}, g, { order: i * 1000 })); });
  }

  // An order for a new gift at a place in a group, renumbering the group when there is no room.
  function orderAt(group, n) {
    const prev = group[n - 1], next = group[n];
    if (!prev && !next) return 0;
    if (!prev) return rank(next) - 1000;
    if (!next) return rank(prev) + 1000;
    const o = (rank(prev) + rank(next)) / 2;
    if (o > rank(prev) && o < rank(next)) return o;
    group.forEach((g, i) => { if (g.order !== i * 1000) LF.Store.put('gifts', Object.assign({}, g, { order: i * 1000 })); });
    return n * 1000 - 500;
  }

  // A gift list that can be dragged into order, and pulled apart with two fingers to add a gift there.
  function orderedList(group, preset) {
    const box = LF.sortable(h('div', { class: 'gift-list' }, group.map(g => row(g, false, preset.contactIds && preset.contactIds.length === 1 ? preset.contactIds[0] : null))), { item: '.gift-row', drop: (a, b) => moveGift(group, a, b) });
    return LF.spread(box, { item: '.gift-row', add: n => edit(null, Object.assign({}, preset, { order: orderAt(group, n) })) });
  }

  // The gifts block on a person's page.
  function section(c) {
    const gifts = forContact(c.id);
    const open = gifts.filter(g => g.status !== 'given').sort(byRank);
    const given = gifts.filter(g => g.status === 'given').sort((a, b) => (b.year || 0) - (a.year || 0) || (b.date || '').localeCompare(a.date || ''));
    const quick = LF.input('', { placeholder: 'Quick idea', 'aria-label': 'New gift idea' });
    // Saves on Return or on leaving the box; the value is cleared first so it saves once.
    const saveQuick = () => {
      const title = quick.value.trim();
      if (!title) return;
      quick.value = '';
      LF.Store.put('gifts', { contactIds: [c.id], title, status: 'idea' });
      LF.toast('Idea saved');
    };
    quick.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveQuick(); } });
    quick.addEventListener('blur', saveQuick);
    return h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', { text: 'Gifts' }), h('button', { class: 'text-btn', text: 'Add', onclick: () => edit(null, { contactIds: [c.id] }) })),
      h('div', { class: 'card' },
        open.length ? orderedList(open, { contactIds: [c.id] }) : h('p', { class: 'muted small pad-s', text: 'No ideas yet. Jot them down when they come to you.' }),
        h('div', { class: 'quick-add' }, LF.iconEl('plus', 16), quick)),
      given.length ? h('div', { class: 'given-history gift-list' }, given.map(g => row(g, false, c.id))) : null);
  }

  // Gifts you were given, kept on your own contact, newest year first.
  function receivedSection(me) {
    const list = (me.received || []).slice().sort((a, b) => (+b.year || 0) - (+a.year || 0));
    return h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', { text: 'Gifts received' }), h('button', { class: 'text-btn', text: 'Add', onclick: () => editReceived(me, null) })),
      h('div', { class: 'card' }, list.length ? list.map(g => {
        const from = (g.from || []).map(id => LF.Store.get('contacts', id)).filter(Boolean);
        const meta = [from.length ? 'from ' + names(from.map(LF.People.shortName)) : '', [g.occasion, g.year].filter(Boolean).join(' ')].filter(Boolean).join(' \u00b7 ');
        return h('button', { class: 'received-row', onclick: () => editReceived(me, g) },
          LF.iconEl('gift', 16),
          h('span', { class: 'received-text' }, h('span', { class: 'person-name', text: g.title }), meta ? h('span', { class: 'person-sub', text: meta }) : null),
          from.length ? h('span', { class: 'avatar-stack' }, from.slice(0, 3).map(c => LF.avatar(c, 24))) : null);
      }) : h('p', { class: 'muted small pad-s', text: 'Note down what people gave you, and who from.' })));
  }

  function editReceived(me, g) {
    const rec = g ? Object.assign({}, g) : { id: LF.uid(), year: String(new Date().getFullYear()) };
    const f = {
      title: LF.input(rec.title || '', { placeholder: 'What was it?', autofocus: !g, autocapitalize: 'sentences' }),
      from: LF.People.picker(rec.from || [], false),
      occasion: LF.select(rec.occasion || '', [['', 'None']].concat(OCCASIONS.map(o => [o, o]))),
      year: LF.input(rec.year || '', { inputmode: 'numeric', maxlength: 4, placeholder: 'Year' }),
      notes: h('textarea', { rows: 2, text: rec.notes || '', placeholder: 'Such as a thank you sent' })
    };
    const save = list => { const c = LF.Store.get('contacts', me.id); LF.Store.put('contacts', Object.assign({}, c, { received: list })); };
    const others = () => (LF.Store.get('contacts', me.id).received || []).filter(x => x.id !== rec.id);
    const sheet = LF.sheet.open({
      title: g ? 'Gift received' : 'New gift received', doneLabel: 'Save',
      body: h('form', { class: 'form', onsubmit: e => e.preventDefault() },
        LF.field('Gift', f.title),
        LF.field('From', f.from),
        h('div', { class: 'received-pair' }, LF.field('Occasion', f.occasion), LF.field('Year', f.year)),
        LF.field('Notes', f.notes),
        g ? h('button', { type: 'button', class: 'danger-btn', text: 'Delete', onclick: () => { LF.undoable('Deleted ' + g.title, () => save(others())); sheet.close(); } }) : null),
      done: () => {
        rec.title = f.title.value.trim();
        if (!rec.title) { LF.toastError('Say what the gift was'); return false; }
        rec.from = f.from.lfValue();
        rec.occasion = f.occasion.value;
        rec.year = f.year.value.trim();
        rec.notes = f.notes.value.trim();
        for (const k of ['occasion', 'year', 'notes']) if (!rec[k]) delete rec[k];
        if (!rec.from.length) delete rec.from;
        const list = others();
        const at = (LF.Store.get('contacts', me.id).received || []).findIndex(x => x.id === rec.id);
        list.splice(at < 0 ? list.length : at, 0, rec);
        save(list);
      }
    });
  }

  // One gift; showPerson puts the names first, and forId names the others it is shared with.
  function row(g, showPerson, forId) {
    const people = peopleOf(g);
    const c = people[0] || null;
    const others = forId ? people.filter(p => p.id !== forId) : [];
    const meta = [others.length ? 'with ' + names(others.map(LF.People.shortName)) : '', g.status !== 'idea' || g.year ? [g.occasion, g.year].filter(Boolean).join(' ') : '', LF.money(g.price)].filter(Boolean).join(' \u00b7 ');
    const next = g.status === 'idea' ? 'bought' : g.status === 'bought' ? 'given' : null;
    return h('div', { class: 'gift-row status-' + g.status },
      h('button', { class: 'gift-dot', title: next ? 'Mark as ' + STATUS[next].toLowerCase() : 'Given', 'aria-label': next ? 'Mark as ' + STATUS[next].toLowerCase() : 'Given', html: g.status === 'given' ? LF.icon('check', 14) : '', onclick: () => next && advance(g, next) }),
      h('button', { class: 'gift-main', onclick: () => edit(g) },
        showPerson && c ? h('span', { class: 'avatar-stack' }, people.slice(0, 3).map(p => LF.avatar(p, 22))) : null,
        h('span', { class: 'gift-text' },
          h('span', { class: 'gift-title', text: (showPerson && c ? names(people.map(LF.People.shortName)) + ': ' : showPerson && g.eventId ? (g.occasion || 'Event') + ': ' : '') + (g.title || 'Gift') }),
          meta ? h('span', { class: 'gift-meta', text: meta }) : null),
        h('span', { class: 'state state-' + (g.status === 'idea' ? 'ideas' : g.status), text: STATUS[g.status] })),
      g.link ? h('a', { class: 'icon-btn small', href: /^https?:/.test(g.link) ? g.link : 'https://' + g.link, target: '_blank', rel: 'noopener', html: LF.icon('link', 16), 'aria-label': 'Open link' }) : null);
  }

  // Moving an idea on asks which occasion it is for, defaulting to the next one.
  function advance(g, status) {
    if (!g.year || !g.occasion) {
      const c = peopleOf(g)[0];
      const next = c ? occasions(D.today(), 366).find(o => !o.ev && o.contact.id === c.id) : null;
      g.occasion = g.occasion || (next ? next.name : 'Birthday');
      g.year = g.year || (next ? next.year : new Date().getFullYear());
    }
    g.status = status;
    if (status === 'given' && !g.date) g.date = D.today();
    LF.Store.put('gifts', g);
    LF.toast(STATUS[status] + ': ' + g.title + ' (' + g.occasion + ' ' + g.year + ')');
  }

  function edit(g, preset) {
    const isNew = !g;
    const key = 'gifts:' + (g ? g.id : 'new');
    const draft = LF.drafts.get(key);
    const rec = draft || (g ? Object.assign({}, g) : Object.assign({ status: 'idea' }, preset || {}));
    const people = LF.People.picker(ids(rec), false, null, { open: id => { sheet.close('dismiss'); location.hash = '#/people/' + id; } });
    const ev = rec.eventId ? LF.Store.get('events', rec.eventId) : null;
    const eventBox = rec.eventId ? h('div', { class: 'linked-event' }, LF.iconEl('calendar', 18), h('span', { class: 'grow', text: (ev ? ev.title : rec.occasion || 'Event') + (rec.year ? ' ' + rec.year : '') }),
      h('button', { type: 'button', class: 'text-btn', text: 'Unlink', onclick: () => { delete rec.eventId; eventBox.remove(); } })) : null;
    const occasionList = OCCASIONS.includes(rec.occasion) || !rec.occasion ? OCCASIONS : [rec.occasion].concat(OCCASIONS);
    const f = {
      title: LF.input(rec.title, { placeholder: 'What is it?', autofocus: true }),
      status: LF.select(rec.status, Object.entries(STATUS)),
      occasion: LF.select(rec.occasion || '', [['', 'Any occasion']].concat(occasionList.map(o => [o, o]))),
      year: LF.input(rec.year || '', { inputmode: 'numeric', placeholder: 'Year', maxlength: 4 }),
      price: LF.input(rec.price == null ? '' : rec.price, { inputmode: 'decimal', placeholder: '0' }),
      link: LF.input(rec.link, { type: 'url', inputmode: 'url', placeholder: 'Shop link' }),
      date: LF.input(rec.date || '', { type: 'date' }),
      notes: h('textarea', { rows: 3, text: rec.notes || '', placeholder: 'Size, colour, where to buy' })
    };
    const syncYear = () => { if (f.status.value !== 'idea' && !f.year.value) f.year.value = new Date().getFullYear(); };
    f.status.addEventListener('change', syncYear);
    const body = h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      eventBox ? LF.field('Event', eventBox) : null,
      LF.field(rec.eventId ? 'For (optional)' : 'For', people),
      LF.field('Gift', f.title),
      h('div', { class: 'group cols' }, LF.field('Status', f.status), LF.field('Price', f.price)),
      h('div', { class: 'group cols' }, LF.field('Occasion', f.occasion), LF.field('Year', f.year)),
      LF.field('Given on', f.date),
      LF.field('Link', f.link),
      LF.field('Notes', f.notes),
      isNew ? null : h('button', { type: 'button', class: 'danger-btn', text: 'Delete gift', onclick: async () => {
        if (await LF.confirm('Delete ' + (g.title || 'this gift') + '?', 'Delete', true)) { LF.undoable('Deleted ' + (g.title || 'gift'), () => LF.Store.remove('gifts', g.id)); sheet.close(); }
      } }));
    const collect = () => {
      rec.contactIds = people.lfValue();
      delete rec.contactId;
      if (!rec.contactIds.length) delete rec.contactIds;
      rec.title = f.title.value.trim();
      rec.status = f.status.value;
      rec.occasion = f.occasion.value;
      rec.year = /^\d{4}$/.test(f.year.value.trim()) ? +f.year.value.trim() : '';
      const p = f.price.value.replace(/[^\d.]/g, '');
      rec.price = p ? +p : '';
      rec.link = f.link.value.trim();
      rec.date = f.date.value;
      rec.notes = f.notes.value.trim();
      for (const k of Object.keys(rec)) if (rec[k] === '') delete rec[k];
      return rec;
    };
    const sheet = LF.sheet.open({
      title: isNew ? 'New gift' : 'Gift', body, doneLabel: 'Save',
      done: () => {
        collect();
        if (!rec.contactIds && !rec.eventId) { LF.toastError('Choose who it is for'); return false; }
        if (!rec.title) { LF.toastError('Say what the gift is'); return false; }
        LF.Store.put('gifts', rec);
      },
      draft: { key, read: collect, restored: !!draft, discard: () => edit(g, preset) }
    });
  }

  function render(main) {
    main.className = 'view gifts';
    const today = D.today();
    const coming = occasions(today, 120);
    const all = LF.Store.all('gifts');
    const q = LF.fold(query).trim();
    const match = g => !q || LF.fold([g.title, g.notes, g.occasion, ...peopleOf(g).map(LF.People.name)].join(' ')).includes(q);
    const ideas = all.filter(g => g.status !== 'given' && match(g));
    const inYear = all.filter(g => +g.year === year && (g.status === 'given' || g.status === 'bought') && match(g));
    const spent = inYear.reduce((s, g) => s + (Number(g.price) || 0), 0);
    const years = [...new Set(all.map(g => +g.year).filter(Boolean).concat(new Date().getFullYear()))].sort((a, b) => b - a);

    const ideaGroups = {};
    for (const g of ideas.sort(byRank)) { const k = ids(g).slice().sort().join(',') || 'ev:' + (g.eventId || ''); (ideaGroups[k] = ideaGroups[k] || []).push(g); }
    const search = h('input', { type: 'search', class: 'search-input', placeholder: 'Search gifts', value: query });
    search.addEventListener('input', LF.debounce(() => { query = search.value; render(main); const s = main.querySelector('.search-input'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 200));

    const yearPerson = {};
    for (const g of inYear) for (const id of ids(g)) (yearPerson[id] = yearPerson[id] || []).push(g);

    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-top' },
        h('div', { class: 'list-head' }, h('h1', { text: 'Gifts' }), h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'Add a gift', 'aria-label': 'Add a gift', onclick: () => edit(null) })),
        search),
      LF.draftBlock('gifts', r => r.title, id => edit(id ? LF.Store.get('gifts', id) : null)),
      h('section', { class: 'block' },
        h('h3', { text: 'Coming up' }),
        coming.length ? h('div', { class: 'card' }, coming.map(o => h(o.ev ? 'button' : 'a', Object.assign({ class: 'occ-row' }, occTarget(o)),
          h('span', { class: 'occ-date' }, h('b', { text: D.day(o.date) }), h('span', { text: D.MONTHS[D.month(o.date) - 1].slice(0, 3) })),
          occIcon(o, 32),
          h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: who(o) }), h('span', { class: 'person-sub', text: (o.ev ? (o.people.map(LF.People.shortName).join(', ') || 'Event') : o.name + (o.age != null ? ' (' + o.age + ')' : '')) + ' \u00b7 ' + D.rel(o.date) })),
          stateChip(o))))
          : h('p', { class: 'muted pad-s', text: 'Nothing needs a gift in the next four months. Turn on Gift reminders on someone\u2019s page, or Gift needed on an event, to see it here.' })),
      h('section', { class: 'block' },
        h('h3', { text: 'Ideas and bought' }),
        Object.keys(ideaGroups).length ? h('div', { class: 'idea-groups' }, Object.keys(ideaGroups).map(id => {
          if (id.startsWith('ev:')) {
            const first = ideaGroups[id][0];
            return h('div', { class: 'card idea-group' },
              h('div', { class: 'idea-person' }, LF.iconEl('calendar', 20), h('b', { text: (first.occasion || 'Event') + (first.year ? ' ' + first.year : '') })),
              orderedList(ideaGroups[id], { eventId: first.eventId, occasion: first.occasion, year: first.year }));
          }
          const group = id.split(',').map(x => LF.Store.get('contacts', x)).filter(Boolean);
          if (!group.length) return null;
          return h('div', { class: 'card idea-group' },
            group.length === 1 ? h('a', { class: 'idea-person', href: '#/people/' + group[0].id }, LF.avatar(group[0], 28), h('b', { text: LF.People.name(group[0]) }))
              : h('div', { class: 'idea-person' }, h('span', { class: 'avatar-stack' }, group.slice(0, 3).map(c => LF.avatar(c, 28))), h('b', { text: names(group.map(LF.People.shortName)) })),
            orderedList(ideaGroups[id], { contactIds: group.map(c => c.id) }));
        })) : h('p', { class: 'muted pad-s', text: q ? 'No ideas match.' : 'No ideas yet.' })),
      h('section', { class: 'block' },
        h('div', { class: 'block-head' },
          h('h3', { text: 'Given in ' + year }),
          LF.select(String(year), years.map(y => [String(y), String(y)]), { class: 'mini-select', 'aria-label': 'Year', onchange: e => { year = +e.target.value; render(main); } })),
        inYear.length ? h('div', null,
          h('div', { class: 'stat-row' },
            h('div', { class: 'stat' }, h('b', { text: inYear.length }), h('span', { text: inYear.length === 1 ? 'gift' : 'gifts' })),
            h('div', { class: 'stat' }, h('b', { text: Object.keys(yearPerson).length }), h('span', { text: Object.keys(yearPerson).length === 1 ? 'person' : 'people' })),
            spent ? h('div', { class: 'stat' }, h('b', { text: LF.money(spent) }), h('span', { text: 'spent' })) : null),
          h('div', { class: 'card' }, h('div', { class: 'gift-list' }, inYear.sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(g => row(g, true)))))
          : h('p', { class: 'muted pad-s', text: 'Nothing logged for ' + year + '.' }))));
  }

  return { render, section, receivedSection, edit, occasions, stateChip, forContact, forEvent, row, occTarget, occIcon, who, ids, peopleOf, OCCASIONS };
})();
