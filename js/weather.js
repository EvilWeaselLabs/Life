'use strict';

// Weather for the town in Settings, from Open-Meteo: the place's position is all that is sent.
LF.Weather = (function () {
  const h = LF.h, D = LF.D;
  const KEY = 'life.weather';
  const FRESH_MS = 60 * 60000;
  const OLD_MS = 3 * 60 * 60000;
  const DAYS = 7;
  let busy = false;

  const place = () => { const p = LF.settings().weather; return p && typeof p.lat === 'number' ? p : null; };
  const spot = p => p.lat.toFixed(2) + ',' + p.lon.toFixed(2);

  function saved() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  // The saved forecast, if it is for the town in Settings.
  function forecast() {
    const p = place(), f = saved();
    return p && f && f.spot === spot(p) ? f : null;
  }

  async function refresh(force) {
    const p = place();
    if (!p || busy || !navigator.onLine) return;
    const f = forecast();
    // A forecast saved before hourly details were asked for is fetched again.
    if (!force && f && f.hourly && f.hourly.temperature_2m && Date.now() - f.at < FRESH_MS) return;
    busy = true;
    try {
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon +
        '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&timezone=auto&forecast_days=' + DAYS;
      const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      const j = res.ok ? await res.json() : null;
      if (!j || !j.daily || !j.current) return;
      localStorage.setItem(KEY, JSON.stringify({ spot: spot(p), at: Date.now(), current: j.current, hourly: j.hourly, daily: j.daily }));
      window.dispatchEvent(new Event('lf-weather'));
    } catch (e) {
      // Offline or refused: the saved forecast stays.
    } finally {
      busy = false;
    }
  }

  // Finds a town by name: { name, lat, lon } or null.
  async function find(name) {
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(name), { credentials: 'omit' });
    const j = res.ok ? await res.json() : null;
    const r = j && j.results && j.results[0];
    if (!r) return null;
    return { name: [r.name, r.admin1, r.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), lat: r.latitude, lon: r.longitude };
  }

  // Weather codes as symbol names and words; night shows the moon.
  function kind(code, night) {
    if (code === 0) return [night ? 'moon' : 'sun', 'Clear'];
    if (code <= 2) return [night ? 'partly-night' : 'partly', 'Partly cloudy'];
    if (code === 3) return ['cloud', 'Cloudy'];
    if (code === 45 || code === 48) return ['fog', 'Fog'];
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['snow', 'Snow'];
    if (code >= 95) return ['storm', 'Thunder'];
    return ['rain', 'Rain'];
  }

  // One day's forecast: { code, hi, lo, rain } for today and the next six days, summed from its hours as on the Weather tab.
  function day(d) {
    const list = hours(d);
    if (list) return sum(list);
    const f = forecast();
    const i = f ? f.daily.time.indexOf(d) : -1;
    if (i < 0) return null;
    return { code: f.daily.weather_code[i], hi: Math.round(f.daily.temperature_2m_max[i]), lo: Math.round(f.daily.temperature_2m_min[i]), rain: f.daily.precipitation_probability_max[i] };
  }

  // When rain is likely today: 'now', a time such as '15:00', or null.
  function rainFrom() {
    const f = forecast();
    if (!f || !f.hourly) return null;
    const today = D.today(), hour = new Date().getHours();
    for (let i = 0; i < f.hourly.time.length; i++) {
      const t = f.hourly.time[i];
      if (t.slice(0, 10) !== today || +t.slice(11, 13) < hour) continue;
      if (f.hourly.precipitation_probability[i] >= 50) return +t.slice(11, 13) === hour ? 'now' : t.slice(11, 16);
    }
    return null;
  }

  // A symbol coloured by its kind of weather.
  const symbol = (code, size, night) => { const k = kind(code, night)[0]; return LF.iconEl(k, size || 16, 'wx-ic wx-' + k); };

  // The line for Today or a day page, or null without a forecast for that day.
  function line(d) {
    const f = forecast(), w = day(d);
    if (!w) return null;
    const today = d === D.today();
    const parts = [];
    if (today && f.current) parts.push(Math.round(f.current.temperature_2m) + '\u00b0 now');
    parts.push(w.hi + '\u00b0 / ' + w.lo + '\u00b0');
    if (today) { const r = rainFrom(); if (r) parts.push(r === 'now' ? 'rain now' : 'rain from ' + D.time(r)); }
    else if (w.rain >= 50) parts.push('rain likely');
    const code = today && f.current ? f.current.weather_code : w.code;
    const night = today && f.current && f.current.is_day === 0;
    const old = Date.now() - f.at > OLD_MS;
    return h('div', { class: 'wx-line', title: kind(code)[1] + ' in ' + place().name },
      symbol(code, 18, night), h('span', { text: parts.join(' \u00b7 ') }),
      old ? h('span', { class: 'wx-old', text: 'from ' + D.time(D.pad(new Date(f.at).getHours()) + ':' + D.pad(new Date(f.at).getMinutes())) }) : null);
  }

  // The small symbol and high for a calendar day.
  function badge(d) {
    const w = day(d);
    if (!w) return null;
    return h('span', { class: 'wx-badge', title: kind(w.code)[1] + ', ' + w.hi + '\u00b0 / ' + w.lo + '\u00b0' }, symbol(w.code, 12), h('span', { text: w.hi + '\u00b0' }));
  }

  // A day's 24 hours: [{ hour, temp, code, rain, night }], or null without them.
  function hours(d) {
    const f = forecast();
    if (!f || !f.hourly || !f.hourly.temperature_2m) return null;
    const out = [];
    f.hourly.time.forEach((t, i) => {
      if (t.slice(0, 10) === d) out.push({ hour: +t.slice(11, 13), temp: Math.round(f.hourly.temperature_2m[i]), code: f.hourly.weather_code[i], rain: f.hourly.precipitation_probability[i] || 0, night: f.hourly.is_day[i] === 0 });
    });
    return out.length === 24 ? out : null;
  }

  // A town box: looks the town up when it changes and saves it; empty turns weather off.
  function townField(hintText) {
    const p = place();
    const hint = h('div', { class: 'field-hint', text: hintText || (p ? p.name : 'Type a town and press Return') });
    const input = LF.input(p ? p.name.split(', ')[0] : '', { placeholder: 'Town', autocapitalize: 'words', class: 'town-input' });
    let last = input.value;
    input.addEventListener('change', async () => {
      const v = input.value.trim();
      if (v === last) return;
      last = v;
      if (!v) { LF.Store.setSetting('weather', null); hint.textContent = 'Weather is off'; return; }
      hint.textContent = 'Looking up ' + v + '\u2026';
      try {
        const r = await find(v);
        if (!r) { hint.textContent = 'Could not find ' + v; return; }
        hint.textContent = r.name;
        LF.Store.setSetting('weather', r);
        refresh(true);
      } catch (e) { hint.textContent = 'Could not look that up; check the connection'; last = ''; }
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
    return { input, hint };
  }

  const wet = x => x.rain >= 50;
  const SEVERE = ['storm', 'snow', 'rain', 'fog', 'cloud'];
  const wetWord = x => ({ snow: 'snow', storm: 'storms' })[kind(x.code)[0]] || 'rain';
  const at = x => D.time(D.pad(x.hour) + ':00');

  // An hour's kind as the rain outlook sees it: rain, snow and storms only when likely, and rain whenever it is likely.
  const WET = ['rain', 'snow', 'storm'];
  const hourKind = x => { const k = kind(x.code)[0]; return WET.includes(k) ? (wet(x) ? k : 'cloud') : wet(x) ? 'rain' : k; };

  // The weather that best sums up some hours: likely storms, snow or rain in any of them, else fog or cloud in two or more, else the most common.
  function sum(list) {
    const kinds = list.map(hourKind);
    const pick = SEVERE.find(k => kinds.filter(x => x === k).length >= (k === 'fog' || k === 'cloud' ? 2 : 1));
    const x = pick ? list.find(y => hourKind(y) === pick) : list.slice().sort((a, b) => kinds.filter(k => k === hourKind(b)).length - kinds.filter(k => k === hourKind(a)).length)[0];
    const k = hourKind(x);
    return { code: k === kind(x.code)[0] ? x.code : k === 'rain' ? 61 : 3, night: list.filter(y => y.night).length > list.length / 2, hi: Math.max(...list.map(y => y.temp)), lo: Math.min(...list.map(y => y.temp)), rain: Math.max(...list.map(y => y.rain)) };
  }

  const PARTS = [['Early hours', 0], ['Morning', 6], ['Afternoon', 12], ['Evening', 18]];

  // A plain sentence on rain: what is coming for the rest of today, or where it falls on another day.
  function outlook(list, d) {
    if (d === D.today()) {
      const rest = list.slice(new Date().getHours());
      const first = rest.find(wet);
      if (!first) return 'Dry for the rest of the day';
      if (first === rest[0]) {
        const dry = rest.find(x => !wet(x));
        return dry ? wetWord(first)[0].toUpperCase() + wetWord(first).slice(1) + ' now, drier from ' + at(dry) : wetWord(first)[0].toUpperCase() + wetWord(first).slice(1) + ' for the rest of the day';
      }
      const after = rest.slice(rest.indexOf(first)).find(x => !wet(x));
      return 'Dry until ' + at(first) + ', then ' + wetWord(first) + (after ? ' until ' + at(after) : '');
    }
    const parts = PARTS.filter(([, from]) => list.slice(from, from + 6).some(wet)).map(([name]) => name.toLowerCase());
    const w = list.find(wet);
    if (!parts.length) return 'Dry all day';
    if (parts.length === 4) return wetWord(w)[0].toUpperCase() + wetWord(w).slice(1) + ' likely on and off all day';
    return wetWord(w)[0].toUpperCase() + wetWord(w).slice(1) + ' likely in the ' + parts.join(parts.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1');
  }

  // The Weather screen: now or the day in brief, the day as a colour strip, and its four parts.
  function render(main, d) {
    main.className = 'view weather';
    const today = D.today();
    const p = place();
    if (!D.valid(d) || d < today || d > D.add(today, DAYS - 1)) d = today;
    if (!p) {
      const t = townField('Your town is looked up on Open-Meteo; only its position is sent for the forecast.');
      main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'list-head' }, h('h1', { text: 'Weather' })),
        h('p', { class: 'muted', text: 'Set your town to see the weather for today and the week ahead.' }),
        h('div', { class: 'wx-town-set' }, t.input, t.hint)));
      return;
    }
    const list = hours(d);
    if (!list) refresh();
    const go = n => { const t = D.add(d, n); if (t >= today && t <= D.add(today, DAYS - 1)) location.replace('#/weather/' + t); };
    const isToday = d === today, nowHour = new Date().getHours();
    const f = forecast();
    // The town name changes into a box to type a new one.
    const town = h('button', { class: 'wx-town', title: 'Change town', onclick: () => {
      const t = townField();
      town.replaceWith(h('div', { class: 'wx-town-set' }, t.input, t.hint));
      t.input.focus();
      t.input.select();
    } }, p.name.split(', ')[0], LF.iconEl('edit', 13));
    const head = h('div', { class: 'wx-head' },
      h('div', null, h('h1', { text: isToday ? 'Today' : D.fmt(d, 'day') }), h('div', { class: 'wx-sub' }, town, isToday ? h('span', { class: 'muted small', text: D.fmt(d, 'day') }) : null)),
      h('div', { class: 'cal-nav' },
        h('button', { class: 'icon-btn', html: LF.icon('back'), 'aria-label': 'Previous day', disabled: d <= today, onclick: () => go(-1) }),
        h('button', { class: 'icon-btn', html: LF.icon('next'), 'aria-label': 'Next day', disabled: d >= D.add(today, DAYS - 1), onclick: () => go(1) })));
    if (!list) {
      main.replaceChildren(h('div', { class: 'wx-page' }, head, h('p', { class: 'muted', text: navigator.onLine ? 'Getting the forecast\u2026' : 'No forecast saved for this day yet.' })));
      return;
    }
    const all = sum(list);
    const nowCode = isToday && f.current ? f.current.weather_code : all.code;
    const nowNight = isToday && f.current ? f.current.is_day === 0 : false;
    const hero = h('div', { class: 'wx-hero card' },
      symbol(nowCode, 52, nowNight),
      h('div', { class: 'wx-hero-text' },
        h('div', { class: 'wx-big', text: isToday && f.current ? Math.round(f.current.temperature_2m) + '\u00b0' : all.hi + '\u00b0 / ' + all.lo + '\u00b0' }),
        h('div', { class: 'wx-what', text: kind(nowCode)[1] + (isToday ? ' \u00b7 ' + all.hi + '\u00b0 / ' + all.lo + '\u00b0' : '') }),
        h('div', { class: 'wx-outlook', text: outlook(list, d) })));
    // One block per hour, coloured by its weather, with a few temperatures above and times below.
    const strip = h('div', { class: 'wx-strip card' },
      h('div', { class: 'wx-strip-temps' }, list.map(x => h('span', { text: x.hour % 3 === 0 ? x.temp + '\u00b0' : '' }))),
      h('div', { class: 'wx-strip-bar' }, list.map(x => h('span', { class: 'wx-cell wx-' + kind(x.code, x.night)[0] + (x.hour && x.hour % 6 === 0 ? ' part-start' : '') + (wet(x) ? ' wet' : '') + (isToday && x.hour < nowHour ? ' past' : '') + (isToday && x.hour === nowHour ? ' now' : ''), title: at(x) + ' \u00b7 ' + kind(x.code)[1] + ' \u00b7 ' + x.temp + '\u00b0' + (x.rain >= 10 ? ' \u00b7 ' + x.rain + '% rain' : '') }))),
      h('div', { class: 'wx-strip-times' }, list.map(x => h('span', { text: x.hour % 6 === 0 ? at(x) : '' }))));
    const parts = h('div', { class: 'wx-parts' }, PARTS.map(([name, from]) => {
      const part = list.slice(from, from + 6), s2 = sum(part);
      return h('div', { class: 'wx-part card' + (isToday && from + 6 <= nowHour ? ' past' : '') + (isToday && nowHour >= from && nowHour < from + 6 ? ' now' : '') },
        h('div', { class: 'wx-part-name', text: name }),
        h('div', { class: 'wx-part-hours', text: D.time(D.pad(from) + ':00') + ' to ' + D.time(D.pad((from + 6) % 24) + ':00') }),
        symbol(s2.code, 30, s2.night),
        h('div', { class: 'wx-part-temp', text: s2.hi === s2.lo ? s2.hi + '\u00b0' : s2.hi + '\u00b0 / ' + s2.lo + '\u00b0' }),
        h('div', { class: 'wx-part-rain' + (s2.rain >= 50 ? ' wet' : ''), text: s2.rain >= 20 ? s2.rain + '% rain' : 'Dry' }));
    }));
    const page = h('div', { class: 'wx-page' }, head, hero, strip, parts);
    main.replaceChildren(page);
    LF.swipe(page, go);
  }

  // Today's weather in brief: temperature, conditions and the rain outlook, opening the Weather tab.
  function brief() {
    const f = forecast(), d = D.today(), list = hours(d);
    if (!f || !f.current || !list) return line(d);
    const code = f.current.weather_code, old = Date.now() - f.at > OLD_MS;
    return h('a', { class: 'wx-brief', href: '#/weather', title: 'Weather in ' + place().name },
      symbol(code, 30, f.current.is_day === 0),
      h('span', { class: 'wx-brief-text' },
        h('span', { class: 'wx-brief-top' }, h('b', { text: Math.round(f.current.temperature_2m) + '\u00b0' }), h('span', { text: kind(code)[1] }),
          old ? h('span', { class: 'wx-old', text: 'from ' + D.time(D.pad(new Date(f.at).getHours()) + ':' + D.pad(new Date(f.at).getMinutes())) }) : null),
        h('span', { class: 'wx-brief-outlook', text: outlook(list, d) })));
  }

  function start() {
    refresh();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
    setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 15 * 60000);
  }

  return { start, refresh, find, line, badge, brief, place, render, townField };
})();
