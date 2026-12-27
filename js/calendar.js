'use strict';

// Calendar views: month, week, agenda and year.
LF.Calendar = (function () {
  const h = LF.h, D = LF.D;
  const VIEWS = [['agenda', 'Agenda'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']];
  const HOUR = 48;
  let view = localStorage.getItem('life.calView') || 'month';
  let cursor = D.today();
  let agendaBack = 0, agendaAhead = 90;

  const narrow = () => window.innerWidth < 700;

  function render(main, params) {
    if (params[0] && VIEWS.some(v => v[0] === params[0])) view = params[0];
    if (params[1] && D.valid(params[1])) cursor = params[1];
    localStorage.setItem('life.calView', view);
    main.className = 'view calendar cal-' + view;
    const body = h('div', { class: 'cal-body' });
    main.replaceChildren(toolbar(), body);
    ({ month, week, agenda, year })[view](body);
  }

  function go(v, d) {
    location.hash = '#/calendar/' + (v || view) + '/' + (d || cursor);
  }

  function title() {
    if (view === 'year') return String(D.year(cursor));
    if (view === 'week') {
      const [a, b] = weekRange();
      if (D.month(a) === D.month(b)) return D.MONTHS[D.month(a) - 1] + ' ' + D.year(a);
      return D.MONTHS[D.month(a) - 1].slice(0, 3) + ' - ' + D.MONTHS[D.month(b) - 1].slice(0, 3) + ' ' + D.year(b);
    }
    if (view === 'agenda') return 'Agenda';
    return D.MONTHS[D.month(cursor) - 1] + ' ' + D.year(cursor);
  }

  function step(dir) {
    if (view === 'month') return D.addMonths(D.make(D.year(cursor), D.month(cursor), 1), dir);
    if (view === 'week') return D.add(cursor, dir * (narrow() ? 3 : 7));
    if (view === 'year') return D.make(D.year(cursor) + dir, D.month(cursor), 1);
    return D.add(cursor, dir * 30);
  }

  function toolbar() {
    const seg = h('div', { class: 'seg', role: 'tablist' }, VIEWS.map(([v, label]) =>
      h('button', { class: v === view ? 'on' : '', role: 'tab', 'aria-selected': String(v === view), text: label, onclick: () => go(v) })));
    return h('div', { class: 'cal-toolbar' },
      h('h1', { class: 'cal-title', text: title() }),
      h('div', { class: 'cal-nav' },
        view === 'agenda' ? null : h('button', { class: 'icon-btn', html: LF.icon('back'), 'aria-label': 'Previous', title: 'Previous', onclick: () => go(null, step(-1)) }),
        h('button', { class: 'text-btn', text: 'Today', onclick: () => { agendaBack = 0; go(null, D.today()); } }),
        view === 'agenda' ? null : h('button', { class: 'icon-btn', html: LF.icon('next'), 'aria-label': 'Next', title: 'Next', onclick: () => go(null, step(1)) })),
      seg,
      h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'New event (N)', 'aria-label': 'New event', onclick: () => LF.Events.edit(null, { date: cursor }) }));
  }

  function weekCols() {
    const ws = LF.settings().weekStart;
    return Array.from({ length: 7 }, (_, i) => D.DAYS[(ws + i) % 7]);
  }

  function month(body) {
    const first = D.make(D.year(cursor), D.month(cursor), 1);
    const start = D.weekStart(first);
    const last = D.make(D.year(cursor), D.month(cursor), D.daysIn(D.year(cursor), D.month(cursor)));
    const weeks = Math.ceil((D.diff(start, last) + 1) / 7);
    const end = D.add(start, weeks * 7 - 1);
    const map = LF.Occ.byDay(LF.Occ.between(start, end));
    const today = D.today();
    const maxChips = narrow() ? 0 : 3;
    const grid = h('div', { class: 'month-grid', style: 'grid-template-rows: auto repeat(' + weeks + ', 1fr)' },
      weekCols().map(d => h('div', { class: 'dow', text: narrow() ? d[0] : d.slice(0, 3) })));
    for (let i = 0; i < weeks * 7; i++) {
      const d = D.add(start, i);
      const list = map[d] || [];
      const cell = h('div', { class: 'day' + (D.month(d) !== D.month(cursor) ? ' out' : '') + (d === today ? ' today' : '') + (d === cursor ? ' sel' : '') + (d < today ? ' past' : ''), tabindex: 0,
        onclick: () => { cursor = d; go('month', d); },
        ondblclick: () => LF.Events.edit(null, { date: d }) },
        h('span', { class: 'day-num', text: D.day(d) }));
      if (maxChips) {
        list.slice(0, maxChips).forEach(o => cell.append(h('span', { class: 'chip-ev' + (o.kind === 'event' && !o.ev.startTime ? ' solid' : ''), style: '--c:' + o.colour, text: o.title, title: (o.kind === 'event' && o.ev.startTime ? D.time(o.ev.startTime) + ' ' : '') + o.title })));
        if (list.length > maxChips) cell.append(h('span', { class: 'more', text: '+' + (list.length - maxChips) + ' more' }));
      } else if (list.length) {
        cell.append(h('span', { class: 'dots' }, list.slice(0, 4).map(o => h('i', { style: 'background:' + o.colour }))));
      }
      grid.append(cell);
    }
    body.append(h('div', { class: 'month-wrap' }, grid, dayPanel(cursor, map[cursor] || [])));
  }

  function dayPanel(d, list) {
    return h('div', { class: 'day-panel' },
      h('div', { class: 'day-panel-head' },
        h('div', null, h('div', { class: 'day-panel-title', text: D.fmt(d, 'day') }), h('div', { class: 'muted small', text: D.rel(d) })),
        h('button', { class: 'icon-btn', html: LF.icon('plus'), 'aria-label': 'New event on this day', onclick: () => LF.Events.edit(null, { date: d }) })),
      list.length ? h('div', { class: 'mini-list' }, list.map(o => LF.Events.row(o))) : h('p', { class: 'muted pad-s', text: 'Nothing planned.' }));
  }

  function weekRange() {
    const n = narrow() ? 3 : 7;
    const a = narrow() ? cursor : D.weekStart(cursor);
    return [a, D.add(a, n - 1), n];
  }

  function week(body) {
    const [a, b, n] = weekRange();
    const occ = LF.Occ.between(a, b);
    const today = D.today();
    const days = Array.from({ length: n }, (_, i) => D.add(a, i));
    const allDay = occ.filter(o => !(o.kind === 'event' && o.ev.startTime && o.end === o.date));
    const timed = occ.filter(o => o.kind === 'event' && o.ev.startTime && o.end === o.date);
    const cols = 'grid-template-columns: 52px repeat(' + n + ', 1fr)';
    const head = h('div', { class: 'week-head', style: cols }, h('div'),
      days.map(d => h('button', { class: 'week-day' + (d === today ? ' today' : ''), onclick: () => go('month', d) },
        h('span', { text: D.DAYS[D.weekday(d)].slice(0, 3) }), h('b', { text: D.day(d) }))));
    const allRow = h('div', { class: 'week-allday', style: cols }, h('div', { class: 'gutter-label', text: 'all day' }),
      days.map(d => h('div', { class: 'allday-cell' }, allDay.filter(o => o.date <= d && o.end >= d).map(o =>
        h('button', { class: 'chip-ev solid', style: '--c:' + o.colour, text: o.title, onclick: () => LF.Events.open(o) })))));
    const grid = h('div', { class: 'week-grid', style: cols + ';height:' + HOUR * 24 + 'px' });
    const gutter = h('div', { class: 'gutter' });
    for (let i = 1; i < 24; i++) gutter.append(h('span', { style: 'top:' + i * HOUR + 'px', text: D.time(D.pad(i) + ':00') }));
    grid.append(gutter);
    for (const d of days) {
      const col = h('div', { class: 'week-col' + (d === today ? ' today' : '') });
      col.addEventListener('click', e => {
        if (e.target !== col) return;
        const m = Math.floor(e.offsetY / HOUR * 2) * 30;
        LF.Events.edit(null, { date: d, time: D.pad(Math.floor(m / 60)) + ':' + D.pad(m % 60) });
      });
      for (const p of layout(timed.filter(o => o.date === d))) {
        const top = D.mins(p.o.ev.startTime) / 60 * HOUR;
        const ht = Math.max(22, (Math.max(D.mins(p.o.ev.endTime || p.o.ev.startTime), D.mins(p.o.ev.startTime) + 30) - D.mins(p.o.ev.startTime)) / 60 * HOUR - 2);
        const short = ht < 40;
        col.append(h('button', { class: 'week-ev' + (short ? ' short' : ''), style: '--c:' + p.o.colour + ';top:' + top + 'px;height:' + ht + 'px;left:' + (p.col / p.cols * 100) + '%;width:calc(' + (100 / p.cols) + '% - 3px)', onclick: () => LF.Events.open(p.o) },
          h('b', { text: p.o.title }), h('span', { text: D.time(p.o.ev.startTime) + (p.o.ev.location ? ' \u00b7 ' + p.o.ev.location : '') })));
      }
      if (d === today) col.append(h('div', { class: 'now-line', style: 'top:' + D.nowMinutes() / 60 * HOUR + 'px' }));
      grid.append(col);
    }
    const scroller = h('div', { class: 'week-scroll' }, grid);
    body.append(head, allRow, scroller);
    requestAnimationFrame(() => { scroller.scrollTop = Math.max(0, (days.includes(today) ? D.nowMinutes() / 60 - 2 : 7.5) * HOUR); });
  }

  // Side-by-side columns for overlapping timed events.
  function layout(list) {
    const items = list.map(o => ({ o, s: D.mins(o.ev.startTime), e: Math.max(D.mins(o.ev.endTime || o.ev.startTime), D.mins(o.ev.startTime) + 30) })).sort((x, y) => x.s - y.s || y.e - x.e);
    const out = [];
    let group = [], ends = [], groupEnd = -1;
    const flush = () => { for (const g of group) g.cols = ends.length; out.push(...group); group = []; ends = []; };
    for (const it of items) {
      if (it.s >= groupEnd && group.length) flush();
      let c = ends.findIndex(e => e <= it.s);
      if (c < 0) { c = ends.length; ends.push(it.e); } else ends[c] = it.e;
      it.col = c;
      group.push(it);
      groupEnd = Math.max(groupEnd, it.e);
    }
    flush();
    return out;
  }

  function agenda(body) {
    const today = D.today();
    const from = D.add(cursor, -agendaBack), to = D.add(cursor, agendaAhead);
    const map = LF.Occ.byDay(LF.Occ.between(from, to));
    const list = h('div', { class: 'agenda' });
    list.append(h('button', { class: 'load-more', text: 'Show earlier', onclick: () => { agendaBack += 60; render(body.parentElement, []); } }));
    let lastMonth = '';
    let anchor = null;
    for (let d = from; d <= to; d = D.add(d, 1)) {
      const items = map[d] || [];
      if (!items.length && d !== today) continue;
      const mk = d.slice(0, 7);
      if (mk !== lastMonth) { lastMonth = mk; list.append(h('div', { class: 'agenda-month', text: D.fmt(d, 'my') })); }
      const dayEl = h('div', { class: 'agenda-day' + (d === today ? ' today' : '') + (d < today ? ' past' : '') },
        h('button', { class: 'agenda-date', onclick: () => go('month', d) }, h('span', { text: D.DAYS[D.weekday(d)].slice(0, 3) }), h('b', { text: D.day(d) })),
        h('div', { class: 'agenda-items' }, items.length ? items.map(o => LF.Events.row(Object.assign({}, o, { past: d < today }))) : h('p', { class: 'muted small pad-s', text: 'Nothing planned today' })));
      if (!anchor && d >= cursor) anchor = dayEl;
      list.append(dayEl);
    }
    list.append(h('button', { class: 'load-more', text: 'Show more', onclick: () => { agendaAhead += 90; render(body.parentElement, []); } }));
    body.append(list);
    if (anchor && !agendaBack) requestAnimationFrame(() => anchor.scrollIntoView({ block: 'start' }));
  }

  function year(body) {
    const y = D.year(cursor);
    const map = LF.Occ.byDay(LF.Occ.between(D.make(y, 1, 1), D.make(y, 12, 31)));
    const today = D.today();
    const wrap = h('div', { class: 'year-grid' });
    for (let m = 1; m <= 12; m++) {
      const first = D.make(y, m, 1);
      const lead = D.diff(D.weekStart(first), first);
      const cells = [];
      for (let i = 0; i < lead; i++) cells.push(h('span'));
      for (let d = 1; d <= D.daysIn(y, m); d++) {
        const k = D.make(y, m, d);
        const list = map[k] || [];
        const special = list.find(o => o.kind === 'birthday' || o.kind === 'date') || list.find(o => o.kind === 'holiday');
        const evs = list.filter(o => o.kind === 'event');
        cells.push(h('button', {
          class: 'y-day' + (k === today ? ' today' : '') + (k < today ? ' past' : '') + (evs.length ? ' has' : ''),
          style: special ? '--s:' + special.colour : evs.length ? '--s:transparent;--e:' + evs[0].colour : null,
          title: D.fmt(k, 'day') + (list.length ? ': ' + list.map(o => o.title).join(', ') : ''),
          onclick: () => go('month', k)
        }, h('span', { text: d }), special ? h('i', { class: 'mark' }) : null));
      }
      wrap.append(h('div', { class: 'y-month' + (y === D.year(today) && m === D.month(today) ? ' current' : '') },
        h('button', { class: 'y-title', text: D.MONTHS[m - 1], onclick: () => go('month', first) }),
        h('div', { class: 'y-dow' }, weekCols().map(d => h('span', { text: d[0] }))),
        h('div', { class: 'y-days' }, cells)));
    }
    const key = h('div', { class: 'y-key' }, LF.Store.calendars().filter(c => !c.hidden).map(c => h('span', null, h('i', { style: 'background:' + c.colour }), c.name)));
    body.append(wrap, key);
  }

  function setCursor(d) { cursor = d; }

  return { render, go, setCursor, cursor: () => cursor, view: () => view };
})();
