'use strict';

// Reads contacts from vCard (.vcf) files, as exported by iPhone, Mac and Google Contacts.
LF.VCard = (function () {

  function unescape(v) {
    return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  }

  function decodeQP(v, charset) {
    const bytes = [];
    const s = v.replace(/=\r?\n/g, '');
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { bytes.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
      else bytes.push(s.charCodeAt(i));
    }
    try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes)); } catch (e) { return s; }
  }

  // Splits on separators that are not escaped.
  function split(v, sep) {
    const out = [];
    let cur = '';
    for (let i = 0; i < v.length; i++) {
      if (v[i] === '\\' && i + 1 < v.length) { cur += v[i] + v[i + 1]; i++; }
      else if (v[i] === sep) { out.push(cur); cur = ''; }
      else cur += v[i];
    }
    out.push(cur);
    return out;
  }

  function lines(text) {
    const raw = text.replace(/\r\n/g, '\n').split('\n');
    const out = [];
    for (const l of raw) {
      if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1);
      else if (out.length && /ENCODING=QUOTED-PRINTABLE/i.test(out[out.length - 1]) && /=$/.test(out[out.length - 1])) out[out.length - 1] = out[out.length - 1].slice(0, -1) + l;
      else out.push(l);
    }
    return out;
  }

  function parseLine(l) {
    const colon = (() => {
      let q = false;
      for (let i = 0; i < l.length; i++) { if (l[i] === '"') q = !q; else if (l[i] === ':' && !q) return i; }
      return -1;
    })();
    if (colon < 0) return null;
    const head = l.slice(0, colon), value = l.slice(colon + 1);
    const parts = split(head, ';');
    let name = parts[0];
    let group = '';
    if (name.includes('.')) { group = name.slice(0, name.indexOf('.')).toLowerCase(); name = name.slice(name.indexOf('.') + 1); }
    const params = {};
    const types = [];
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      if (eq < 0) { types.push(p.toLowerCase()); continue; }
      const k = p.slice(0, eq).toUpperCase(), v = p.slice(eq + 1).replace(/"/g, '');
      params[k] = v;
      if (k === 'TYPE') types.push(...v.toLowerCase().split(','));
    }
    let val = value;
    if ((params.ENCODING || '').toUpperCase() === 'QUOTED-PRINTABLE') val = decodeQP(val, params.CHARSET);
    return { name: name.toUpperCase(), group, params, types, value: val };
  }

  function label(types, custom, fallback) {
    if (custom) return custom.replace(/^_\$!<(.*)>!\$_$/, '$1');
    if (types.includes('cell') || types.includes('mobile') || types.includes('iphone')) return 'Mobile';
    if (types.includes('home')) return 'Home';
    if (types.includes('work')) return 'Work';
    return fallback;
  }

  function date(v) {
    const s = v.trim();
    let m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(s);
    if (m) return m[1] === '1604' ? '--' + m[2] + '-' + m[3] : m[1] + '-' + m[2] + '-' + m[3];
    m = /^--(\d{2})-?(\d{2})/.exec(s);
    if (m) return '--' + m[1] + '-' + m[2];
    return '';
  }

  function parse(text) {
    const cards = [];
    let cur = null;
    for (const l of lines(text)) {
      if (/^BEGIN:VCARD/i.test(l)) { cur = []; continue; }
      if (/^END:VCARD/i.test(l)) { if (cur) cards.push(cur); cur = null; continue; }
      if (cur) { const p = parseLine(l); if (p) cur.push(p); }
    }
    return cards.map(toContact).filter(Boolean);
  }

  function toContact(props) {
    const labels = {};
    for (const p of props) if (p.name === 'X-ABLABEL' && p.group) labels[p.group] = unescape(p.value);
    const c = { phones: [], emails: [], addresses: [], links: [], dates: [], tags: [], giftReminders: false };
    let fn = '';
    for (const p of props) {
      const v = p.value;
      const custom = p.group ? labels[p.group] : '';
      switch (p.name) {
        case 'FN': fn = unescape(v).trim(); break;
        case 'N': { const n = split(v, ';').map(unescape); c.last = (n[0] || '').trim(); c.first = (n[1] || '').trim(); c.middle = (n[2] || '').trim(); break; }
        case 'NICKNAME': c.nickname = unescape(v).trim(); break;
        case 'ORG': c.company = split(v, ';').map(unescape).filter(Boolean).join(', '); break;
        case 'TITLE': c.title = unescape(v).trim(); break;
        case 'TEL': c.phones.push({ label: label(p.types, custom, 'Phone'), value: unescape(v).replace(/^tel:/i, '').trim() }); break;
        case 'EMAIL': c.emails.push({ label: label(p.types, custom, 'Email'), value: unescape(v).trim() }); break;
        case 'ADR': {
          const a = split(v, ';').map(unescape).map(s => s.trim());
          const text = [a[2], a[1], a[3], a[4], a[5], a[6]].filter(Boolean).join('\n');
          if (text) c.addresses.push({ label: label(p.types, custom, 'Address'), value: text });
          break;
        }
        case 'URL': c.links.push({ label: custom ? label([], custom) : 'Website', value: unescape(v).trim() }); break;
        case 'X-SOCIALPROFILE': c.links.push({ label: p.params.TYPE ? p.params.TYPE[0].toUpperCase() + p.params.TYPE.slice(1).toLowerCase() : 'Social', value: unescape(p.params['X-USER'] || v).trim() }); break;
        case 'BDAY': c.birthday = date(v); break;
        case 'ANNIVERSARY': c.dates.push({ label: 'Anniversary', date: date(v) }); break;
        case 'X-ABDATE': c.dates.push({ label: label([], custom || 'Date'), date: date(v) }); break;
        case 'X-ABRELATEDNAMES': if (!c.relations) c.relations = []; c.relations.push({ label: label([], custom || 'Related'), name: unescape(v).trim() }); break;
        case 'NOTE': c.notes = unescape(v).trim(); break;
        case 'CATEGORIES': c.tags.push(...split(v, ',').map(unescape).map(s => s.trim()).filter(Boolean)); break;
        case 'PHOTO': {
          const b = v.replace(/\s/g, '');
          if (/^data:image\//.test(b)) c.photoSrc = b;
          else if (/^(b|base64)$/i.test(p.params.ENCODING || '') || p.types.includes('b') || (p.params.ENCODING || '').toUpperCase() === 'BASE64') c.photoSrc = 'data:image/' + ((p.params.TYPE || 'jpeg').toLowerCase().replace('jpg', 'jpeg')) + ';base64,' + b;
          break;
        }
      }
    }
    if (!c.first && !c.last && fn) {
      const parts = fn.split(/\s+/);
      c.first = parts.shift();
      c.last = parts.join(' ');
    }
    c.dates = c.dates.filter(d => d.date);
    if (!c.birthday) delete c.birthday;
    for (const k of Object.keys(c)) if (c[k] === '' || c[k] == null || (Array.isArray(c[k]) && !c[k].length)) delete c[k];
    return c.first || c.last || c.company || c.nickname ? c : null;
  }

  // Adds new people and fills empty details of people already here with the same name.
  async function importText(text) {
    const found = parse(text);
    const existing = LF.Store.all('contacts');
    const key = c => LF.fold(LF.People.name(c)).replace(/\s+/g, ' ').trim();
    const byName = new Map(existing.map(c => [key(c), c]));
    const add = [], update = [];
    for (const c of found) {
      if (c.photoSrc) {
        try { c.photo = await LF.shrinkPhoto(await (await fetch(c.photoSrc)).blob(), 200); } catch (e) { /* skip pictures that cannot be read */ }
        delete c.photoSrc;
      }
      const have = byName.get(key(c));
      if (!have) { add.push(c); byName.set(key(c), c); continue; }
      let changed = false;
      for (const k of Object.keys(c)) {
        if (k === 'giftReminders') continue;
        const empty = have[k] == null || have[k] === '' || (Array.isArray(have[k]) && !have[k].length);
        if (empty) { have[k] = c[k]; changed = true; }
      }
      if (changed) update.push(have);
    }
    if (add.length) LF.Store.putMany('contacts', add);
    if (update.length) LF.Store.putMany('contacts', update);
    return { found: found.length, added: add.length, updated: update.length };
  }

  const esc = v => String(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const type = l => { const t = (l || '').toLowerCase(); return ['home', 'work', 'cell', 'mobile'].includes(t) ? ';TYPE=' + (t === 'mobile' ? 'CELL' : t.toUpperCase()) : ''; };

  // One contact's shareable details as a vCard 3.0; notes, tags and connections stay private.
  function fromContact(c) {
    const out = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + esc(c.last || '') + ';' + esc(c.first || '') + ';' + esc(c.middle || '') + ';;', 'FN:' + esc(LF.People.fullName(c))];
    if (c.nickname) out.push('NICKNAME:' + esc(c.nickname));
    if (c.company) out.push('ORG:' + esc(c.company));
    if (c.title) out.push('TITLE:' + esc(c.title));
    for (const p of c.phones || []) out.push('TEL' + type(p.label) + ':' + esc(p.value));
    for (const p of c.emails || []) out.push('EMAIL' + type(p.label) + ':' + esc(p.value));
    for (const p of c.addresses || []) out.push('ADR' + type(p.label) + ':;;' + esc(p.value.replace(/\n/g, ', ')) + ';;;;');
    for (const p of c.links || []) out.push('URL:' + esc(p.value));
    if (c.birthday) out.push('BDAY:' + (c.birthday.startsWith('--') ? '--' + c.birthday.slice(2).replace('-', '') : c.birthday));
    const photo = /^data:image\/(\w+);base64,(.+)$/.exec(c.photo || '');
    if (photo) out.push('PHOTO;ENCODING=b;TYPE=' + photo[1].toUpperCase() + ':' + photo[2]);
    out.push('END:VCARD');
    return out.join('\r\n') + '\r\n';
  }

  // Shares a contact card through the share sheet, or saves the file where sharing files is not offered.
  async function share(c) {
    const fileName = (LF.People.name(c).replace(/[^\w\- ]+/g, '').trim() || 'contact') + '.vcf';
    const file = new File([fromContact(c)], fileName, { type: 'text/vcard' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: LF.People.name(c) }); } catch (e) { if (e.name !== 'AbortError') LF.toastError('Could not share: ' + e.message); }
      return;
    }
    const a = LF.h('a', { href: URL.createObjectURL(file), download: fileName });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return { parse, importText, fromContact, share };
})();
