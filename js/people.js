'use strict';

// Contacts: the list, one person's page and the editor.
LF.People = (function () {
  const h = LF.h, D = LF.D;
  let followers = null;
  const LABELS = {
    phones: ['Mobile', 'Home', 'Work', 'Other'],
    emails: ['Personal', 'Work', 'Other'],
    addresses: ['Home', 'Work', 'Other'],
    links: ['Website', 'Instagram', 'LinkedIn', 'Other'],
    dates: ['Anniversary', 'Name day', 'Memorial', 'Other'],
    relations: ['Partner', 'Parent of', 'Child of', 'Sibling', 'Grandparent of', 'Grandchild of', 'Uncle of', 'Auntie of', 'Nephew of', 'Niece of', 'Cousin', 'Friend', 'Colleague', 'Other']
  };
  let query = '';
  let tag = '';
  let sort = 'name';
  // The person the list scrolls to on its next draw, such as the one after someone just deleted.
  let landOn = '';
  // How far the list was scrolled, to come back to after opening someone.
  let listY = 0;

  function name(c) {
    if (!c) return '';
    const n = [c.first, c.last].filter(Boolean).join(' ').trim();
    return n || c.nickname || c.company || 'No name';
  }

  function shortName(c) { return c.nickname || c.first || name(c); }

  // The name for a birthday or other yearly date: any nickname first, then the full name.
  function nickFirst(c) {
    return c.nickname && (c.first || c.last) && c.nickname !== c.first ? c.nickname + ' (' + name(c) + ')' : name(c);
  }

  // The name for a list row, with any nickname after it in quotes.
  function nameEl(c, cls) {
    const nick = c.nickname && (c.first || c.last) && c.nickname !== c.first ? c.nickname : '';
    return h('span', { class: cls || 'person-name' }, name(c), nick ? h('span', { class: 'nick', text: ' "' + nick + '"' }) : null);
  }

  // The name with any middle name, for the person's own page.
  function fullName(c) {
    return c && c.middle && (c.first || c.last) ? [c.first, c.middle, c.last].filter(Boolean).join(' ') : name(c);
  }

  function tags() {
    const set = new Set();
    for (const c of LF.Store.all('contacts')) for (const t of c.tags || []) set.add(t);
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  function haystack(c) {
    return LF.fold([name(c), c.middle, c.nickname, c.company, c.title, c.notes, c.howMet, (c.tags || []).join(' '),
      ...(c.phones || []).map(x => x.value), ...(c.emails || []).map(x => x.value), ...(c.addresses || []).map(x => x.value)].join(' '));
  }

  function filtered() {
    const q = LF.fold(query).trim();
    const today = D.today();
    let list = LF.Store.all('contacts').filter(c => {
      if (tag === '*fav' && !c.favourite) return false;
      if (tag === '*gifts' && !c.giftReminders) return false;
      if (tag === '*nobday' && c.birthday) return false;
      if (tag && tag[0] !== '*' && !(c.tags || []).includes(tag)) return false;
      return !q || q.split(/\s+/).every(w => haystack(c).includes(w));
    });
    if (sort === 'birthday') {
      const nb = c => { const b = LF.Occ.nextBirthday(c, today); return b ? b.days : 9999; };
      list.sort((a, b) => nb(a) - nb(b) || name(a).localeCompare(name(b)));
    } else if (sort === 'recent') {
      list.sort((a, b) => (b.created || 0) - (a.created || 0));
    } else {
      // Names that do not start with a letter go last, under #.
      const late = c => /^[a-z]/.test(sortKey(c)) ? 0 : 1;
      list.sort((a, b) => late(a) - late(b) || sortKey(a).localeCompare(sortKey(b)));
    }
    return list;
  }

  // A number in the international form WhatsApp links need; a leading 0 is taken as a UK number.
  function waNumber(value) {
    const v = value.replace(/[^\d+]/g, '');
    if (v.startsWith('+')) return v.slice(1);
    if (v.startsWith('00')) return v.slice(2);
    if (v.startsWith('0')) return '44' + v.slice(1);
    return v;
  }

  function sortKey(c) { return LF.fold((c.first || c.last ? (c.first || '') + ' ' + (c.last || '') : name(c)).trim()); }

  function render(main, id) {
    const contact = id ? LF.Store.get('contacts', id) : null;
    main.className = 'view people' + (contact ? ' has-detail' : '');
    const listPane = h('div', { class: 'people-list' });
    const detailPane = h('div', { class: 'people-detail' });
    main.replaceChildren(listPane, detailPane);
    renderList(listPane, contact ? contact.id : null);
    if (contact) renderDetail(detailPane, contact);
    else detailPane.append(h('div', { class: 'detail-empty' }, LF.iconEl('people', 40), h('p', { text: LF.Store.all('contacts').length ? 'Choose someone' : 'No one here yet' })));
  }

  function renderList(pane, selected) {
    const search = h('input', { type: 'search', class: 'search-input', placeholder: 'Search people', value: query, autocomplete: 'off', spellcheck: 'false' });
    const clear = h('button', { type: 'button', class: 'search-clear', html: LF.icon('close', 16), 'aria-label': 'Clear search', hidden: !query, onclick: () => { search.value = ''; query = ''; clear.hidden = true; fill(); search.focus(); } });
    const strip = h('div', { class: 'letter-strip', 'aria-hidden': 'true' });
    const rows = h('div', { class: 'rows' });
    const chips = h('div', { class: 'chips' });
    const fill = () => {
      const list = filtered();
      rows.replaceChildren();
      if (!list.length) {
        rows.append(h('p', { class: 'muted pad', text: LF.Store.all('contacts').length ? 'No one matches.' : 'Add the people in your life, or import contacts from your phone (a .vcf file) in the menu.' }));
        return;
      }
      let letter = null;
      const today = D.today();
      const letters = [];
      const meFirst = sort === 'name' && !tag && !query.trim();
      const me = meFirst ? list.find(c => c.me) : null;
      if (meFirst) {
        const drafts = LF.draftBlock('contacts', name, id => edit(id ? LF.Store.get('contacts', id) : null), 'in-list');
        if (drafts) rows.append(drafts);
        rows.append(h('div', { class: 'row-head', text: 'Me' }));
        rows.append(me ? personRow(me, selected, today)
          : h('button', { class: 'person-row me-add', onclick: () => edit(null, { me: true, giftReminders: false }) },
            h('span', { class: 'avatar me-avatar', html: LF.icon('plus', 20) }),
            h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: 'Add my details' }), h('span', { class: 'person-sub', text: 'Or turn on This is me in your contact' }))));
      }
      for (const c of list) {
        if (c === me) continue;
        if (sort === 'name') {
          const l = (sortKey(c)[0] || '#').toUpperCase();
          const L = /[A-Z]/.test(l) ? l : '#';
          if (L !== letter) { letter = L; letters.push(L); rows.append(h('div', { class: 'row-letter', text: L, 'data-letter': L })); }
        }
        rows.append(personRow(c, selected, today));
      }
      strip.replaceChildren(...(letters.length > 1 ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('').map(L => h('span', { text: L, class: letters.includes(L) ? '' : 'none' })) : []));
      lit = '';
      const land = landOn && rows.querySelector('a[href="#/people/' + landOn + '"]');
      landOn = '';
      if (!land && LF.App.from().startsWith('#/people') && listY) pane.scrollTop = listY;
      if (land) {
        const head = land.previousElementSibling && land.previousElementSibling.classList.contains('row-letter') ? land.previousElementSibling : null;
        const by = (head || land).getBoundingClientRect().top - viewTop() - (head ? 0 : 8);
        if (scrollsInside()) pane.scrollTop += by;
        else window.scrollTo(0, window.scrollY + by);
      }
      requestAnimationFrame(follow);
    };
    const ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#';
    const scrollsInside = () => pane.scrollHeight > pane.clientHeight + 1 && getComputedStyle(pane).overflowY === 'auto';
    // The top of the visible rows, below the list's fixed top.
    const viewTop = () => Math.max(scrollsInside() ? pane.getBoundingClientRect().top : document.getElementById('topbar').offsetHeight, top.isConnected ? top.getBoundingClientRect().bottom : 0);
    let lit = '', sliding = false, wheelSum = 0, quiet = 0;
    // Lights one letter of the strip; big while sliding.
    const light = (L, buzz) => {
      if (L === lit) return;
      lit = L;
      for (const sp of strip.children) sp.classList.toggle('on', sp.textContent === L);
      if (buzz) LF.haptic();
    };
    // Scrolls to the first group at or after the letter.
    const jumpTo = L => {
      const groups = [...rows.querySelectorAll('.row-letter')].sort((a, b) => ORDER.indexOf(a.dataset.letter) - ORDER.indexOf(b.dataset.letter));
      const target = groups.find(g => ORDER.indexOf(g.dataset.letter) >= ORDER.indexOf(L)) || groups[groups.length - 1];
      if (!target) return;
      const by = target.getBoundingClientRect().top - viewTop();
      if (scrollsInside()) pane.scrollTop += by;
      else window.scrollTo(0, window.scrollY + by);
    };
    const letterAt = y => {
      const box = strip.getBoundingClientRect();
      const spans = [...strip.children];
      if (!spans.length) return '';
      const first = spans[0].getBoundingClientRect(), last = spans[spans.length - 1].getBoundingClientRect();
      const i = Math.floor((Math.min(Math.max(y, first.top), last.bottom - 1) - first.top) / ((last.bottom - first.top) / spans.length));
      return box.height ? spans[Math.min(spans.length - 1, Math.max(0, i))].textContent : '';
    };
    const slideTo = y => { const L = letterAt(y); if (L && L !== lit) { light(L, true); jumpTo(L); } };
    // Lights the letter of the group at the top of the list as it scrolls.
    const follow = () => {
      if (sliding || !strip.isConnected) return;
      const top = viewTop() + 4;
      let cur = '';
      for (const g of rows.querySelectorAll('.row-letter')) { if (g.getBoundingClientRect().top <= top) cur = g.dataset.letter; else break; }
      light(cur || (rows.querySelector('.row-letter') || {}).dataset?.letter || '');
    };
    strip.addEventListener('pointerdown', e => {
      sliding = true;
      strip.classList.add('sliding');
      lit = '';
      slideTo(e.clientY);
      try { strip.setPointerCapture(e.pointerId); } catch (err) { /* Not every pointer can be captured. */ }
    });
    strip.addEventListener('pointermove', e => { if (sliding) slideTo(e.clientY); });
    const stop = () => { if (!sliding) return; sliding = false; strip.classList.remove('sliding'); };
    strip.addEventListener('pointerup', stop);
    strip.addEventListener('pointercancel', stop);
    // Stops the page scrolling under a finger on the strip.
    strip.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    // Scrolling over the strip steps through the letters that have people.
    strip.addEventListener('wheel', e => {
      e.preventDefault();
      const have = [...rows.querySelectorAll('.row-letter')].map(g => g.dataset.letter).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      if (!have.length) return;
      strip.classList.add('sliding');
      clearTimeout(quiet);
      quiet = setTimeout(() => { wheelSum = 0; strip.classList.remove('sliding'); }, 600);
      wheelSum += e.deltaY;
      if (Math.abs(wheelSum) < 40) return;
      const step = wheelSum > 0 ? 1 : -1;
      wheelSum = 0;
      const i = Math.max(0, have.indexOf(lit));
      const L = have[Math.min(have.length - 1, Math.max(0, (have.includes(lit) ? i + step : 0)))];
      sliding = true;
      light(L, true);
      jumpTo(L);
      requestAnimationFrame(() => { sliding = false; });
    }, { passive: false });
    if (followers) { window.removeEventListener('scroll', followers); }
    followers = follow;
    window.addEventListener('scroll', follow, { passive: true });
    pane.addEventListener('scroll', follow, { passive: true });
    pane.addEventListener('scroll', () => { if (pane.getClientRects().length) listY = pane.scrollTop; }, { passive: true });
    const chip = (val, label) => h('button', { class: 'chip' + (tag === val ? ' on' : ''), text: label, onclick: () => { tag = tag === val ? '' : val; chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.v === tag)); fill(); }, 'data-v': val });
    chips.append(chip('', 'All'), chip('*fav', 'Favourites'), chip('*gifts', 'Gift list'), chip('*nobday', 'No birthday'),
      ...tags().map(t => h('a', { class: 'chip tag-link', href: '#/tags/' + encodeURIComponent(t) }, LF.iconEl('tag', 13), t)));
    const connLink = h('a', { class: 'text-btn conn-link', href: '#/connections' }, LF.iconEl('network', 18), 'Connections');
    search.addEventListener('input', () => { query = search.value; clear.hidden = !query; fill(); });
    const sortSel = LF.select(sort, [['name', 'Name'], ['birthday', 'Next birthday'], ['recent', 'Recently added']], { class: 'mini-select', 'aria-label': 'Sort', onchange: e => { sort = e.target.value; fill(); } });
    const top = h('div', { class: 'list-top' },
      h('div', { class: 'list-head' }, h('h1', { text: 'People' }), sortSel, h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'Add a person', 'aria-label': 'Add a person', onclick: () => edit(null) })),
      h('div', { class: 'search-wrap' }, search, clear), chips, connLink);
    pane.append(top, rows, strip);
    fill();
    // The strip starts below the fixed top of the list.
    const place = () => { if (top.isConnected) strip.style.top = Math.round(top.getBoundingClientRect().bottom + 6) + 'px'; };
    requestAnimationFrame(place);
    setTimeout(place, 150);
  }

  function personRow(c, selected, today) {
    const nb = LF.Occ.nextBirthday(c, today);
    const sub = sort === 'birthday' && nb ? D.fmt(nb.date, 'dm') + ' \u00b7 ' + D.rel(nb.date) + (nb.age != null ? ' \u00b7 ' + nb.age : '')
      : [c.title, c.company].filter(Boolean).join(', ') || (c.tags || []).join(', ');
    return h('a', { class: 'person-row' + (c.id === selected ? ' on' : ''), href: '#/people/' + c.id },
      LF.avatar(c, 40),
      h('span', { class: 'person-text' }, nameEl(c), sub ? h('span', { class: 'person-sub', text: sub }) : null),
      nb && nb.days <= 14 ? h('span', { class: 'badge', style: 'color:' + LF.Store.calendarMap().birthdays.colour, html: LF.icon('cake', 16) }) : null,
      c.favourite ? h('span', { class: 'fav', html: LF.icon('star', 14) }) : null);
  }

  function renderDetail(pane, c) {
    const today = D.today();
    const nb = LF.Occ.nextBirthday(c, today);
    const bcol = LF.Store.calendarMap().birthdays.colour;
    const quick = [];
    const phone = (c.phones || []).find(p => p.value);
    const email = (c.emails || []).find(p => p.value);
    if (phone) quick.push(h('a', { class: 'quick', href: 'tel:' + phone.value.replace(/[^\d+]/g, '') }, LF.iconEl('phone', 20), 'Call'));
    if (phone) quick.push(h('a', { class: 'quick', href: 'https://wa.me/' + waNumber(phone.value), target: '_blank', rel: 'noopener' }, LF.iconEl('chat', 20), 'WhatsApp'));
    if (phone) quick.push(h('a', { class: 'quick', href: 'sms:' + phone.value.replace(/[^\d+]/g, '') }, LF.iconEl('note', 20), 'Message'));
    if (email) quick.push(h('a', { class: 'quick', href: 'mailto:' + email.value }, LF.iconEl('mail', 20), 'Email'));
    quick.push(h('button', { class: 'quick', onclick: () => LF.Events.edit(null, { people: [c.id] }) }, LF.iconEl('calendar', 20), 'Plan'));
    quick.push(h('button', { class: 'quick', onclick: () => LF.Gifts.edit(null, { contactIds: [c.id] }) }, LF.iconEl('gift', 20), 'Gift idea'));
    quick.push(h('button', { class: 'quick', onclick: () => LF.Jobs.edit(null, { contactIds: [c.id] }) }, LF.iconEl('job', 20), 'Job'));
    quick.push(h('button', { class: 'quick', onclick: () => LF.VCard.share(c) }, LF.iconEl('share', 20), 'Share'));

    const info = h('div', { class: 'card info' });
    const line = (icon, label, value, href) => info.append(h(href ? 'a' : 'div', { class: 'info-line', href: href || null, target: href && /^https?:/.test(href) ? '_blank' : null, rel: 'noopener' },
      LF.iconEl(icon, 18), h('span', { class: 'info-label', text: label }), h('span', { class: 'info-value', text: value })));
    for (const p of c.phones || []) if (p.value) line('phone', p.label || 'Phone', p.value, 'tel:' + p.value.replace(/[^\d+]/g, ''));
    for (const p of c.emails || []) if (p.value) line('mail', p.label || 'Email', p.value, 'mailto:' + p.value);
    for (const p of c.addresses || []) if (p.value) line('pin', p.label || 'Address', p.value, 'https://maps.apple.com/?q=' + encodeURIComponent(p.value.replace(/\n/g, ', ')));
    for (const p of c.links || []) if (p.value) line('link', p.label || 'Link', p.value, /^https?:/.test(p.value) ? p.value : 'https://' + p.value);
    if (c.birthday) line('cake', 'Birthday', birthdayText(c.birthday), nb ? '#/day/' + nb.date : null);
    for (const x of c.dates || []) if (x.date) line('heart', x.label || 'Date', birthdayText(x.date));
    // Connections grouped by label: partners, parents, siblings, children, then the rest by label.
    const conns = [];
    for (const r of c.relations || []) {
      const other = r.contactId ? LF.Store.get('contacts', r.contactId) : null;
      if (other) conns.push({ label: LF.Connections.phrase(r.label, true), value: name(other), href: '#/people/' + other.id });
      else if (r.name) conns.push({ label: LF.Connections.phrase(r.label, true), value: r.name });
    }
    for (const x of LF.Connections.incoming(c)) if (!(c.relations || []).some(r => r.contactId === x.other.id)) conns.push({ label: LF.Connections.phrase(x.label, false), value: name(x.other), href: '#/people/' + x.other.id });
    const rank = l => ['partner', 'parent', 'sibling', 'child'].indexOf(LF.Connections.kind(l)) + 1 || 5;
    conns.sort((a, b) => rank(a.label) - rank(b.label) || a.label.localeCompare(b.label) || a.value.localeCompare(b.value));
    for (const x of conns) line('people', x.label, x.value, x.href);
    // Wider family worked out from parents and siblings, in grey.
    const order = ['Sibling of', 'Grandparent of', 'Grandchild of', 'Uncle or auntie of', 'Nephew or niece of', 'Cousin'];
    for (const x of LF.Connections.workedOut(c).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label) || name(a.other).localeCompare(name(b.other)))) {
      line('people', x.label, name(x.other), '#/people/' + x.other.id);
      info.lastChild.classList.add('worked');
      info.lastChild.title = 'Worked out from parents and siblings';
    }
    if ((c.relations || []).length || LF.Connections.incoming(c).length) line('network', 'Connections', 'See the diagram', '#/connections/' + c.id);
    if (c.howMet) line('star', 'How we met', c.howMet);

    const ahead = LF.Occ.between(today, D.add(today, 730)).filter(o => o.kind === 'event' && (o.ev.people || []).includes(c.id)).slice(0, 5);
    const past = LF.Occ.between(D.add(today, -730), D.add(today, -1)).filter(o => o.kind === 'event' && (o.ev.people || []).includes(c.id)).reverse().slice(0, 5);
    const evList = (list) => h('div', { class: 'mini-list' }, list.map(o => LF.Events.row(o, true)));

    pane.append(...[
      h('div', { class: 'detail-top' },
        LF.App.from().startsWith('#/connections')
          ? h('button', { class: 'back-btn shown', onclick: () => history.back() }, LF.iconEl('back', 20), h('span', { text: 'Connections' }))
          : h('a', { class: 'icon-btn back-btn', href: '#/people', html: LF.icon('back'), 'aria-label': 'Back to people' }),
        h('span', { class: 'grow' }),
        h('button', { class: 'icon-btn' + (c.favourite ? ' on' : ''), html: LF.icon('star'), title: 'Favourite', 'aria-label': 'Favourite', onclick: () => { c.favourite = !c.favourite; LF.Store.put('contacts', c); } }),
        h('button', { class: 'text-btn', text: 'Edit', onclick: () => edit(c) })),
      h('div', { class: 'hero' },
        c.photo ? h('button', { class: 'photo-open', 'aria-label': 'Show photo', onclick: () => showPhoto(c) }, LF.avatar(c, 96)) : LF.avatar(c, 96),
        h('h2', { class: 'hero-name', text: fullName(c) }),
        c.nickname && (c.first || c.last) ? h('div', { class: 'muted', text: '"' + c.nickname + '"' }) : null,
        c.title || c.company ? h('div', { class: 'muted', text: [c.title, c.company].filter(Boolean).join(' at ') }) : null,
        (c.tags || []).length ? h('div', { class: 'chips center' }, c.tags.map(t => h('a', { class: 'chip tag-link', href: '#/tags/' + encodeURIComponent(t) }, LF.iconEl('tag', 13), t))) : null),
      h('div', { class: 'quick-row' }, quick),
      nb ? h('a', { class: 'card birthday-card', href: '#/day/' + nb.date, style: '--c:' + bcol },
        LF.iconEl('cake', 26),
        h('div', null,
          h('div', { class: 'big', text: nb.days === 0 ? 'Birthday today' + (nb.age != null ? ', ' + nb.age : '') : (nb.age != null ? 'Turns ' + nb.age + ' ' : 'Birthday ') + D.rel(nb.date).toLowerCase() }),
          h('div', { class: 'muted', text: D.fmt(nb.date, 'day') }))) : null,
      info.children.length ? info : null,
      LF.Jobs.section(c),
      LF.Gifts.section(c),
      c.me ? LF.Gifts.receivedSection(c) : null,
      ahead.length ? h('section', { class: 'block' }, h('h3', { text: 'Coming up together' }), evList(ahead)) : null,
      past.length ? h('section', { class: 'block' }, h('h3', { text: 'Last time' }), evList(past)) : null,
      c.notes ? h('section', { class: 'block' }, h('h3', { text: 'Notes' }), h('div', { class: 'card notes', text: c.notes })) : null].filter(Boolean));
  }

  // The photo filling the screen, with Save; tap outside or Close to leave.
  function showPhoto(c) {
    const file = () => {
      const [head, data] = c.photo.split(',');
      const type = (/data:([^;]+)/.exec(head) || [])[1] || 'image/jpeg';
      const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
      return new File([bytes], (name(c).replace(/[^\w\- ]+/g, '').trim() || 'photo') + '.' + (type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'), { type });
    };
    const save = async () => {
      const f = file();
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') LF.toastError('Could not save: ' + e.message); }
        return;
      }
      const a = h('a', { href: URL.createObjectURL(f), download: f.name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    const close = () => { box.remove(); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    const box = h('div', { class: 'photo-view', role: 'dialog', 'aria-label': name(c), onclick: e => { if (e.target === box) close(); } },
      h('div', { class: 'photo-bar' },
        h('button', { class: 'text-btn', text: 'Close', onclick: close }),
        h('span', { class: 'grow', text: name(c) }),
        h('button', { class: 'text-btn', onclick: save }, LF.iconEl('share', 18), 'Save')),
      h('img', { src: c.photo, alt: name(c) }));
    document.addEventListener('keydown', key);
    document.body.append(box);
  }

  function birthdayText(b) {
    const m = +b.slice(-5, -3), d = +b.slice(-2);
    const base = d + ' ' + D.MONTHS[m - 1];
    if (b.startsWith('--')) return base;
    const y = +b.slice(0, 4);
    return base + ' ' + y;
  }

  // Editor rows for a list of labelled values.
  function multi(title, key, items, opts) {
    const box = h('div', { class: 'multi' });
    const list = h('div');
    const addRow = (it, focus) => {
      const labelSel = labelField(key, (key === 'relations' ? LF.Connections.editLabel(it.label) : it.label) || LABELS[key][0]);
      let valueEl;
      if (key === 'dates') valueEl = dateInput(it.date || '');
      else if (key === 'relations') valueEl = relationInput(it);
      else if (key === 'addresses') valueEl = h('textarea', { rows: 2, text: it.value || '', placeholder: 'Address' });
      else valueEl = LF.input(it.value, { type: opts.type || 'text', inputmode: opts.inputmode || null, placeholder: opts.placeholder || '' });
      const row = h('div', { class: 'multi-row' }, labelSel, valueEl, h('button', { type: 'button', class: 'icon-btn small', html: LF.icon('close', 18), 'aria-label': 'Remove', onclick: () => row.remove() }));
      row.lfRead = () => {
        const label = labelSel.value.trim();
        if (key === 'dates') { const d = valueEl.lfValue(); return d ? { label, date: d } : null; }
        if (key === 'relations') { const v = valueEl.lfValue(); return v ? Object.assign({ label }, v, it.from ? { from: it.from, was: it.was } : null) : null; }
        const v = valueEl.value.trim();
        return v ? { label, value: v } : null;
      };
      list.append(row);
      if (focus) (valueEl.querySelector ? valueEl.querySelector('select, input, textarea') || valueEl : valueEl).focus();
    };
    (items && items.length ? items : opts.open ? [{}] : []).forEach(it => addRow(it));
    box.append(h('div', { class: 'multi-title', text: title }), list,
      h('button', { type: 'button', class: 'add-line', onclick: () => addRow({}, true) }, LF.iconEl('plus', 16), 'Add ' + opts.noun));
    box.lfRead = () => [...list.children].map(r => r.lfRead()).filter(Boolean);
    return box;
  }

  // A label picked from the usual ones and those used on any contact, or typed after choosing New label.
  function labelField(key, value) {
    const fix = l => key === 'relations' ? LF.Connections.editLabel(l) : l;
    const seen = new Set(), labels = [];
    const add = l => { l = (fix(l) || '').trim(); if (l && !seen.has(l.toLowerCase())) { seen.add(l.toLowerCase()); labels.push(l); } };
    LABELS[key].forEach(add);
    LF.Store.all('contacts').forEach(c => (c[key] || []).forEach(x => add(x.label)));
    add(value);
    const NEW = ':new';
    const sel = LF.select(value, labels.map(l => [l, l]).concat([[NEW, 'New label\u2026']]), { 'aria-label': 'Label' });
    const txt = LF.input('', { placeholder: 'Label', autocapitalize: 'words', 'aria-label': 'New label' });
    const box = h('div', { class: 'multi-label' }, sel, txt);
    txt.hidden = true;
    let last = sel.value;
    sel.onchange = () => {
      if (sel.value !== NEW) { last = sel.value; return; }
      sel.hidden = true; txt.hidden = false; txt.value = ''; txt.focus();
    };
    txt.onblur = () => { if (!txt.value.trim()) { sel.value = last; sel.hidden = false; txt.hidden = true; } };
    Object.defineProperty(box, 'value', { get: () => txt.hidden ? sel.value : txt.value });
    return box;
  }

  // Day, month and optional year; reads back as 'YYYY-MM-DD' or '--MM-DD'.
  // A day, month and optional year; withAge adds an Age box kept in step with the year.
  function dateInput(value, withAge) {
    const known = value && !value.startsWith('--');
    const dSel = LF.select(value ? String(+value.slice(-2)) : '', [['', 'Day']].concat(Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])), { 'aria-label': 'Day' });
    const mSel = LF.select(value ? String(+value.slice(-5, -3)) : '', [['', 'Month']].concat(D.MONTHS.map((m, i) => [String(i + 1), m])), { 'aria-label': 'Month' });
    const yIn = LF.input(known ? value.slice(0, 4) : '', { inputmode: 'numeric', placeholder: 'Year', maxlength: 4, 'aria-label': 'Year (optional)' });
    const box = h('div', { class: 'date-input' }, dSel, mSel, yIn);
    if (withAge) {
      const ageIn = LF.input('', { inputmode: 'numeric', placeholder: 'Age', maxlength: 3, 'aria-label': 'Age' });
      // Whether this year's birthday has come yet, by today.
      const had = () => { const t = D.today(); return D.pad(+mSel.value) + '-' + D.pad(+dSel.value) <= t.slice(5); };
      const fromYear = () => {
        const y = yIn.value.trim();
        if (!/^\d{4}$/.test(y) || !dSel.value || !mSel.value) return;
        const age = +D.today().slice(0, 4) - y - (had() ? 0 : 1);
        ageIn.value = age >= 0 ? String(age) : '';
      };
      const fromAge = () => {
        const a = ageIn.value.trim();
        if (!/^\d{1,3}$/.test(a) || !dSel.value || !mSel.value) return;
        yIn.value = String(+D.today().slice(0, 4) - a - (had() ? 0 : 1));
      };
      yIn.addEventListener('input', fromYear);
      ageIn.addEventListener('input', fromAge);
      dSel.addEventListener('change', () => yIn.value ? fromYear() : fromAge());
      mSel.addEventListener('change', () => yIn.value ? fromYear() : fromAge());
      box.append(h('label', { class: 'age-line' }, h('span', { text: 'Age' }), ageIn));
      fromYear();
    }
    box.lfValue = () => {
      const d = +dSel.value, m = +mSel.value, y = yIn.value.trim();
      if (!d || !m) return '';
      const md = D.pad(m) + '-' + D.pad(Math.min(d, m === 2 ? 29 : D.daysIn(2001, m)));
      return /^\d{4}$/.test(y) ? y + '-' + md : '--' + md;
    };
    return box;
  }

  // A label saved on the other person, as this person would say it: Parent of reads Child of, Sibling and Partner stay.
  function viewLabel(label) {
    if (!LF.Connections.kind(label)) return LF.Connections.reverse(label) || label;
    const l = LF.Connections.phrase(label, false);
    return l === 'Sibling of' ? 'Sibling' : l === 'Partner of' ? 'Partner' : l;
  }

  // Search to pick someone in Life; a typed name with nobody picked is someone not in Life.
  function relationInput(it) {
    const pick = picker(it.contactId && LF.Store.get('contacts', it.contactId) ? [it.contactId] : [], true);
    const txt = pick.querySelector('input');
    txt.placeholder = 'Search people, or type a name';
    txt.value = it.contactId ? '' : it.name || '';
    pick.classList.add('relation-input');
    const chosen = pick.lfValue;
    pick.lfValue = () => { const id = chosen()[0]; return id ? { contactId: id } : (txt.value.trim() ? { name: txt.value.trim() } : null); };
    return pick;
  }

  function edit(c, preset) {
    const isNew = !c;
    const key = 'contacts:' + (c ? c.id : 'new');
    const draft = LF.drafts.get(key);
    const rec = draft || (c ? JSON.parse(JSON.stringify(c)) : Object.assign({ giftReminders: true }, preset || {}));
    // Connections saved on the other person are shown here too, marked with who holds them.
    if (c && !draft) for (const x of LF.Connections.incoming(c)) if (!(c.relations || []).some(r => r.contactId === x.other.id)) {
      const label = viewLabel(x.label);
      rec.relations = (rec.relations || []).concat({ label, contactId: x.other.id, from: x.other.id, was: label });
    }
    let photo = rec.photo || '';
    const avatarBox = h('div', { class: 'photo-pick' });
    const photoInput = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const showPhoto = () => avatarBox.replaceChildren(LF.avatar(Object.assign({}, rec, { photo, id: rec.id || 'new' }), 84),
      h('div', { class: 'photo-actions' },
        h('button', { type: 'button', class: 'text-btn', text: photo ? 'Change photo' : 'Add photo', onclick: () => photoInput.click() }),
        photo ? h('button', { type: 'button', class: 'text-btn', text: 'Remove', onclick: () => { photo = ''; showPhoto(); } }) : null));
    photoInput.onchange = async () => {
      const f = photoInput.files[0];
      if (!f) return;
      try { photo = await LF.shrinkPhoto(f); showPhoto(); } catch (e) { LF.toastError('Could not read that picture'); }
    };
    showPhoto();
    const f = {
      first: LF.input(rec.first, { placeholder: 'First name', autofocus: true, autocapitalize: 'words' }),
      middle: LF.input(rec.middle, { placeholder: 'Middle name', autocapitalize: 'words' }),
      last: LF.input(rec.last, { placeholder: 'Last name', autocapitalize: 'words' }),
      nickname: LF.input(rec.nickname, { placeholder: 'Nickname' }),
      company: LF.input(rec.company, { placeholder: 'Company' }),
      title: LF.input(rec.title, { placeholder: 'Job title' }),
      birthday: dateInput(rec.birthday || '', true),
      tags: tagInput(rec.tags || []),
      howMet: LF.input(rec.howMet, { placeholder: 'Where or how you met' }),
      notes: h('textarea', { rows: 4, text: rec.notes || '', placeholder: 'Anything worth remembering: sizes, likes, kids\u2019 names' }),
      gifts: h('input', { type: 'checkbox', checked: rec.giftReminders !== false }),
      me: h('input', { type: 'checkbox', checked: !!rec.me })
    };
    const lists = {
      phones: multi('Phone', 'phones', rec.phones, { type: 'tel', inputmode: 'tel', noun: 'number', placeholder: 'Number', open: true }),
      emails: multi('Email', 'emails', rec.emails, { type: 'email', inputmode: 'email', noun: 'email', placeholder: 'Address', open: true }),
      addresses: multi('Address', 'addresses', rec.addresses, { noun: 'address', open: true }),
      links: multi('Links', 'links', rec.links, { type: 'url', inputmode: 'url', noun: 'link', placeholder: 'Address' }),
      dates: multi('Other dates', 'dates', rec.dates, { noun: 'date' }),
      relations: multi('Connections', 'relations', rec.relations, { noun: 'connection' })
    };
    const body = h('form', { class: 'form', onsubmit: e => e.preventDefault() },
      photoInput, avatarBox,
      h('div', { class: 'group' }, f.first, f.middle, f.last, f.nickname),
      h('div', { class: 'group' }, f.company, f.title),
      LF.field('Birthday', f.birthday, 'The year is optional; give an age instead to work it out'),
      h('div', { class: 'group' }, lists.phones, lists.emails, lists.addresses),
      LF.field('Tags', f.tags, 'Type to find a tag or make a new one'),
      h('label', { class: 'switch-line' }, f.gifts, h('span', null, h('b', { text: 'Gift reminders' }), h('span', { class: 'field-hint', text: 'Remind me before their birthday' + (LF.settings().christmasGifts ? ' and Christmas' : '') }))),
      h('label', { class: 'switch-line' }, f.me, h('span', null, h('b', { text: 'This is me' }), h('span', { class: 'field-hint', text: 'Shown as Me at the top of People' }))),
      h('div', { class: 'group' }, lists.dates, lists.relations, lists.links),
      LF.field('How we met', f.howMet),
      LF.field('Notes', f.notes),
      isNew ? null : h('button', { type: 'button', class: 'danger-btn', text: 'Delete ' + name(c), onclick: async () => {
        if (await LF.confirm('Delete ' + name(c) + ' and the gifts that are only for them? Events and shared gifts stay, without them.', 'Delete', true)) {
          const list = filtered(), at = list.findIndex(x => x.id === c.id);
          landOn = at < 0 ? '' : (list[at + 1] || list[at - 1] || {}).id || '';
          LF.undoable('Deleted ' + name(c), () => LF.Store.remove('contacts', c.id));
          sheet.close();
          location.hash = '#/people';
        }
      } }));
    const collect = () => {
      for (const k of ['first', 'middle', 'last', 'nickname', 'company', 'title', 'howMet', 'notes']) rec[k] = f[k].value.trim();
      rec.birthday = f.birthday.lfValue();
      rec.tags = f.tags.lfValue();
      rec.giftReminders = f.gifts.checked;
      rec.photo = photo;
      if (f.me.checked) rec.me = true; else delete rec.me;
      for (const k in lists) rec[k] = lists[k].lfRead();
      for (const k of Object.keys(rec)) if (rec[k] === '' || (Array.isArray(rec[k]) && !rec[k].length)) delete rec[k];
      return rec;
    };
    const sheet = LF.sheet.open({
      title: isNew ? 'New person' : 'Edit', body, doneLabel: 'Save',
      draft: { key, read: collect, restored: !!draft, discard: () => edit(c, preset) },
      done: () => {
        collect();
        if (!rec.first && !rec.last && !rec.nickname && !rec.company) { LF.toastError('Add a name first'); return false; }
        // A connection held by the other person stays there unless it was changed or removed here; a changed one moves here.
        const kept = new Set((rec.relations || []).filter(r => r.from && r.contactId === r.from && r.label === r.was).map(r => r.from));
        const own = (rec.relations || []).filter(r => !r.from || !kept.has(r.from) || r.contactId !== r.from || r.label !== r.was).map(r => { const o = Object.assign({}, r); delete o.from; delete o.was; return o; });
        if (own.length) rec.relations = own; else delete rec.relations;
        let others = false;
        if (c) for (const x of LF.Connections.incoming(c)) {
          if (kept.has(x.other.id) || (c.relations || []).some(r => r.contactId === x.other.id)) continue;
          LF.Store.put('contacts', Object.assign({}, x.other, { relations: (x.other.relations || []).filter(r => r.contactId !== c.id) }));
          others = true;
        }
        const saved = LF.Store.put('contacts', rec);
        // Only one contact is Me.
        if (saved.me) for (const o of LF.Store.all('contacts')) if (o.me && o.id !== saved.id) { delete o.me; LF.Store.put('contacts', o); }
        if (isNew) location.hash = '#/people/' + saved.id;
        if (others || JSON.stringify((c && c.relations) || []) !== JSON.stringify(saved.relations || [])) setTimeout(() => LF.Connections.suggest(c || { id: saved.id }), 250);
        const fresh = (saved.relations || []).find(r => r.contactId && LF.Store.get('contacts', r.contactId) && LF.Connections.needsReverse(r.label));
        if (fresh) setTimeout(() => LF.Connections.askReverse(fresh.label, shortName(saved), shortName(LF.Store.get('contacts', fresh.contactId))), 400);
      }
    });
  }

  // Tags as chips, with a box that suggests existing tags and makes new ones on Return or a comma.
  function tagInput(initial) {
    let chosen = [...initial];
    const box = h('div', { class: 'tag-input' });
    const chipsEl = h('div', { class: 'chips' });
    const input = LF.input('', { placeholder: 'Add a tag', 'aria-label': 'Add a tag', autocapitalize: 'off' });
    const list = h('div', { class: 'picker-results' });
    const addTag = t => {
      t = t.trim().replace(/,/g, '');
      if (t && !chosen.some(x => x.toLowerCase() === t.toLowerCase())) chosen.push(tags().find(x => x.toLowerCase() === t.toLowerCase()) || t);
      input.value = '';
      draw();
      suggest();
    };
    const draw = () => chipsEl.replaceChildren(...chosen.map(t => h('span', { class: 'chip person-chip tag-chip' }, LF.iconEl('tag', 14), t,
      h('button', { type: 'button', class: 'chip-x', html: LF.icon('close', 14), 'aria-label': 'Remove ' + t, onclick: () => { chosen = chosen.filter(x => x !== t); draw(); suggest(); } }))));
    const suggest = () => {
      const q = LF.fold(input.value).trim();
      const open = document.activeElement === input || q;
      const matches = tags().filter(t => !chosen.includes(t) && (!q || LF.fold(t).includes(q))).slice(0, 8);
      const items = matches.map(t => h('button', { type: 'button', class: 'picker-item', onpointerdown: e => e.preventDefault(), onclick: () => addTag(t) }, LF.iconEl('tag', 16), t));
      if (q && !tags().some(t => LF.fold(t) === q) && !chosen.some(t => LF.fold(t) === q)) items.push(h('button', { type: 'button', class: 'picker-item', onpointerdown: e => e.preventDefault(), onclick: () => addTag(input.value) }, LF.iconEl('plus', 16), 'New tag "' + input.value.trim() + '"'));
      list.replaceChildren(...(open ? items : []));
    };
    input.addEventListener('input', () => { if (input.value.includes(',')) addTag(input.value); else suggest(); });
    input.addEventListener('focus', suggest);
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) list.replaceChildren(); }, 150));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) addTag(input.value); }
      else if (e.key === 'Backspace' && !input.value && chosen.length) { chosen.pop(); draw(); suggest(); }
    });
    box.append(chipsEl, input, list);
    draw();
    box.lfValue = () => { if (input.value.trim()) addTag(input.value); return chosen.slice(); };
    return box;
  }

  // Picks people for an event or a gift: chips of the chosen plus a search box.
  // onpick(id) runs after each pick.
  // opts.open(id) makes a chosen name a button that opens that person.
  function picker(ids, single, onpick, opts) {
    let chosen = [...(ids || [])];
    const box = h('div', { class: 'picker' });
    const chipsEl = h('div', { class: 'chips' });
    const search = LF.input('', { placeholder: single ? 'Search people' : 'Add people', type: 'search', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false' });
    const results = h('div', { class: 'picker-results' });
    const draw = () => {
      chipsEl.replaceChildren(...chosen.map(id => LF.Store.get('contacts', id)).filter(Boolean).map(c =>
        h('span', { class: 'chip person-chip' + (opts && opts.open ? ' opens' : '') },
          opts && opts.open ? h('button', { type: 'button', class: 'chip-open', 'aria-label': 'Open ' + name(c), onclick: e => { e.preventDefault(); opts.open(c.id); } }, LF.avatar(c, 20), name(c)) : [LF.avatar(c, 20), name(c)],
          h('button', { type: 'button', class: 'chip-x', html: LF.icon('close', 14), 'aria-label': 'Remove ' + name(c), onclick: e => { e.preventDefault(); chosen = chosen.filter(x => x !== c.id); draw(); } }))));
      search.hidden = single && chosen.length > 0;
    };
    const pick = id => {
      if (!id || chosen.includes(id)) return;
      chosen = single ? [id] : chosen.concat(id);
      search.value = '';
      results.replaceChildren();
      draw();
      if (onpick) onpick(id);
    };
    const find = () => {
      const q = LF.fold(search.value).trim();
      results.replaceChildren();
      if (!q) return;
      LF.Store.all('contacts').filter(c => !chosen.includes(c.id) && LF.fold(name(c) + ' ' + (c.nickname || '')).includes(q)).slice(0, 6).forEach(c =>
        results.append(h('button', { type: 'button', class: 'picker-item', 'data-id': c.id }, LF.avatar(c, 24), nameEl(c, 'picker-name'))));
    };
    // Taps are read on the list, and keep the keyboard up, so a redraw or the keyboard closing mid-tap cannot lose them.
    let down = null;
    results.addEventListener('pointerdown', e => { e.preventDefault(); down = { x: e.clientX, y: e.clientY }; });
    results.addEventListener('pointerup', e => {
      const b = e.target.closest('.picker-item');
      if (b && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) pick(b.dataset.id);
      down = null;
    });
    results.addEventListener('click', e => { const b = e.target.closest('.picker-item'); if (b) pick(b.dataset.id); });
    search.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const b = results.querySelector('.picker-item');
      if (b) pick(b.dataset.id);
    });
    search.addEventListener('input', find);
    box.append(chipsEl, search, results);
    draw();
    box.lfValue = () => chosen.slice();
    return box;
  }

  return { render, edit, name, shortName, nickFirst, nameEl, fullName, tags, picker, birthdayText, haystack, dateInput, sortKey };
})();
