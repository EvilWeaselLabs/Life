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

  // One day's forecast: { code, hi, lo, rain } for today and the next six days.
  function day(d) {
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

  const symbol = (code, size, night) => LF.iconEl(kind(code, night)[0], size || 16, 'wx-ic');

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

  // The Weather screen: one day's 24 hours, all on screen at once.
  function render(main, d) {
    main.className = 'view weather';
    const today = D.today();
    const p = place();
    if (!D.valid(d) || d < today || d > D.add(today, DAYS - 1)) d = today;
    if (!p) {
      main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'list-head' }, h('h1', { text: 'Weather' })),
        h('p', { class: 'muted', text: 'Set your town in Settings to see the weather hour by hour.' }),
        h('button', { class: 'pill-btn', text: 'Set a town', onclick: () => LF.App.settings('cal') })));
      return;
    }
    const list = hours(d);
    if (!list) refresh();
    const go = n => { const t = D.add(d, n); if (t >= today && t <= D.add(today, DAYS - 1)) location.replace('#/weather/' + t); };
    const nowHour = new Date().getHours();
    const temps = list ? list.map(x => x.temp) : [0];
    const lo = Math.min(...temps), span = Math.max(1, Math.max(...temps) - lo);
    const grid = h('div', { class: 'wx-hours' }, list ? list.map(x => {
      const past = d === today && x.hour < nowHour, now = d === today && x.hour === nowHour;
      return h('div', { class: 'wx-hour' + (past ? ' past' : '') + (now ? ' now' : '') },
        h('span', { class: 'wx-time', text: D.time(D.pad(x.hour) + ':00') }),
        symbol(x.code, 16, x.night),
        h('span', { class: 'wx-temp', text: x.temp + '\u00b0' }),
        h('span', { class: 'wx-track' }, h('i', { style: 'left:' + ((x.temp - lo) / span * 100).toFixed(1) + '%' })),
        h('span', { class: 'wx-rain' + (x.rain >= 50 ? ' wet' : ''), text: x.rain >= 10 ? x.rain + '%' : '' }));
    }) : h('p', { class: 'muted pad-s', text: navigator.onLine ? 'Getting the forecast\u2026' : 'No forecast saved for this day yet.' }));
    const page = h('div', { class: 'wx-page' },
      h('div', { class: 'wx-head' },
        h('div', null, h('h1', { text: d === today ? 'Today' : D.fmt(d, 'day') }), h('div', { class: 'muted small', text: p.name.split(', ')[0] + (d === today ? ' \u00b7 ' + D.fmt(d, 'day') : '') }), line(d)),
        h('div', { class: 'cal-nav' },
          h('button', { class: 'icon-btn', html: LF.icon('back'), 'aria-label': 'Previous day', disabled: d <= today, onclick: () => go(-1) }),
          h('button', { class: 'icon-btn', html: LF.icon('next'), 'aria-label': 'Next day', disabled: d >= D.add(today, DAYS - 1), onclick: () => go(1) }))),
      grid);
    main.replaceChildren(page);
    LF.swipe(grid, go);
  }

  function start() {
    refresh();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
    setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 15 * 60000);
  }

  return { start, refresh, find, line, badge, place, render };
})();
