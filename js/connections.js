'use strict';

// Connections: who is linked to whom, drawn as small diagrams of each group of connected people.
LF.Connections = (function () {
  const h = LF.h;
  const NS = 'http://www.w3.org/2000/svg';
  const R = 20;

  function svg(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    for (const k of kids.flat()) if (k != null) el.append(k);
    return el;
  }

  // Nodes and edges from every contact's connections; a name not in Life becomes a node of its own.
  function graph() {
    const nodes = new Map(), edges = new Map();
    for (const id of extra) { const c = LF.Store.get('contacts', id); if (c) nodes.set(id, { id, c, name: LF.People.name(c) }); }
    const node = (id, c, name) => { if (!nodes.has(id)) nodes.set(id, { id, c, name: c ? LF.People.name(c) : name }); return nodes.get(id); };
    for (const c of LF.Store.all('contacts')) {
      for (const r of c.relations || []) {
        const other = r.contactId ? LF.Store.get('contacts', r.contactId) : null;
        if (r.contactId && !other) continue;
        if (!other && !r.name) continue;
        const a = node(c.id, c), b = other ? node(other.id, other) : node('n:' + c.id + ':' + r.name, null, r.name);
        const key = [a.id, b.id].sort().join('|');
        const e = edges.get(key) || { a: a.id, b: b.id, labels: [] };
        const k = kind(r.label);
        const g = gen(r.label);
        if (k === 'child' || k === 'parent') { e.parent = k === 'child' ? a.id : b.id; e.parentText = phrase(r.label, k === 'child'); }
        else {
          if (g) e.drop = g > 0 ? { lower: b.id, n: g } : { lower: a.id, n: -g };
          else if (g === 0) e.same = true;
          if (r.label && !e.labels.includes(r.label)) e.labels.push(r.label);
        }
        edges.set(key, e);
      }
    }
    return { nodes, edges: [...edges.values()] };
  }

  // Splits the graph into groups of people connected to each other.
  function groups(g) {
    const parent = new Map([...g.nodes.keys()].map(k => [k, k]));
    const find = k => { while (parent.get(k) !== k) k = parent.get(k); return k; };
    for (const e of g.edges) parent.set(find(e.a), find(e.b));
    const out = new Map();
    for (const k of g.nodes.keys()) { const r = find(k); if (!out.has(r)) out.set(r, []); out.get(r).push(g.nodes.get(k)); }
    return [...out.values()].map(list => ({ nodes: list, edges: g.edges.filter(e => list.some(n => n.id === e.a)) }))
      .sort((x, y) => (y.nodes.some(n => n.c && n.c.me) - x.nodes.some(n => n.c && n.c.me)) || y.nodes.length - x.nodes.length);
  }

  // Places the nodes with a simple spring layout; the most connected person, or Me, starts in the middle.
  function layout(grp) {
    const n = grp.nodes.length;
    const degree = id => grp.edges.filter(e => e.a === id || e.b === id).length;
    const hub = grp.nodes.find(x => x.c && x.c.me) || grp.nodes.slice().sort((a, b) => degree(b.id) - degree(a.id))[0];
    const pos = new Map();
    grp.nodes.filter(x => x !== hub).forEach((x, i, arr) => { const t = (i / arr.length) * Math.PI * 2; pos.set(x.id, { x: Math.cos(t) * 130, y: Math.sin(t) * 130 }); });
    pos.set(hub.id, { x: 0, y: 0 });
    const L = 95, K = 120000;
    for (let step = 0; step < 300 && n > 2; step++) {
      const force = new Map(grp.nodes.map(x => [x.id, { x: 0, y: 0 }]));
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = pos.get(grp.nodes[i].id), b = pos.get(grp.nodes[j].id);
        const dx = a.x - b.x, dy = a.y - b.y, d = Math.max(1, Math.hypot(dx, dy)), f = K / (d * d * d);
        const fa = force.get(grp.nodes[i].id), fb = force.get(grp.nodes[j].id);
        fa.x += dx * f; fa.y += dy * f; fb.x -= dx * f; fb.y -= dy * f;
      }
      for (const e of grp.edges) {
        const a = pos.get(e.a), b = pos.get(e.b);
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy)), f = (d - L) * 0.12 / d;
        const fa = force.get(e.a), fb = force.get(e.b);
        fa.x += dx * f; fa.y += dy * f; fb.x -= dx * f; fb.y -= dy * f;
      }
      const cool = 12 * (1 - step / 300) + 0.5;
      for (const x of grp.nodes) {
        const p = pos.get(x.id), f = force.get(x.id);
        f.x -= p.x * 0.04; f.y -= p.y * 0.04;
        const m = Math.hypot(f.x, f.y);
        if (m > cool) { f.x *= cool / m; f.y *= cool / m; }
        p.x += f.x; p.y += f.y;
      }
    }
    if (n === 2) pos.set(grp.nodes.find(x => x !== hub).id, { x: 170, y: 0 });
    return pos;
  }

  // A family tree for a group with parent links: generations in rows, partners side by side, children under their parents.
  function tree(grp) {
    const edges = grp.edges;
    if (!edges.some(e => e.parent)) return null;
    const has = (e, k) => e.labels.some(l => kind(l) === k);
    const other = (e, id) => e.a === id ? e.b : e.a;
    const touches = id => edges.filter(e => e.a === id || e.b === id);
    const strong = e => e.parent || e.drop || e.same || has(e, 'partner') || has(e, 'sibling');

    // Generations: a child sits one row below a parent; partners, siblings and others share a row.
    const lv = new Map([[grp.nodes[0].id, 0]]);
    const spread = () => {
      const q = [...lv.keys()];
      while (q.length) {
        const u = q.shift();
        for (const e of touches(u)) {
          const v = other(e, u);
          if (!strong(e) || lv.has(v)) continue;
          lv.set(v, lv.get(u) + (e.parent ? (e.parent === u ? 1 : -1) : e.drop ? (e.drop.lower === v ? e.drop.n : -e.drop.n) : 0));
          q.push(v);
        }
      }
    };
    for (;;) {
      spread();
      const e = edges.find(e => lv.has(e.a) !== lv.has(e.b));
      if (e) { const u = lv.has(e.a) ? e.a : e.b; lv.set(other(e, u), lv.get(u)); continue; }
      const n = grp.nodes.find(n => !lv.has(n.id));
      if (!n) break;
      lv.set(n.id, 0);
    }
    const top = Math.min(...lv.values());
    for (const [k, v] of lv) lv.set(k, v - top);
    const parentsOf = id => edges.filter(e => e.parent && e.parent !== id && (e.a === id || e.b === id)).map(e => e.parent);
    const sib = (x, y) => x !== y && (parentsOf(x).some(q => parentsOf(y).includes(q)) || edges.some(e => (e.a === x && e.b === y || e.a === y && e.b === x) && has(e, 'sibling')));
    const childrenOf = id => edges.filter(e => e.parent === id).map(e => other(e, id));

    // Rows of units: partners on the same row stay together.
    const unitOf = new Map(grp.nodes.map(n => [n.id, [n.id]]));
    for (const e of edges) if (!e.parent && has(e, 'partner') && lv.get(e.a) === lv.get(e.b) && unitOf.get(e.a) !== unitOf.get(e.b)) {
      const u = unitOf.get(e.a).concat(unitOf.get(e.b));
      for (const id of u) unitOf.set(id, u);
    }
    const rows = [];
    for (const u of new Set(unitOf.values())) (rows[lv.get(u[0])] = rows[lv.get(u[0])] || []).push(u);
    for (let i = 0; i < rows.length; i++) rows[i] = rows[i] || [];

    // Places each row in turn, every unit as near as it can get to the people it hangs from.
    const S = 120, G = 150;
    const x = new Map();
    const last = v => isNaN(v) ? 1e9 : v;
    const mean = ids => { const v = ids.filter(i => x.has(i)).map(i => x.get(i)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
    // Someone linked only as a friend or the like goes beside that person, at the nearer end of their unit.
    const loose = u => u.every(id => !touches(id).some(strong));
    const place = (r, near) => {
      const list = rows[r].filter(u => !loose(u)).map((u, i) => ({ u, i, b: mean(u.flatMap(near)) }));
      for (const it of list) if (isNaN(it.b)) it.b = mean(it.u.length && x.has(it.u[0]) ? it.u : it.u.flatMap(id => touches(id).map(e => other(e, id))));
      list.sort((p, q) => last(p.b) - last(q.b) || p.i - q.i);
      for (const u of rows[r].filter(loose)) {
        const mates = u.flatMap(id => touches(id).map(e => other(e, id)));
        const at = list.findIndex(it => it.u.some(id => mates.includes(id)));
        const it = { u, b: NaN };
        if (at < 0) list.push(it);
        else list.splice(list[at].u.length > 1 && mates.includes(list[at].u[0]) ? at : at + 1, 0, it);
      }
      let right = -Infinity;
      for (const it of list) {
        const u = it.u.slice().sort((p, q) => last(mean(near(p))) - last(mean(near(q))));
        const w = (u.length - 1) * S;
        const start = isNaN(it.b) ? (right === -Infinity ? 0 : right + S) : Math.max(it.b - w / 2, right + S);
        u.forEach((id, k) => x.set(id, start + k * S));
        right = start + w;
        it.u = u;
      }
      rows[r] = list.map(it => it.u);
    };
    place(0, () => []);
    for (let r = 1; r < rows.length; r++) place(r, parentsOf);
    for (let r = rows.length - 2; r >= 0; r--) place(r, childrenOf);
    for (let r = 1; r < rows.length; r++) place(r, parentsOf);
    for (let r = rows.length - 2; r >= 0; r--) place(r, childrenOf);

    const pos = new Map(grp.nodes.map(n => [n.id, { x: x.get(n.id), y: lv.get(n.id) * G }]));
    const between = (a, b) => grp.nodes.some(n => pos.get(n.id) !== a && pos.get(n.id) !== b && pos.get(n.id).y === a.y && pos.get(n.id).x > Math.min(a.x, b.x) && pos.get(n.id).x < Math.max(a.x, b.x));
    const liftFor = (a, b) => Math.min(70, Math.abs(b.x - a.x) * 0.2) + 30;
    // How far arcs over the top row rise above it.
    let rise = 0;
    for (const e of edges) { const a = pos.get(e.a), b = pos.get(e.b); if (!e.parent && a.y === 0 && b.y === 0 && between(a, b)) rise = Math.max(rise, liftFor(a, b)); }

    function draw(root) {
      const label = (text, px, py) => root.append(typeof text === 'string' ? svg('text', { x: px, y: py, class: 'conn-label' }, text) : labelEl(text, px, py));
      // Partners, unrelated siblings and other links: side by side, an arc over the row, or a dashed line across rows.
      for (const e of edges) {
        if (e.parent) continue;
        const a = pos.get(e.a), b = pos.get(e.b);
        const shared = parentsOf(e.a).some(p => parentsOf(e.b).includes(p));
        // Grandparents, uncles, aunties and cousins already linked through the tree need no line of their own.
        if (e.drop && e.drop.n === 2 && parentsOf(e.drop.lower).some(p => parentsOf(p).includes(other(e, e.drop.lower)))) continue;
        if (e.drop && e.drop.n === 1 && parentsOf(e.drop.lower).some(p => sib(p, other(e, e.drop.lower)))) continue;
        if (e.same && parentsOf(e.a).some(p => parentsOf(e.b).some(q => sib(p, q)))) continue;
        const text = e.labels.filter(l => !(shared && kind(l) === 'sibling'));
        if (!text.length) continue;
        const family = has(e, 'partner') || has(e, 'sibling');
        if (a.y !== b.y) {
          root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'conn-line dashed' }));
          label(text, (a.x + b.x) / 2, (a.y + b.y) / 2 + 4);
        } else if (!between(a, b)) {
          root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'conn-line' + (family ? ' strong' : '') }));
          label(text, (a.x + b.x) / 2, a.y - 8);
        } else {
          const lift = liftFor(a, b);
          root.append(svg('path', { d: 'M' + a.x + ' ' + (a.y - R) + ' Q' + (a.x + b.x) / 2 + ' ' + (a.y - R - lift * 2) + ' ' + b.x + ' ' + (b.y - R), class: 'conn-line conn-arc' + (family ? '' : ' dashed') }));
          label(text, (a.x + b.x) / 2, a.y - R - lift + 4);
        }
      }
      // Each set of parents drops one line to a bar, and the bar drops a line to each child.
      const fams = new Map();
      for (const n of grp.nodes) {
        const ps = parentsOf(n.id);
        if (!ps.length) continue;
        const key = ps.slice().sort().join('|');
        if (!fams.has(key)) fams.set(key, { ps, kids: [] });
        fams.get(key).kids.push(n.id);
      }
      const bars = new Map();
      for (const f of fams.values()) {
        const py = pos.get(f.ps[0]).y, ky = pos.get(f.kids[0]).y;
        if (f.ps.some(p => pos.get(p).y !== py) || ky !== py + G) {
          for (const k of f.kids) for (const p of f.ps) { const a = pos.get(p), b = pos.get(k); root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'conn-line strong' })); }
          continue;
        }
        const n = bars.get(py) || 0;
        bars.set(py, n + 1);
        const ox = mean(f.ps), bar = py + G / 2 + 6 + n * 8;
        const oy = f.ps.length === 1 ? py + R + 24 : py;
        const xs = f.kids.map(k => pos.get(k).x).concat(ox);
        let d = 'M' + ox + ' ' + oy + 'V' + bar + 'M' + Math.min(...xs) + ' ' + bar + 'H' + Math.max(...xs);
        for (const k of f.kids) d += 'M' + pos.get(k).x + ' ' + bar + 'V' + (ky - R);
        if (f.ps.length > 1 && !f.ps.every((p, i) => !i || edges.some(e => has(e, 'partner') && [e.a, e.b].includes(p) && [e.a, e.b].includes(f.ps[0])))) {
          d += 'M' + Math.min(...f.ps.map(p => pos.get(p).x)) + ' ' + py + 'H' + Math.max(...f.ps.map(p => pos.get(p).x));
        }
        root.append(svg('path', { d, class: 'conn-line conn-tree' }));
        for (const k of f.kids) for (const e of edges) if (e.parent && f.ps.includes(e.parent) && (e.a === k || e.b === k) && /step|half/i.test(e.parentText || '')) {
          label(e.parentText.replace(/ of$/, ''), pos.get(k).x, ky - R - 8);
          break;
        }
      }
    }
    return { pos, draw, rise };
  }

  function diagram(grp, focus) {
    const fam = tree(grp);
    const pos = fam ? fam.pos : layout(grp);
    const xs = [...pos.values()].map(p => p.x), ys = [...pos.values()].map(p => p.y);
    const pad = 64;
    const rise = fam ? fam.rise : 0;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad + 10 - rise, w = Math.max(...xs) - Math.min(...xs) + pad * 2, hgt = Math.max(...ys) - Math.min(...ys) + pad * 2 + rise;
    // Shrinks to fit down to 70% of full size, then scrolls sideways.
    const root = svg('svg', { viewBox: [x0, y0, w, hgt].join(' '), class: 'conn-svg', width: Math.round(w), height: Math.round(hgt), style: 'min-width:' + Math.round(w * 0.7) + 'px' });
    if (fam) fam.draw(root);
    else for (const e of grp.edges) {
      const a = pos.get(e.a), b = pos.get(e.b);
      root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'conn-line' }));
      if (e.labels.length) root.append(labelEl(e.labels, (a.x + b.x) / 2, (a.y + b.y) / 2 + 4));
      if (e.parent) {
        const p = pos.get(e.parent), q = e.parent === e.a ? b : a, d = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), t = Math.min(0.5, Math.max(0.3, (R + 34) / d));
        root.append(svg('text', { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t + 4, class: 'conn-label' }, e.parentText));
      }
    }
    for (const x of grp.nodes) {
      const p = pos.get(x.id);
      const colour = x.c ? LF.colourFor(x.c.id) : 'var(--muted)';
      const clip = 'clip-' + x.id.replace(/[^\w-]/g, '_');
      const parts = (x.name || '?').trim().split(/\s+/);
      const initials = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
      const g = svg('g', { class: 'conn-node' + (x.c ? '' : ' outside') + (focus && x.id === focus ? ' focus' : '') + (x.c && x.c.me ? ' me' : '') + (x.id === picked ? ' picked' : '') },
        svg('circle', { cx: p.x, cy: p.y, r: R, class: 'conn-back' }),
        svg('circle', { cx: p.x, cy: p.y, r: R, style: x.c ? 'fill:' + colour + '33;stroke:' + colour : null }),
        x.c && x.c.photo ? [svg('clipPath', { id: clip }, svg('circle', { cx: p.x, cy: p.y, r: R })), svg('image', { href: x.c.photo, x: p.x - R, y: p.y - R, width: R * 2, height: R * 2, 'clip-path': 'url(#' + clip + ')', preserveAspectRatio: 'xMidYMid slice' })]
          : svg('text', { x: p.x, y: p.y + 5, class: 'conn-initials', style: x.c ? 'fill:' + colour : null }, initials),
        svg('text', { x: p.x, y: p.y + R + 16, class: 'conn-name' }, x.c && x.c.me ? 'Me' : (x.c ? LF.People.shortName(x.c) : x.name)));
      if (editing && x.c) { g.addEventListener('click', () => tap(x.c.id)); g.style.cursor = 'pointer'; root.append(g); }
      else root.append(x.c ? svg('a', { href: '#/people/' + x.c.id }, g) : g);
    }
    return root;
  }

  // A label on a line; while editing, a single label can be tapped to rename it everywhere.
  function labelEl(labels, x, y) {
    const el = svg('text', { x, y, class: 'conn-label' + (editing && labels.length === 1 ? ' editable' : '') }, labels.join(' / '));
    if (editing && labels.length === 1) el.addEventListener('click', () => renameLabel(labels[0]));
    return el;
  }

  // Every label in use, most used first, with how many connections have it.
  function labelsInUse() {
    const count = new Map();
    for (const c of LF.Store.all('contacts')) for (const r of c.relations || []) if (r.label) count.set(r.label, (count.get(r.label) || 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  // Labels read the other way round, such as Godchild of and Godparent of, kept in the settings.
  const pairs = () => LF.settings().labelPairs || {};
  const reverse = label => pairs()[label] || BUILT[label] || '';
  const SAME = ['Friend', 'Colleague', 'Other'];
  // A label of your own that has no wording for the other person's page yet.
  const needsReverse = label => !!label && !kind(label) && !SAME.includes(label) && !(label in pairs()) && !(label in BUILT);

  // Saves how a label reads from the other person's side, both ways round.
  function setReverse(label, rev, old) {
    const p = Object.assign({}, pairs());
    if (old && p[old] && p[p[old]] === old) delete p[p[old]];
    if (old) delete p[old];
    if (rev) { p[label] = rev; if (rev !== label) p[rev] = label; }
    LF.Store.setSetting('labelPairs', p);
  }

  // Asks how a new label reads on the other person's page; a is label b.
  function askReverse(label, a, b) {
    const input = LF.input('', { placeholder: 'Such as Godparent of', autocapitalize: 'words', 'aria-label': 'Other way round' });
    const sheet = LF.sheet.open({
      title: 'The other way round', doneLabel: 'Save', cancel: 'Skip',
      body: h('form', { class: 'form', onsubmit: e => { e.preventDefault(); input.closest('.sheet').querySelector('.sheet-head .strong').click(); } },
        h('p', { text: a + ' is ' + label.toLowerCase() + ' ' + b + '. What is ' + b + ' to ' + a + '?' }),
        input,
        h('button', { type: 'button', class: 'pill-btn ghost', text: 'The same both ways', onclick: () => { setReverse(label, label); sheet.close(); } })),
      done: () => {
        const rev = input.value.trim();
        if (!rev) { LF.toastError('Type how it reads, or choose The same both ways'); return false; }
        setReverse(label, rev);
        LF.toast(b + ' is ' + rev.toLowerCase() + ' ' + a);
      }
    });
  }

  // Renames a label on every connection that has it, and how it reads the other way round.
  function renameLabel(from) {
    const n = labelsInUse().find(x => x[0] === from);
    const input = LF.input(from, { placeholder: 'Label', autocapitalize: 'words', 'aria-label': 'New label' });
    const back = kind(from) ? null : LF.input(reverse(from) === from ? '' : reverse(from), { placeholder: 'Such as Godparent of', autocapitalize: 'words', 'aria-label': 'Other way round' });
    LF.sheet.open({
      title: 'Rename label', doneLabel: 'Rename',
      body: h('form', { class: 'form', onsubmit: e => { e.preventDefault(); input.closest('.sheet').querySelector('.sheet-head .strong').click(); } },
        h('p', { class: 'muted', text: 'Changes ' + from + ' on ' + (n ? n[1] : 0) + (n && n[1] === 1 ? ' connection' : ' connections') + ', on everyone\u2019s pages.' }), input,
        back ? LF.field('On the other person\u2019s page', back, 'Leave empty when it reads the same both ways') : null),
      done: () => {
        const to = input.value.trim();
        if (!to) { LF.toastError('Give the label a name'); return false; }
        if (back) setReverse(to, back.value.trim() || to, from);
        if (to === from) return;
        LF.undoable('Renamed ' + from + ' to ' + to, () => {
          for (const c of LF.Store.all('contacts')) if ((c.relations || []).some(r => r.label === from)) {
            LF.Store.put('contacts', Object.assign({}, c, { relations: c.relations.map(r => r.label === from ? Object.assign({}, r, { label: to }) : r) }));
          }
        });
      }
    });
  }

  // Edit: tap two people to connect them; extra holds people added to the diagram for this.
  let editing = false, picked = null;
  const extra = new Set();

  function tap(id) {
    if (!picked) { picked = id; LF.App.redraw(); return; }
    if (picked === id) { picked = null; LF.App.redraw(); return; }
    const a = picked;
    picked = null;
    LF.App.redraw();
    connect(a, id);
  }

  // Chooses how two people are related; saved on the first, as 'first is ... second'.
  function connect(a, b) {
    const A = LF.Store.get('contacts', a), B = LF.Store.get('contacts', b);
    if (!A || !B) return;
    const nameA = LF.People.shortName(A), nameB = LF.People.shortName(B);
    const current = [].concat((A.relations || []).filter(r => r.contactId === b).map(r => phrase(r.label, true)),
      (B.relations || []).filter(r => r.contactId === a).map(r => phrase(r.label, false)));
    const custom = LF.input('', { placeholder: 'Something else, such as Godparent of' });
    const without = c => (c.relations || []).filter(r => r.contactId !== (c.id === a ? b : a));
    const save = label => {
      label = (label || '').trim();
      if (!label) { LF.toastError('Choose how they are related'); return; }
      const before = JSON.parse(JSON.stringify(A));
      if (without(B).length !== (B.relations || []).length) LF.Store.put('contacts', Object.assign({}, B, { relations: without(B) }));
      LF.Store.put('contacts', Object.assign({}, A, { relations: without(A).concat({ label, contactId: b }) }));
      sheet.close();
      LF.toast(nameA + ' is ' + phrase(label, true).toLowerCase() + ' ' + nameB);
      setTimeout(() => suggest(before), 250);
      if (needsReverse(label)) setTimeout(() => askReverse(label, nameA, nameB), 400);
    };
    const opt = l => h('button', { type: 'button', class: 'pill-btn ghost', text: l, onclick: () => save(l) });
    const sheet = LF.sheet.open({
      title: nameA + ' and ' + nameB,
      body: h('div', { class: 'form' },
        current.length ? h('p', { class: 'muted', text: 'Now: ' + nameA + ' is ' + current.join(', ').toLowerCase() + ' ' + nameB + '.' }) : null,
        h('p', { text: nameA + ' is ...' }),
        h('div', { class: 'conn-choices' }, ['Parent of', 'Child of', 'Partner', 'Sibling', 'Grandparent of', 'Grandchild of', 'Uncle of', 'Auntie of', 'Nephew of', 'Niece of', 'Cousin', 'Friend', 'Colleague'].map(opt)),
        h('div', { class: 'conn-custom' }, custom, h('button', { type: 'button', class: 'pill-btn', text: 'Save', onclick: () => save(custom.value) })),
        current.length ? h('button', { type: 'button', class: 'danger-btn', text: 'Remove the connection', onclick: () => {
          if (without(A).length !== (A.relations || []).length) LF.Store.put('contacts', Object.assign({}, A, { relations: without(A) }));
          if (without(B).length !== (B.relations || []).length) LF.Store.put('contacts', Object.assign({}, B, { relations: without(B) }));
          sheet.close();
          LF.toast('Connection removed');
        } }) : null)
    });
  }

  function toggleEdit() {
    editing = !editing;
    picked = null;
    if (!editing) extra.clear();
    LF.App.redraw();
  }

  // A search to bring someone into the diagram while editing.
  function adder() {
    const pick = LF.People.picker([], true, id => {
      extra.add(id);
      picked = picked || id;
      LF.App.redraw();
    });
    pick.classList.add('conn-adder');
    pick.querySelector('input').placeholder = 'Add someone to the diagram';
    return pick;
  }

  function render(main, focusId) {
    main.className = 'view connections';
    const all = groups(graph());
    const added = grp => grp.nodes.length === 1 && extra.has(grp.nodes[0].id);
    const shown = (focusId ? all.filter(grp => grp.nodes.some(n => n.id === focusId || extra.has(n.id))) : all).sort((x, y) => added(y) - added(x));
    const focus = focusId ? LF.Store.get('contacts', focusId) : null;
    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-top' },
        h('div', { class: 'list-head' },
          h('button', { class: 'icon-btn', html: LF.icon('back'), title: 'Back', 'aria-label': 'Back', onclick: () => LF.App.back(focus ? '#/people/' + focus.id : '#/people') }),
          h('h1', { text: focus ? LF.People.name(focus) : 'Connections' }),
          focus ? h('a', { class: 'text-btn', href: '#/connections', text: 'Everyone' }) : null,
          h('button', { class: 'text-btn' + (editing ? ' strong' : ''), text: editing ? 'Done' : 'Edit', onclick: toggleEdit })),
        editing ? h('div', { class: 'conn-edit' },
          h('p', { class: 'muted', text: picked ? 'Now tap who ' + LF.People.shortName(LF.Store.get('contacts', picked)) + ' is connected to, or tap them again to let go.' : 'Tap one person, then another, to connect them or change how they are connected.' }),
          adder(),
          h('button', { type: 'button', class: 'pill-btn ghost conn-missing', text: 'Find missing links', onclick: findMissing }),
          labelsInUse().length ? h('div', { class: 'conn-labels' }, h('span', { class: 'muted small', text: 'Labels (tap to rename everywhere)' }),
            h('div', { class: 'chips' }, labelsInUse().map(([l, k]) => h('button', { type: 'button', class: 'chip', onclick: () => renameLabel(l) }, l + ' ', h('span', { class: 'muted', text: String(k) }))))) : null) : null),
      shown.length ? h('div', { class: 'conn-groups' }, shown.map(grp => centred(h('div', { class: 'card conn-card' }, diagram(grp, focusId)))))
        : h('p', { class: 'muted pad', text: focus ? 'No connections yet. Add one in Edit, under Connections.' : 'No connections yet. On someone\u2019s page, choose Edit and add a connection with a label such as Partner or Friend.' })));
  }

  // Scrolls a diagram wider than its card so the focused person, or else the middle, is in view.
  function centred(card) {
    requestAnimationFrame(() => {
      if (card.scrollWidth <= card.clientWidth) return;
      const node = card.querySelector('.conn-node.focus circle');
      const at = node ? node.getBoundingClientRect().left + node.getBoundingClientRect().width / 2 - card.getBoundingClientRect().left + card.scrollLeft : card.scrollWidth / 2;
      card.scrollLeft = at - card.clientWidth / 2;
    });
    return card;
  }

  // The connections that point at a contact from other people's pages.
  function incoming(c) {
    const out = [];
    for (const o of LF.Store.all('contacts')) for (const r of o.relations || []) if (r.contactId === c.id) out.push({ other: o, label: r.label });
    return out;
  }

  // Parents and siblings from the saved family links; siblings include anyone sharing a parent.
  function family() {
    const P = new Map(), S = new Map(), K = new Map();
    const of = (m, a) => { if (!m.has(a)) m.set(a, new Set()); return m.get(a); };
    const ids = new Set(LF.Store.all('contacts').map(c => c.id));
    for (const c of LF.Store.all('contacts')) for (const r of c.relations || []) {
      const o = r.contactId;
      if (!o || !ids.has(o) || o === c.id) continue;
      const k = kind(r.label);
      if (k === 'child') { of(P, o).add(c.id); of(K, c.id).add(o); }
      else if (k === 'parent') { of(P, c.id).add(o); of(K, o).add(c.id); }
      else if (k === 'sibling') { of(S, c.id).add(o); of(S, o).add(c.id); }
    }
    const parents = id => [...(P.get(id) || [])];
    const kids = id => [...(K.get(id) || [])];
    const sibs = id => [...new Set([...(S.get(id) || []), ...parents(id).flatMap(kids)])].filter(x => x !== id);
    return { parents, kids, sibs };
  }

  // Wider family that follows from parents and siblings: other id to generations below id (0 for cousins), or 's' for a sibling by a shared parent.
  function wider(id, f = family()) {
    const out = new Map();
    const put = (x, g) => { if (x !== id && !out.has(x)) out.set(x, g); };
    for (const p of f.parents(id)) for (const s of f.kids(p)) put(s, 's');
    for (const p of f.parents(id)) for (const g of f.parents(p)) put(g, -2);
    for (const k of f.kids(id)) for (const g of f.kids(k)) put(g, 2);
    for (const p of f.parents(id)) for (const u of f.sibs(p)) { put(u, -1); for (const c of f.kids(u)) put(c, 0); }
    for (const s of f.sibs(id)) for (const n of f.kids(s)) put(n, 1);
    for (const x of [id, ...f.parents(id), ...f.kids(id), ...f.sibs(id)]) if (out.get(x) !== 's') out.delete(x);
    out.delete(id);
    return out;
  }

  const WORKED = { 's': 'Sibling of', 2: 'Grandparent of', '-2': 'Grandchild of', 1: 'Uncle or auntie of', '-1': 'Nephew or niece of', 0: 'Cousin' };

  // Family worked out for a person and not saved, as { other, label } with the label from their side.
  function workedOut(c) {
    const linked = new Set((c.relations || []).map(r => r.contactId).concat(incoming(c).map(x => x.other.id)));
    return [...wider(c.id)].filter(([x]) => !linked.has(x) && LF.Store.get('contacts', x)).map(([x, g]) => ({ other: LF.Store.get('contacts', x), label: WORKED[g] }));
  }

  // Removes saved wider family links that are worked out the same way from parents and siblings; returns how many.
  function tidy() {
    const f = family();
    let n = 0;
    for (const c of LF.Store.all('contacts')) {
      const w = wider(c.id, f);
      const keep = (c.relations || []).filter(r => !(r.contactId && gen(r.label) != null && w.get(r.contactId) === gen(r.label)));
      if (keep.length !== (c.relations || []).length) { n += (c.relations || []).length - keep.length; LF.Store.put('contacts', Object.assign({}, c, { relations: keep })); }
    }
    return n;
  }

  // Wider family labels and how each reads the other way round.
  const BUILT = {
    'Grandparent of': 'Grandchild of', 'Grandchild of': 'Grandparent of', 'Cousin': 'Cousin',
    'Uncle of': 'Nephew or niece of', 'Auntie of': 'Nephew or niece of',
    'Nephew or niece of': 'Uncle or auntie of', 'Uncle or auntie of': 'Nephew or niece of',
    'Nephew of': 'Uncle or auntie of', 'Niece of': 'Uncle or auntie of'
  };
  // How many generations below the first person the second is, for the wider family labels.
  const GEN = { 'grandparent of': 2, 'grandchild of': -2, 'uncle of': 1, 'auntie of': 1, 'aunt of': 1, 'uncle or auntie of': 1, 'nephew or niece of': -1, 'nephew of': -1, 'niece of': -1, 'cousin': 0, 'cousin of': 0 };
  const gen = label => GEN[(label || '').trim().toLowerCase()];

  // 'parent', 'child', 'sibling' or 'partner' for family labels, else null; step and half count, grand and in-law do not.
  function kind(label) {
    let l = (label || '').toLowerCase().trim();
    if (/in[- ]?law/.test(l)) return null;
    // 'Parent of' means the other person is my child.
    const of = /\s+of$/.test(l);
    l = l.replace(/\s+of$/, '').replace(/^(step|half)[- ]?/, '');
    let k = null;
    if (/^(child|children|son|daughter|kid)s?\b/.test(l)) k = 'child';
    else if (/^(parent|mother|father|mum|mom|mam|dad|mummy|daddy)s?\b/.test(l)) k = 'parent';
    else if (/^(sibling|brother|sister|sis|bro)s?\b/.test(l)) k = 'sibling';
    else if (/^(partner|wife|husband|spouse|girlfriend|boyfriend|fianc)/.test(l)) k = 'partner';
    return of && k ? INV[k] : k;
  }
  const INV = { parent: 'child', child: 'parent', sibling: 'sibling', partner: 'partner' };

  // How a connection reads on a page, as 'this person is ... the other':
  // mine for the page of the person it is saved on, else for the other person's page.
  function phrase(label, mine) {
    const k = kind(label);
    const l = (label || '').trim();
    if (!k && !mine && reverse(l)) return reverse(l);
    if (!k) return mine ? l || 'Related' : !l ? 'Connected to' : /\sof$/i.test(l) ? l : l + ' of';
    const pre = (l.match(/^(step|half)[- ]?/i) || [])[1];
    const word = (pre ? pre.toLowerCase() + (pre.toLowerCase() === 'half' ? '-' : '') : '') + (mine ? INV[k] : k);
    return word[0].toUpperCase() + word.slice(1) + ' of';
  }

  // The label to show in the editor: parent and child as Parent of and Child of.
  function editLabel(label) {
    const k = kind(label);
    return (k === 'child' || k === 'parent') && !/\sof$/i.test((label || '').trim()) ? phrase(label, true) : label;
  }

  // Every family link that follows from the others, until nothing more follows:
  // a parent's partner is a parent too, children of one parent are siblings, siblings of a sibling are siblings,
  // and siblings share their parents. Pairs already linked in any way are left alone.
  // override stands in for one contact, to compare with how things were before an edit.
  function implied(override) {
    const people = LF.Store.all('contacts').filter(c => !override || c.id !== override.id).concat(override && override.relations ? [override] : []);
    const ids = new Set(LF.Store.all('contacts').map(c => c.id));
    const P = new Map(), S = new Map(), Q = new Map();
    const of = (m, a) => { if (!m.has(a)) m.set(a, new Set()); return m.get(a); };
    const pk = (a, b) => a < b ? a + '|' + b : b + '|' + a;
    const pairs = new Set();
    for (const c of people) for (const r of c.relations || []) {
      const o = r.contactId;
      if (!o || !ids.has(o) || o === c.id) continue;
      pairs.add(pk(c.id, o));
      const k = kind(r.label);
      if (k === 'child') of(P, o).add(c.id);
      else if (k === 'parent') of(P, c.id).add(o);
      else if (k === 'sibling') { of(S, c.id).add(o); of(S, o).add(c.id); }
      else if (k === 'partner') { of(Q, c.id).add(o); of(Q, o).add(c.id); }
    }
    const out = [];
    const name = id => LF.People.name(LF.Store.get('contacts', id));
    const parent = (child, p) => {
      if (child === p || pairs.has(pk(child, p))) return false;
      pairs.add(pk(child, p));
      of(P, child).add(p);
      out.push({ owner: p, label: 'Parent of', other: child, text: name(p) + ' is ' + name(child) + '\u2019s parent' });
      return true;
    };
    const sibling = (a, b) => {
      if (a === b || pairs.has(pk(a, b))) return false;
      pairs.add(pk(a, b));
      of(S, a).add(b);
      of(S, b).add(a);
      out.push({ owner: a, label: 'Sibling', other: b, text: name(a) + ' and ' + name(b) + ' are siblings' });
      return true;
    };
    for (let more = true, pass = 0; more && pass < 50; pass++) {
      more = false;
      for (const [child, ps] of [...P]) for (const p of [...ps]) for (const q of [...(Q.get(p) || [])]) if (parent(child, q)) more = true;
      const kids = new Map();
      for (const [child, ps] of P) for (const p of ps) of(kids, p).add(child);
      for (const ks of kids.values()) { const a = [...ks]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (sibling(a[i], a[j])) more = true; }
      for (const [x, ss] of [...S]) for (const y of [...ss]) for (const z of [...(S.get(y) || [])]) if (z !== x && sibling(x, z)) more = true;
      for (const [x, ss] of [...S]) for (const y of [...ss]) for (const p of [...(P.get(x) || [])]) if (p !== y && parent(y, p)) more = true;
    }
    return out;
  }

  // Family links that follow from an edit: those implied now that were not before it.
  function suggestions(before) {
    const key = s => [s.owner, s.other].sort().join('|');
    const had = new Set(implied(before).map(key));
    return implied().filter(s => !had.has(key(s)));
  }

  // After a save: offers the family links that follow, all ticked, to add in one go.
  // before is the contact as it was, or { id } for a new one.
  function suggest(before) {
    offer(suggestions(before.relations ? before : { id: before.id, relations: [] }), 'These follow from the connection you added.');
  }

  // Checks everyone for family links that follow but are not saved, and offers them.
  function findMissing() {
    const list = implied();
    if (!list.length) { LF.toast('No missing links found'); return; }
    offer(list, 'These follow from the connections already saved.');
  }

  // Offers family links, all ticked, to add in one go.
  function offer(list, why) {
    if (!list.length) return;
    const boxes = list.map(() => h('input', { type: 'checkbox', checked: true }));
    LF.sheet.open({
      title: 'Also link?', cancel: 'Skip', doneLabel: 'Add',
      body: h('div', { class: 'form' },
        h('p', { class: 'muted', text: why + ' Untick any that are not right, such as a half-sibling or a step-parent.' }),
        list.map((s, i) => h('label', { class: 'switch-line' }, boxes[i], h('b', { text: s.text })))),
      done: () => {
        let n = 0;
        list.forEach((s, i) => {
          if (!boxes[i].checked) return;
          const o = LF.Store.get('contacts', s.owner);
          if (!o) return;
          LF.Store.put('contacts', Object.assign({}, o, { relations: (o.relations || []).concat({ label: s.label, contactId: s.other }) }));
          n++;
        });
        if (n) LF.toast(n === 1 ? 'Added 1 connection' : 'Added ' + n + ' connections');
      }
    });
  }

  return { render, incoming, suggest, phrase, editLabel, kind, reverse, needsReverse, askReverse, workedOut, tidy };
})();
