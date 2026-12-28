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
    const node = (id, c, name) => { if (!nodes.has(id)) nodes.set(id, { id, c, name: c ? LF.People.name(c) : name }); return nodes.get(id); };
    for (const c of LF.Store.all('contacts')) {
      for (const r of c.relations || []) {
        const other = r.contactId ? LF.Store.get('contacts', r.contactId) : null;
        if (r.contactId && !other) continue;
        if (!other && !r.name) continue;
        const a = node(c.id, c), b = other ? node(other.id, other) : node('n:' + c.id + ':' + r.name, null, r.name);
        const key = [a.id, b.id].sort().join('|');
        const e = edges.get(key) || { a: a.id, b: b.id, labels: [] };
        if (r.label && !e.labels.includes(r.label)) e.labels.push(r.label);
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

  function diagram(grp, focus) {
    const pos = layout(grp);
    const xs = [...pos.values()].map(p => p.x), ys = [...pos.values()].map(p => p.y);
    const pad = 64;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad + 10, w = Math.max(...xs) - Math.min(...xs) + pad * 2, hgt = Math.max(...ys) - Math.min(...ys) + pad * 2;
    const root = svg('svg', { viewBox: [x0, y0, w, hgt].join(' '), class: 'conn-svg', width: Math.round(w), height: Math.round(hgt) });
    for (const e of grp.edges) {
      const a = pos.get(e.a), b = pos.get(e.b);
      root.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'conn-line' }));
      if (e.labels.length) root.append(svg('text', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 4, class: 'conn-label' }, e.labels.join(' / ')));
    }
    for (const x of grp.nodes) {
      const p = pos.get(x.id);
      const colour = x.c ? LF.colourFor(x.c.id) : 'var(--muted)';
      const clip = 'clip-' + x.id.replace(/[^\w-]/g, '_');
      const parts = (x.name || '?').trim().split(/\s+/);
      const initials = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
      const g = svg('g', { class: 'conn-node' + (x.c ? '' : ' outside') + (focus && x.id === focus ? ' focus' : '') + (x.c && x.c.me ? ' me' : '') },
        svg('circle', { cx: p.x, cy: p.y, r: R, class: 'conn-back' }),
        svg('circle', { cx: p.x, cy: p.y, r: R, style: x.c ? 'fill:' + colour + '33;stroke:' + colour : null }),
        x.c && x.c.photo ? [svg('clipPath', { id: clip }, svg('circle', { cx: p.x, cy: p.y, r: R })), svg('image', { href: x.c.photo, x: p.x - R, y: p.y - R, width: R * 2, height: R * 2, 'clip-path': 'url(#' + clip + ')', preserveAspectRatio: 'xMidYMid slice' })]
          : svg('text', { x: p.x, y: p.y + 5, class: 'conn-initials', style: x.c ? 'fill:' + colour : null }, initials),
        svg('text', { x: p.x, y: p.y + R + 16, class: 'conn-name' }, x.c && x.c.me ? 'Me' : (x.c ? LF.People.shortName(x.c) : x.name)));
      root.append(x.c ? svg('a', { href: '#/people/' + x.c.id }, g) : g);
    }
    return root;
  }

  // The links the last Guess missing links added, for Undo.
  let lastFill = null;

  // Adds one link and returns it, or null when the two are already linked.
  function link(s) {
    const o = LF.Store.get('contacts', s.owner);
    if (!o || !LF.Store.get('contacts', s.other) || linked(s.owner, s.other)) return null;
    LF.Store.put('contacts', Object.assign({}, o, { relations: (o.relations || []).concat({ label: s.label, contactId: s.other }) }));
    return { owner: s.owner, label: s.label, other: s.other };
  }

  // Fills in every family link that follows from the others, repeating until nothing more follows.
  function fillAll() {
    const added = [];
    for (let pass = 0; pass < 10; pass++) {
      let n = 0;
      for (const c of LF.Store.all('contacts')) {
        const fresh = LF.Store.get('contacts', c.id);
        for (const s of suggestions(fresh, (fresh.relations || []).filter(r => r.contactId))) {
          const done = link(s);
          if (done) { added.push(done); n++; }
        }
      }
      if (!n) break;
    }
    if (added.length) lastFill = added;
    LF.toast(added.length ? (added.length === 1 ? 'Added 1 family link' : 'Added ' + added.length + ' family links') : 'No missing family links found');
  }

  function undoFill() {
    const list = lastFill || [];
    lastFill = null;
    for (const a of list) {
      const o = LF.Store.get('contacts', a.owner);
      if (!o) continue;
      const i = (o.relations || []).findIndex(r => r.contactId === a.other && r.label === a.label);
      if (i < 0) continue;
      const relations = o.relations.slice();
      relations.splice(i, 1);
      LF.Store.put('contacts', Object.assign({}, o, { relations }));
    }
    LF.toast('Undone');
  }

  function render(main, focusId) {
    main.className = 'view connections';
    const all = groups(graph());
    const shown = focusId ? all.filter(grp => grp.nodes.some(n => n.id === focusId)) : all;
    const focus = focusId ? LF.Store.get('contacts', focusId) : null;
    main.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-top' },
        h('div', { class: 'list-head' },
          h('button', { class: 'icon-btn', html: LF.icon('back'), title: 'Back', 'aria-label': 'Back', onclick: () => LF.App.back(focus ? '#/people/' + focus.id : '#/people') }),
          h('h1', { text: focus ? LF.People.name(focus) : 'Connections' }),
          focus ? h('a', { class: 'text-btn', href: '#/connections', text: 'Everyone' }) : null),
        h('div', { class: 'conn-tools' },
          h('button', { class: 'pill-btn ghost', onclick: fillAll }, LF.iconEl('network', 16), 'Guess missing links'),
          lastFill ? h('span', { class: 'grow muted', text: lastFill.length === 1 ? 'Added 1 family link' : 'Added ' + lastFill.length + ' family links' }) : null,
          lastFill ? h('button', { class: 'text-btn', text: 'Undo', onclick: undoFill }) : null)),
      shown.length ? h('div', { class: 'conn-groups' }, shown.map(grp => h('div', { class: 'card conn-card' }, diagram(grp, focusId))))
        : h('p', { class: 'muted pad', text: focus ? 'No connections yet. Add one in Edit, under Connections.' : 'No connections yet. On someone\u2019s page, choose Edit and add a connection with a label such as Partner or Friend.' })));
  }

  // The connections that point at a contact from other people's pages.
  function incoming(c) {
    const out = [];
    for (const o of LF.Store.all('contacts')) for (const r of o.relations || []) if (r.contactId === c.id) out.push({ other: o, label: r.label });
    return out;
  }

  // 'parent', 'child' or 'sibling' for family labels, else null.
  function kind(label) {
    const l = (label || '').toLowerCase();
    if (/child|son|daughter/.test(l)) return 'child';
    if (/parent|mother|father|mum|mom|dad/.test(l)) return 'parent';
    if (/sibling|brother|sister/.test(l)) return 'sibling';
    return null;
  }
  const FLIP = { parent: 'child', child: 'parent', sibling: 'sibling' };

  // Ids of c's parents, children or siblings, from both people's connections.
  function family(c, want) {
    const out = new Set();
    for (const r of c.relations || []) if (r.contactId && kind(r.label) === want) out.add(r.contactId);
    for (const x of incoming(c)) { const k = kind(x.label); if (k && FLIP[k] === want) out.add(x.other.id); }
    out.delete(c.id);
    return [...out].filter(id => LF.Store.get('contacts', id));
  }

  const linked = (a, b) => [a, b].some((x, i) => {
    const c = LF.Store.get('contacts', x);
    return c && (c.relations || []).some(r => r.contactId === [a, b][1 - i]);
  });

  // Family links that follow from the connections just added to c: shared parents, and siblings of siblings.
  function suggestions(c, added) {
    const out = [], seen = new Set();
    const name = id => LF.People.name(LF.Store.get('contacts', id));
    // owner gets { label, contactId: other }.
    const add = (owner, label, other, text) => {
      const key = [owner, other].sort().join('|');
      if (owner === other || seen.has(key) || linked(owner, other)) return;
      seen.add(key);
      out.push({ owner, label, other, text });
    };
    for (const r of added) {
      const x = r.contactId, k = kind(r.label);
      if (!x || !LF.Store.get('contacts', x)) continue;
      const X = LF.Store.get('contacts', x);
      if (k === 'child') {
        for (const y of family(X, 'sibling')) add(c.id, 'Child', y, name(c.id) + ' is ' + name(y) + '\u2019s parent');
      } else if (k === 'parent') {
        for (const y of family(c, 'sibling')) add(y, 'Parent', x, name(x) + ' is ' + name(y) + '\u2019s parent');
      } else if (k === 'sibling') {
        for (const p of family(c, 'parent')) add(x, 'Parent', p, name(p) + ' is ' + name(x) + '\u2019s parent');
        for (const p of family(X, 'parent')) add(c.id, 'Parent', p, name(p) + ' is ' + name(c.id) + '\u2019s parent');
        for (const z of family(X, 'sibling')) add(c.id, 'Sibling', z, name(c.id) + ' and ' + name(z) + ' are siblings');
        for (const z of family(c, 'sibling')) add(x, 'Sibling', z, name(x) + ' and ' + name(z) + ' are siblings');
      }
    }
    return out;
  }

  // After a save: offers the family links that follow, all ticked, to add in one go.
  function suggest(c, added) {
    const list = suggestions(c, added);
    if (!list.length) return;
    const boxes = list.map(() => h('input', { type: 'checkbox', checked: true }));
    LF.sheet.open({
      title: 'Also link?', cancel: 'Skip', doneLabel: 'Add',
      body: h('div', { class: 'form' },
        h('p', { class: 'muted', text: 'These follow from the connection you added. Untick any that are not right, such as a half-sibling with a different parent.' }),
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

  return { render, incoming, suggest };
})();
