'use strict';

// Calendar dates as 'YYYY-MM-DD' strings in local time, and times as 'HH:MM'.
LF.D = (function () {
  const DAY = 86400000;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const pad = n => String(n).padStart(2, '0');
  const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const make = (y, m, d) => key(new Date(y, m - 1, d));
  const today = () => key(new Date());
  const add = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
  const addMonths = (k, n) => { const d = parse(k); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, daysIn(d.getFullYear(), d.getMonth() + 1))); return key(d); };
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
  const daysIn = (y, m) => new Date(y, m, 0).getDate();
  const weekday = k => parse(k).getDay();
  const year = k => +k.slice(0, 4);
  const month = k => +k.slice(5, 7);
  const day = k => +k.slice(8, 10);
  const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const valid = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '');

  function weekStart(k) {
    const ws = LF.settings().weekStart;
    return add(k, -((weekday(k) - ws + 7) % 7));
  }

  function nowMinutes() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function mins(t) { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m; }

  function time(t) {
    if (!t) return '';
    if (LF.settings().clock === '24') return t;
    let [h, m] = t.split(':').map(Number);
    const ap = h < 12 ? 'am' : 'pm';
    h = h % 12 || 12;
    return h + (m ? ':' + pad(m) : '') + ap;
  }

  // Formats: 'Mon 4 Jan', 'Monday 4 January 2027', and so on.
  function fmt(k, style) {
    const d = parse(k);
    const wd = DAYS[d.getDay()], mo = MONTHS[d.getMonth()];
    switch (style) {
      case 'long': return wd + ' ' + d.getDate() + ' ' + mo + ' ' + d.getFullYear();
      case 'day': return wd + ' ' + d.getDate() + ' ' + mo;
      case 'dm': return d.getDate() + ' ' + mo;
      case 'dmy': return d.getDate() + ' ' + mo.slice(0, 3) + ' ' + d.getFullYear();
      case 'my': return mo + ' ' + d.getFullYear();
      default: return wd.slice(0, 3) + ' ' + d.getDate() + ' ' + mo.slice(0, 3);
    }
  }

  // 'Today', 'Tomorrow', 'in 5 days', '3 weeks ago'.
  function rel(k) {
    const n = diff(today(), k);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    const a = Math.abs(n);
    let s;
    if (a < 14) s = a + ' days';
    else if (a < 60) s = Math.round(a / 7) + ' weeks';
    else if (a < 700) s = Math.round(a / 30.44) + ' months';
    else s = Math.round(a / 365.25) + ' years';
    return n > 0 ? 'in ' + s : s + ' ago';
  }

  // Anonymous Gregorian algorithm.
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), dy = ((h + l - 7 * m + 114) % 31) + 1;
    return make(y, mo, dy);
  }

  function nthWeekday(y, m, wd, n) {
    if (n > 0) { const first = make(y, m, 1); return add(first, (wd - weekday(first) + 7) % 7 + (n - 1) * 7); }
    const last = make(y, m, daysIn(y, m));
    return add(last, -((weekday(last) - wd + 7) % 7));
  }

  // Bank holidays for England and Wales, with weekend substitutes.
  function bankHolidays(y) {
    const out = [];
    let ny = make(y, 1, 1);
    if (weekday(ny) === 6) ny = add(ny, 2); else if (weekday(ny) === 0) ny = add(ny, 1);
    out.push([ny, "New Year's Day"]);
    const e = easter(y);
    out.push([add(e, -2), 'Good Friday'], [add(e, 1), 'Easter Monday']);
    out.push([nthWeekday(y, 5, 1, 1), 'Early May bank holiday'], [nthWeekday(y, 5, 1, -1), 'Spring bank holiday'], [nthWeekday(y, 8, 1, -1), 'Summer bank holiday']);
    const xmas = make(y, 12, 25), wdx = weekday(xmas);
    if (wdx === 6) out.push([add(xmas, 2), 'Christmas Day (substitute)'], [add(xmas, 3), 'Boxing Day (substitute)']);
    else if (wdx === 0) out.push([add(xmas, 1), 'Boxing Day'], [add(xmas, 2), 'Christmas Day (substitute)']);
    else if (wdx === 5) out.push([xmas, 'Christmas Day'], [add(xmas, 3), 'Boxing Day (substitute)']);
    else out.push([xmas, 'Christmas Day'], [add(xmas, 1), 'Boxing Day']);
    return out;
  }

  // UK clock changes: the last Sunday of March and of October.
  function clockChanges(y) {
    return [
      [nthWeekday(y, 3, 0, -1), 'Clocks go forward (summer time starts)'],
      [nthWeekday(y, 10, 0, -1), 'Clocks go back (summer time ends)']
    ];
  }

  // Days that often call for a card or a gift.
  function occasions(y) {
    return [
      [make(y, 2, 14), "Valentine's Day"],
      [add(easter(y), -47), 'Shrove Tuesday (Pancake Day, Carnival)'],
      [add(easter(y), -21), 'Mothering Sunday'],
      [add(easter(y), 0), 'Easter Sunday'],
      [nthWeekday(y, 6, 0, 3), "Father's Day"],
      [make(y, 10, 31), 'Halloween'],
      [make(y, 11, 5), 'Bonfire Night'],
      [nthWeekday(y, 11, 0, 2), 'Remembrance Sunday'],
      [make(y, 12, 24), 'Christmas Eve'],
      [make(y, 12, 25), 'Christmas Day'],
      [make(y, 12, 31), "New Year's Eve"]
    ];
  }

  return { DAY, MONTHS, DAYS, pad, key, parse, make, today, add, addMonths, diff, daysIn, weekday, year, month, day, leap, valid, weekStart, nowMinutes, mins, time, fmt, rel, easter, nthWeekday, bankHolidays, occasions, clockChanges };
})();

