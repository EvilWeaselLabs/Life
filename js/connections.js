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
        if (k === 'child' || k === 'parent') { e.parent = k === 'child' ? a.id : b.id; e.parentText = phrase(r.label, k === 'child'); }
        else if (r.label && !e.labels.includes(r.label)) e.labels.push(r.label);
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

  // The links the last Guess missing links added, for Undo.
  let lastFill = null;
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
    };
    const opt = l => h('button', { type: 'button', class: 'pill-btn ghost', text: l, onclick: () => save(l) });
    const sheet = LF.sheet.open({
      title: nameA + ' and ' + nameB,
      body: h('div', { class: 'form' },
        current.length ? h('p', { class: 'muted', text: 'Now: ' + nameA + ' is ' + current.join(', ').toLowerCase() + ' ' + nameB + '.' }) : null,
        h('p', { text: nameA + ' is ...' }),
        h('div', { class: 'conn-choices' }, ['Parent of', 'Child of', 'Partner', 'Sibling', 'Friend', 'Colleague'].map(opt)),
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

  // Adds one link and returns it, or null when the two are already linked.
  function link(s) {
    const o = LF.Store.get('contacts', s.owner);
    if (!o || !LF.Store.get('contacts', s.other) || linked(s.owner, s.other)) return null;
    LF.Store.put('contacts', Object.assign({}, o, { relations: (o.relations || []).concat({ label: s.label, contactId: s.other }) }));
    return { owner: s.owner, label: s.label, other: s.other };
  }

  // Fills in every family link that follows from the others.
  function fillAll() {
    const added = implied().map(link).filter(Boolean);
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
          adder()) : null,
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

  const linked = (a, b) => [a, b].some((x, i) => {
    const c = LF.Store.get('contacts', x);
    return c && (c.relations || []).some(r => r.contactId === [a, b][1 - i]);
  });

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
    const list = suggestions(before.relations ? before : { id: before.id, relations: [] });
    if (!list.length) return;
    const boxes = list.map(() => h('input', { type: 'checkbox', checked: true }));
    LF.sheet.open({
      title: 'Also link?', cancel: 'Skip', doneLabel: 'Add',
      body: h('div', { class: 'form' },
        h('p', { class: 'muted', text: 'These follow from the connection you added. Untick any that are not right, such as a half-sibling or a step-parent.' }),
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

  return { render, incoming, suggest, phrase, editLabel };
})();
