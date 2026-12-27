'use strict';

// Made-up people and plans for trying the app; dates are placed around today.
LF.Sample = (function () {
  const D = LF.D;

  function load() {
    const t = D.today();
    const y = D.year(t);
    const md = n => D.add(t, n).slice(5);
    const id = () => LF.uid();
    const p = {
      ada: id(), ben: id(), cleo: id(), dev: id(), eli: id(), fern: id(), gus: id()
    };
    const contacts = [
      { id: p.ada, first: 'Ada', last: 'Marsh', nickname: 'Ads', birthday: (y - 34) + '-' + md(9), tags: ['family'], giftReminders: true, favourite: true,
        phones: [{ label: 'Mobile', value: '07700 900123' }], emails: [{ label: 'Personal', value: 'ada@example.com' }],
        addresses: [{ label: 'Home', value: '12 Example Road\nSampletown' }], notes: 'Loves cold-brew coffee and anything to do with hiking. Shoe size 6.',
        dates: [{ label: 'Anniversary', date: (y - 6) + '-' + md(40) }], relations: [{ label: 'Partner', contactId: p.ben }] },
      { id: p.ben, first: 'Ben', last: 'Marsh', birthday: (y - 36) + '-' + md(52), tags: ['family'], giftReminders: true,
        phones: [{ label: 'Mobile', value: '07700 900456' }], relations: [{ label: 'Partner', contactId: p.ada }], notes: 'Into vinyl and board games.' },
      { id: p.cleo, first: 'Cleo', last: 'Hart', birthday: '--' + md(3), tags: ['friends', 'climbing'], giftReminders: true, howMet: 'Climbing wall, Tuesday nights',
        emails: [{ label: 'Personal', value: 'cleo@example.com' }] },
      { id: p.dev, first: 'Dev', last: 'Patel', company: 'Example Studio', title: 'Designer', birthday: (y - 29) + '-' + md(120), tags: ['work'],
        emails: [{ label: 'Work', value: 'dev@example.com' }] },
      { id: p.eli, first: 'Eli', last: 'Stone', birthday: (y - 7) + '-' + md(25), tags: ['family', 'kids'], giftReminders: true, notes: 'Dinosaurs, then space.' },
      { id: p.fern, first: 'Fern', last: 'Okafor', birthday: (y - 61) + '-' + md(-20), tags: ['family'], giftReminders: true, favourite: true },
      { id: p.gus, first: 'Gus', last: 'Lindqvist', tags: ['friends'], links: [{ label: 'Website', value: 'example.com' }] }
    ];
    const events = [
      { title: 'Dinner with Cleo', start: D.add(t, 1), end: D.add(t, 1), startTime: '19:30', endTime: '22:00', calendar: 'personal', location: 'The Example Kitchen', people: [p.cleo] },
      { title: 'Climbing', start: D.add(t, -14), end: D.add(t, -14), startTime: '18:30', endTime: '20:30', calendar: 'personal', repeat: { freq: 'weekly', interval: 1 }, people: [p.cleo] },
      { title: 'Design review', start: D.add(t, 2), end: D.add(t, 2), startTime: '10:00', endTime: '11:00', calendar: 'personal', people: [p.dev] },
      { title: 'Stand-up', start: D.add(t, -30), end: D.add(t, -30), startTime: '09:15', endTime: '09:30', calendar: 'personal', repeat: { freq: 'weekdays', interval: 1 } },
      { title: 'Weekend away', start: D.add(t, 18), end: D.add(t, 20), startTime: '', calendar: 'personal', location: 'The coast', people: [p.ada, p.ben], reminders: [7, 1] },
      { title: 'Sunday lunch at Fern\u2019s', start: D.add(t, 5), end: D.add(t, 5), startTime: '13:00', endTime: '16:00', calendar: 'personal', people: [p.fern, p.eli] },
      { title: 'Car MOT', start: D.add(t, 12), end: D.add(t, 12), startTime: '08:30', endTime: '09:30', calendar: 'personal', reminders: [30, 7, 1], notes: 'Bring the logbook.' },
      { title: 'Pay rent', start: D.make(y, D.month(t), 1), end: D.make(y, D.month(t), 1), startTime: '', calendar: 'personal', repeat: { freq: 'monthly', interval: 1 }, reminders: [2] },
      { title: 'Gig with Ben', start: D.add(t, -365), end: D.add(t, -365), startTime: '20:00', endTime: '23:00', calendar: 'personal', people: [p.ben], location: 'The Example Hall' },
      { title: 'Holiday', start: D.add(t, 70), end: D.add(t, 80), startTime: '', calendar: 'personal', notes: 'Book the airport parking.' }
    ];
    const gifts = [
      { contactIds: [p.ada], title: 'Walking poles', status: 'idea', price: 45, link: 'example.com/poles' },
      { contactIds: [p.ada], title: 'Coffee subscription', status: 'idea', price: 30 },
      { contactIds: [p.ada], title: 'Scarf', status: 'given', occasion: 'Birthday', year: y - 1, price: 25, date: D.add(t, -356) },
      { contactIds: [p.ben], title: 'Record: something rare', status: 'idea', price: 40 },
      { contactIds: [p.ben], title: 'Board game', status: 'given', occasion: 'Christmas', year: y - 1, price: 35, date: (y - 1) + '-12-25' },
      { contactIds: [p.eli], title: 'Dinosaur kit', status: 'bought', occasion: 'Birthday', year: D.year(D.add(t, 25)), price: 20 },
      { contactIds: [p.fern], title: 'Garden voucher', status: 'given', occasion: 'Birthday', year: D.year(D.add(t, -20)), price: 30, date: D.add(t, -20) }
    ];
    for (const r of [...contacts, ...events, ...gifts]) r.sample = true;
    LF.Store.putMany('contacts', contacts);
    LF.Store.putMany('events', events);
    LF.Store.putMany('gifts', gifts);
    LF.toast('Example data added. Delete it from Settings when you are done.');
  }

  function has() {
    return ['contacts', 'events', 'gifts'].some(t => LF.Store.all(t).some(r => r.sample));
  }

  function clear() {
    for (const t of ['gifts', 'events', 'contacts']) for (const r of LF.Store.all(t)) if (r.sample) LF.Store.remove(t, r.id);
  }

  return { load, has, clear };
})();