// Expands events, birthdays, dates and holidays into occurrences for a range of days.
LF.Occ = (function () {
  const D = LF.D;

  // Each occurrence: { kind, id, title, date, end, start (time or ''), endTime, colour, cal, ev, contact, age, label }
  function between(from, to) {
    const out = [];
    const cals = LF.Store.calendarMap();
    for (const ev of LF.Store.all('events')) {
      const cal = cals[ev.calendar] || cals.personal;
      if (cal && cal.hidden) continue;
      for (const d of eventDates(ev, from, to)) {
        out.push({ kind: 'event', id: ev.id + '@' + d, title: ev.title || 'Untitled', date: d, end: D.add(d, span(ev)), start: ev.startTime || '', endTime: ev.endTime || '', colour: cal ? cal.colour : LF.PALETTE[4], cal: cal ? cal.id : '', ev });
      }
    }
    if (!(cals.birthdays && cals.birthdays.hidden)) {
      for (const c of LF.Store.all('contacts')) {
        if (c.birthday) yearly(c.birthday, from, to, (d, years) => out.push({ kind: 'birthday', id: 'b-' + c.id + '@' + d, title: LF.People.nickFirst(c), date: d, end: d, start: '', colour: cals.birthdays.colour, cal: 'birthdays', contact: c, age: years }));
        for (const x of c.dates || []) {
          if (x.date) yearly(x.date, from, to, (d, years) => out.push({ kind: 'date', id: 'd-' + c.id + '-' + x.date + '@' + d, title: LF.People.nickFirst(c) + ': ' + (x.label || 'Date'), label: x.label || 'Date', date: d, end: d, start: '', colour: cals.birthdays.colour, cal: 'birthdays', contact: c, age: years }));
        }
      }
    }
    if (cals.jobs && !cals.jobs.hidden) {
      const today = D.today();
      for (const j of LF.Store.all('jobs')) {
        if (j.finished) continue;
        const d = LF.Jobs.shownOn(j, today);
        if (d && d >= from && d <= to) out.push({ kind: 'job', id: 'job-' + j.id, title: j.title, date: d, end: d, start: '', colour: cals.jobs.colour, cal: 'jobs', job: j, late: !!j.date && j.date < today });
      }
      for (const j of LF.Jobs.giftJobs(from, to)) out.push({ kind: 'job', id: 'job-' + j.id, title: j.title, date: j.date, end: j.date, start: '', colour: cals.jobs.colour, cal: 'jobs', job: j, late: false });
    }
    if (cals.holidays && !cals.holidays.hidden) {
      for (let y = D.year(from); y <= D.year(to); y++) {
        const seen = new Set();
        for (const [d, name] of D.bankHolidays(y).concat(D.occasions(y), D.clockChanges(y))) {
          if (d < from || d > to || seen.has(d + name)) continue;
          seen.add(d + name);
          out.push({ kind: 'holiday', id: 'holidays@' + d + name, title: name, date: d, end: d, start: '', colour: cals.holidays.colour, cal: 'holidays' });
        }
      }
    }
    return out.sort(order);
  }

  function order(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ta = a.start || '', tb = b.start || '';
    if (!ta !== !tb) return ta ? 1 : -1;
    if (ta !== tb) return ta < tb ? -1 : 1;
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (a.kind === 'job') return jobPlace(a.job) - jobPlace(b.job) || (a.job.date || '').localeCompare(b.job.date || '') || (a.job.created || 0) - (b.job.created || 0);
    return a.title.localeCompare(b.title);
  }
  function rank(o) { return { holiday: 0, birthday: 1, date: 2, event: 3, job: 4 }[o.kind]; }
  // Jobs follow their order on the day, unplaced ones after, and gift jobs last.
  function jobPlace(j) { return j.gift ? 2e15 : j.dayOrder != null ? j.dayOrder : 1e15; }

  function span(ev) { return ev.end && ev.end > ev.start ? D.diff(ev.start, ev.end) : 0; }

  // A birthday or yearly date: 'YYYY-MM-DD' or '--MM-DD' when the year is unknown. 29 February falls on the 28th in other years.
  function yearly(when, from, to, emit) {
    const known = !when.startsWith('--');
    const m = +when.slice(-5, -3), d = +when.slice(-2);
    const born = known ? +when.slice(0, 4) : null;
    for (let y = D.year(from); y <= D.year(to); y++) {
      if (born != null && y < born) continue;
      const dd = m === 2 && d === 29 && !D.leap(y) ? 28 : d;
      const k = D.make(y, m, dd);
      if (k >= from && k <= to) emit(k, born != null ? y - born : null);
    }
  }

  // Start dates of an event's occurrences that overlap the range.
  function eventDates(ev, from, to) {
    if (!D.valid(ev.start)) return [];
    const len = span(ev);
    const r = ev.repeat;
    if (!r || !r.freq) return ev.start <= to && D.add(ev.start, len) >= from ? [ev.start] : [];
    const out = [];
    const skip = new Set(ev.skip || []);
    const n = Math.max(1, r.interval | 0);
    const until = r.until && D.valid(r.until) ? r.until : null;
    const count = r.count > 0 ? r.count : Infinity;
    const lo = D.add(from, -len);
    const emit = (d, i) => {
      if (d < ev.start || i >= count || (until && d > until)) return;
      if (d >= lo && d <= to && !skip.has(d)) out.push(d);
    };
    if (r.freq === 'daily' || r.freq === 'weekly' || r.freq === 'weekdays') {
      const step = r.freq === 'weekdays' ? 1 : n * (r.freq === 'weekly' ? 7 : 1);
      let i = Math.max(0, Math.floor(D.diff(ev.start, lo) / step));
      for (let d = D.add(ev.start, i * step); d <= to && i < count; i++, d = D.add(d, step)) {
        if (r.freq !== 'weekdays' || (D.weekday(d) % 6 !== 0)) emit(d, i);
      }
    } else if (r.freq === 'monthly') {
      const sd = D.day(ev.start);
      const months = (D.year(lo) - D.year(ev.start)) * 12 + D.month(lo) - D.month(ev.start);
      let i = Math.max(0, Math.floor((months - 1) / n));
      for (;; i++) {
        const base = D.addMonths(D.make(D.year(ev.start), D.month(ev.start), 1), i * n);
        if (base > to || i >= count) break;
        if (sd <= D.daysIn(D.year(base), D.month(base))) emit(D.make(D.year(base), D.month(base), sd), i);
      }
    } else if (r.freq === 'yearly') {
      const sm = D.month(ev.start), sd = D.day(ev.start);
      let i = Math.max(0, Math.floor((D.year(lo) - D.year(ev.start) - 1) / n));
      for (;; i++) {
        const y = D.year(ev.start) + i * n;
        if (y > D.year(to) || i >= count) break;
        if (sd <= D.daysIn(y, sm)) emit(D.make(y, sm, sd), i);
      }
    }
    return out;
  }

  // The next occurrence of an event on or after a day, or null.
  function nextOf(ev, from) {
    for (let y = 0; y < 6; y++) {
      const a = D.add(from, y * 366), b = D.add(a, 365);
      const ds = eventDates(ev, a, b).filter(d => d >= from);
      if (ds.length) return ds[0];
      if (!ev.repeat || !ev.repeat.freq) return null;
    }
    return null;
  }

  // Next birthday of a contact on or after a day: { date, age, days }.
  function nextBirthday(c, from) {
    if (!c.birthday) return null;
    let res = null;
    yearly(c.birthday, from, D.add(from, 366), (d, age) => { if (!res) res = { date: d, age, days: D.diff(from, d) }; });
    return res;
  }

  function byDay(list) {
    const map = {};
    for (const o of list) {
      for (let d = o.date; d <= o.end; d = D.add(d, 1)) (map[d] = map[d] || []).push(o);
    }
    return map;
  }

  return { between, eventDates, nextOf, nextBirthday, byDay, order, span };
})();
