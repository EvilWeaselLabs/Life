'use strict';

// Tags: every tag with its people, and adding, removing, renaming and deleting in one place.
LF.Tags = (function () {
  const h = LF.h;
  let addQuery = '';

  const byName = (a, b) => LF.People.sortKey(a).localeCompare(LF.People.sortKey(b));
  const members = tag => LF.Store.all('contacts').filter(c => (c.tags || []).includes(tag)).sort(byName);

  function setTag(c, tag, on) {
    const list = (c.tags || []).filter(t => t !== tag);
    if (on) list.push(tag);
    c.tags = list;
    if (!list.length) delete c.tags;
    LF.Store.put('contacts', c);
  }

  function render(main, tag) {
    main.className = 'view people tags' + (tag ? ' has-detail' : '');
    const listPane = h('div', { class: 'people-list' });
    const detailPane = h('div', { class: 'people-detail' });
    main.replaceChildren(listPane, detailPane);
    renderList(listPane, tag);
    if (tag) renderTag(detailPane, tag);
    else detailPane.append(h('div', { class: 'detail-empty' }, LF.iconEl('tag', 40), h('p', { text: 'Choose a tag' })));
  }

  function renderList(pane, selected) {
    const all = LF.People.tags();
    pane.append(
      h('div', { class: 'list-head' },
        h('a', { class: 'icon-btn', href: '#/people', html: LF.icon('back'), title: 'People', 'aria-label': 'Back to people' }),
        h('h1', { text: 'Tags' }),
        h('button', { class: 'icon-btn', html: LF.icon('plus'), title: 'New tag', 'aria-label': 'New tag', onclick: create })),
      all.length ? h('div', { class: 'rows' }, all.map(t => {
        const people = members(t);
        return h('a', { class: 'person-row' + (t === selected ? ' on' : ''), href: '#/tags/' + encodeURIComponent(t) },
          h('span', { class: 'tag-icon', html: LF.icon('tag', 20) }),
          h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: t }), h('span', { class: 'person-sub', text: people.length + (people.length === 1 ? ' person' : ' people') })),
          h('span', { class: 'avatar-stack' }, people.slice(0, 4).map(c => LF.avatar(c, 24))));
      })) : h('p', { class: 'muted pad', text: 'No tags yet. Make one with +, then add people to it.' }));
  }

  function renderTag(pane, tag) {
    const people = members(tag);
    const nameIn = LF.input(tag, { class: 'big-input', 'aria-label': 'Tag name', autocapitalize: 'off' });
    nameIn.addEventListener('change', () => rename(tag, nameIn.value));
    nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });
    const search = h('input', { type: 'search', class: 'search-input', placeholder: 'Search people to add', value: addQuery, autocomplete: 'off', spellcheck: 'false' });
    const results = h('div', { class: 'card' });
    const fill = () => {
      const q = LF.fold(addQuery).trim();
      const others = LF.Store.all('contacts').filter(c => !(c.tags || []).includes(tag) && (!q || q.split(/\s+/).every(w => LF.People.haystack(c).includes(w)))).sort(byName);
      results.replaceChildren(...(others.length ? others.map(c => h('button', { class: 'person-row', onclick: () => setTag(c, tag, true) },
        LF.avatar(c, 32), h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: LF.People.name(c) }), (c.tags || []).length ? h('span', { class: 'person-sub', text: c.tags.join(', ') }) : null),
        h('span', { class: 'row-action add', html: LF.icon('plus', 18) })))
        : [h('p', { class: 'muted small pad-s', text: q ? 'No one else matches.' : 'Everyone already has this tag.' })]));
    };
    search.addEventListener('input', () => { addQuery = search.value; fill(); });
    fill();
    pane.append(
      h('div', { class: 'detail-top' },
        h('a', { class: 'icon-btn back-btn', href: '#/tags', html: LF.icon('back'), 'aria-label': 'Back to tags' }),
        h('span', { class: 'grow' }),
        h('button', { class: 'text-btn danger-text', text: 'Delete tag', onclick: () => remove(tag, people.length) })),
      nameIn,
      h('section', { class: 'block' },
        h('h3', { text: people.length ? people.length + (people.length === 1 ? ' person' : ' people') : 'No one yet' }),
        people.length ? h('div', { class: 'card' }, people.map(c => h('div', { class: 'person-row' },
          h('a', { class: 'person-link', href: '#/people/' + c.id }, LF.avatar(c, 32), h('span', { class: 'person-text' }, h('span', { class: 'person-name', text: LF.People.name(c) }))),
          h('button', { class: 'row-action remove', html: LF.icon('close', 18), title: 'Remove from ' + tag, 'aria-label': 'Remove ' + LF.People.name(c) + ' from ' + tag, onclick: () => setTag(c, tag, false) }))))
          : h('p', { class: 'muted pad-s', text: 'Add people below. A tag with no one in it disappears when you leave.' })),
      h('section', { class: 'block' }, h('h3', { text: 'Add people' }), search, h('div', { class: 'gap' }), results));
  }

  function create() {
    const input = LF.input('', { placeholder: 'Tag name', autofocus: true, autocapitalize: 'off' });
    LF.sheet.open({
      title: 'New tag', doneLabel: 'Create',
      body: h('form', { class: 'form', onsubmit: e => { e.preventDefault(); s.box.querySelector('.sheet-head .strong').click(); } }, input),
      done: () => {
        const t = input.value.trim().replace(/,/g, '');
        if (!t) { LF.toastError('Give the tag a name'); return false; }
        const existing = LF.People.tags().find(x => x.toLowerCase() === t.toLowerCase());
        addQuery = '';
        location.hash = '#/tags/' + encodeURIComponent(existing || t);
      }
    });
    const s = { box: input.closest('.sheet') };
  }

  function rename(from, to) {
    to = to.trim().replace(/,/g, '');
    if (!to || to === from) return;
    const changed = [];
    for (const c of members(from)) {
      c.tags = [...new Set(c.tags.map(t => t === from ? to : t))];
      changed.push(c);
    }
    if (changed.length) LF.Store.putMany('contacts', changed);
    location.hash = '#/tags/' + encodeURIComponent(to);
  }

  async function remove(tag, count) {
    if (count && !await LF.confirm('Delete the tag ' + tag + '? It is taken off ' + count + (count === 1 ? ' person' : ' people') + '; the people stay.', 'Delete', true)) return;
    LF.undoable('Deleted the tag ' + tag, () => {
      const changed = members(tag).map(c => { c = Object.assign({}, c); c.tags = c.tags.filter(t => t !== tag); if (!c.tags.length) delete c.tags; return c; });
      if (changed.length) LF.Store.putMany('contacts', changed);
    });
    location.hash = '#/tags';
  }

  return { render, create };
})();
