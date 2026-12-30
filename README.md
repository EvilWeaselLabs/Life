# Life

People, dates and gifts in one place, so you can see the year ahead and the years behind. Plain HTML, CSS and JavaScript with no libraries and no build step.

All of the data is one JSON document. Each device keeps its own copy in the browser and the app draws whatever that copy holds. A Life server (on a Raspberry Pi or any computer) can keep a shared copy so a phone and a laptop both read and change the same data.

## What it does

- Today: the date and how much of the year is left, today's plan (left out on a day with nothing on), a Get ahead list (events from their earliest reminder, and birthdays or Christmas coming up for people you give gifts to with nothing bought yet), birthdays and dates in the next 60 days, the next two weeks, and On this day (events and gifts from the same date in earlier years).
- Calendar: Month (each day's events as coloured labels, with a cake before a birthday and a heart before another yearly date, with month pills on a phone), Week (three days on a phone), Agenda (a running list, with Show earlier and Show more), Year (twelve small months for planning ahead; any year can be shown) and Birthdays (only birthdays and other yearly dates, for twelve months at a time, opening on the year from today). Double-click a day in Month, or click an empty time in Week, to add an event there. Tap a day for its full page and an event for its details, each with Back at the top left (a day's date and buttons stay in place with it while its events scroll). Swipe left or right, on a phone or with two fingers on a trackpad, to move a month, week or year (or a day on a day's page).
- Events: title, all day or times, several days, repeat (every day, every weekday, every week, every 2 weeks, every month, every year, with an optional end date), calendar, location, people, any number of reminders (on the day up to 2 months before; the event shows on Today from the earliest, and is highlighted on each reminder day), and notes. A repeating event can lose a single day or all of them. Turn on Gift needed for a wedding, a new baby and the like: the event then shows on Today and Gifts until a gift is bought, like a birthday, and its detail sheet lists its gifts with Add gift.
- Calendars: Personal, plus any you add, each with its own colour. Birthdays and dates, and Holidays and occasions, are worked out by the app. Holidays and occasions has the UK bank holidays for England and Wales, plus Valentine's Day, Shrove Tuesday (Pancake Day, Carnival), Mothering Sunday, Easter Sunday, Father's Day, Halloween, Bonfire Night, Remembrance Sunday, Christmas Eve and Day, and New Year's Eve, plus the days the clocks go forward and back (the last Sundays of March and October). Any calendar can be hidden from the sidebar, or, on a phone or narrow window, with the filter button beside + at the top of the calendar (it turns orange while any calendar is hidden).
- People: first, middle and last name (the middle name shows on the person's own page and is searched, but lists keep to first and last), nickname, photo, birthday (the year is optional; type an age instead and the year is worked out, or type the year and the age fills in), phones, emails, addresses, links, company and job title, tags, other yearly dates such as an anniversary, connections (search to pick someone in Life, or type the name of someone who is not, with a label such as Partner or Friend), how you met and notes. Number, email and address each start with an empty field, and Add number, Add email and Add address open a new one ready to type in. Turn on This is me in your own contact to show it as Me at the top of People. Your own page also has Gifts received: what you were given, who from (pick any number of people), the occasion and year, and a note such as a thank you sent. Tap a contact's photo to see it full screen and save it (to Photos through the share sheet on iPhone, or as a download). Call, WhatsApp, Message, Email, Plan, Gift idea and Share buttons (a number starting with 0 is taken as a UK number for WhatsApp; Share sends a contact card without notes, tags or connections), the next birthday and age (tap it, or the Birthday line, to open that day in the calendar), gifts, events with them coming up and the last few in the past. Search (with a button to clear it), an A to Z strip to tap, click, slide or scroll through (the letter grows while sliding, stays lit for the part of the list on show, and gives a small haptic tap on phones that allow it), filter by tag, favourites, gift list or No birthday (everyone with no birthday saved, to fill in), and sort by name, next birthday or recently added. The top of People, from the title to the tags, stays in place while the names scroll; names that start with a number or symbol come last, under #. A nickname shows after the name in quotes, in grey, in People, search, tags and the people pickers; birthdays and other yearly dates put it first, such as Ads (Ada Marsh), in the calendar, the Birthdays view and on Gifts. The list keeps its place when you open someone and come back, and after deleting someone it stays where they were. In the editor, tags are chips: type to see matching tags, pick one, or press Return or a comma to make a new one. Each label (Mobile, Work, Partner and so on) is chosen from a list of the usual ones and any used on other contacts, or typed after choosing New label.
- Connections: a person's page lists their connections both ways, read as that person is ... the other: if Ada adds Eli with Parent of, Ada's page shows Parent of Eli and Eli's page shows Child of Ada. They are grouped by label: partners first, then parents, siblings, children, and the rest. The editor shows them both ways too, so Eli's editor lists Child of Ada; changing or removing it there changes it for both of them. Older labels such as Child, Mum or Stepdad read the same way, and the editor shows parent and child links as Parent of and Child of. On the Connections screen, Edit lets you tap one person and then another to connect them, change how they are connected, or remove the connection; search there to bring in someone not yet connected to anyone. Edit also lists every label in use with how many connections have it; tap one there, or on a line in the diagram, to rename it on every connection at once, and to set how it reads on the other person's page. Grandparent of, Grandchild of, Uncle of, Auntie of, Nephew of, Niece of and Cousin are built in: each reads the right way round on the other person's page, and the diagram puts people on the right generation row. These are for when someone in between is not in Life: otherwise grandparents, grandchildren, uncles and aunties, nephews and nieces, cousins, and siblings by a shared parent are worked out from Parent of and Sibling, and shown in grey on a person's page without being saved. Saved links that say the same as what is worked out are removed when the app starts, with Undo. After a save, Also link? offers the parent and sibling links that follow; Find missing links, in the Connections screen's Edit, checks everyone for them. When you make a new label of your own, such as Godchild of, Life asks how it reads the other way round (Godparent of), or whether it is the same both ways, so both people's pages read correctly. Connections, under the tags on People, or See the diagram on a person's page, draws each group of connected people as a small diagram, with Me in the middle of yours. A group with parents and children is drawn as a family tree: each generation in a row, partners side by side, and children hanging from a line under their parents, so only labels such as Partner, Friend or Step-parent are written out. A friend or the like sits beside the person they are linked to. A diagram wider than the screen scrolls sideways, starting at the person it is for; tap anyone to open them, and Connections at the top of their page goes back to the diagram. After adding a family connection (Child, Parent, Sibling or Partner, or a word such as Son, Mum, Stepdad, Brother or Wife; grandparents and in-laws are left out), Life offers the links that follow, all ticked. It works them out across the whole family until nothing more follows: a parent's partner is a parent too, children of the same parent are siblings, a sibling's siblings are siblings, and siblings share their parents. Pairs already linked in any way are left alone. Untick any that are wrong, such as a half-sibling or a step-parent, or choose Skip.
- Tags: tap any tag (on People or on a person's page) to open it: remove people, add people from a searchable list, rename it everywhere or delete it. A new tag is made in a person's editor, or with + on the tags list (the back arrow on a tag), which lists every tag with how many people have it.
- Jobs: things to do by a date, optionally with people, with a To do list under the notes (type an item and press Return to add it, tap its text to change it (emptying it deletes it), tick it, drag it into order or delete it; the job shows how many are done, and a repeating job starts each time with them unticked). An open job shows on its day in the calendar (in the Jobs calendar, which can be hidden like any other) and, once that day has passed, stays on today until it is finished. Jobs coming up after today are folded away under Coming up until you tap Show. Jobs on the same day (Overdue, Today, each day under Coming up, and the Jobs list on Today) can be dragged into order, which a day's page in the calendar follows too; a gift job stays at the end. Tick the circle for Done, or open it for Job done, Not done or Delete, in a row at the top; Job done or Not done takes it off the calendar and into the history, where it can be reopened or deleted. A job with a date can repeat (every day, weekday, week, 2 weeks, month or year), marked with a repeat symbol: ticking it off puts that time in the history and moves the job on to its next date after today, keeping its place in its list; a monthly or yearly job keeps to its day of the month (the 31st falls on the last day of a shorter month). The Jobs tab, after Calendar, counts the jobs due today or overdue; Today lists them too, and a person's page has their open jobs and a Job button. Tap a person's initials on a job to open them. A job can have no date (No date in the editor, or the + by Lists): it goes under Lists, stays off the calendar and Today, and is never counted as due. Give a job a List name to group it in a folder under Lists, with or without a date (New list starts one; open a folder to add to it, or Edit list to rename it, where an empty name takes its jobs out of the list). A list can have people: they are filled in on each new job added to it and added to a job moved into it, and their faces show on the folder. A job with a date and a list shows both in the schedule, marked with its list, and in its list. Drag to reorder the lists (by their names) and the jobs in a list or the undated ones in none: press and hold then drag on a phone, or click and drag with a mouse. The list order syncs with the settings; each job keeps its own place. On a touch screen, pull two jobs in a list (or the undated ones in none) apart with two fingers to open a gap; let go once it says Let go to add a job, and a new job opens in that list at that place. Gift jobs: from a week before (Gift jobs in Settings: off, or on the day up to a month before) each birthday, Christmas, anniversary or Gift needed event that would get a gift reminder has a "Find a gift for" job on Jobs, Today and the calendar, counted on the Jobs tab. Tap it to add a gift for that person and occasion; it goes once a gift for that occasion is bought, or when ticked off (into the history, where Reopen brings it back), and its day passing ends it. Today's Get ahead list leaves out an occasion while it has a gift job.
- People in editors: in the job, event and gift editors, tap a chosen person's name to open them (the editor keeps any changes as a draft); the cross beside the name removes them.
- Drafts: tapping outside an editor for a person, event, gift or job (or pressing Esc) keeps what was typed as a draft on that device. Opening the same editor again brings it back, with Discard to start afresh; Cancel and Save clear it. Drafts are listed where they belong, each with a button to discard it: jobs at the top of Jobs, people at the top of the People list, gifts under the Gifts search, and events at the top of Today and above the calendar.
- Gifts: ideas, bought and given, each for one or more people (or an event), with the occasion, year, price, link and notes. A shared gift shows on each person's page, with who else it is for. Gift reminders are set in Settings, as many as you like (1 month, 1 week and 1 day before by default). Tap the circle to move an idea to bought and then given; it picks the person's next occasion. The Gifts page keeps its title and search in place while scrolling, and shows what is coming up and whether each person is sorted, every open idea by person, and what was given in any year with the count and total spent. A person's page has a quick idea box (saved on Return or when you tap away) and their gifts given, newest first. Open ideas and bought gifts can be dragged into order (hold on touch, or click and drag), on a person's page or the Gifts page; a shared gift keeps one place. On a phone, pull two gifts apart with two fingers to add a new one between them.
- Undo: every delete (a person, event or one date of a repeating event, gift, job, history entry, tag or calendar, and Erase everything) shows Deleted with an Undo button for 5 seconds, which puts back everything the delete changed, such as a person's gifts and their place on jobs and shared gifts.
- Weather: type a town on the Weather tab (tap the town name to change it) or under Weather in Settings (Calendar). Today then shows, under the year bar, the temperature now, the conditions and a plain rain outlook such as "Dry for the rest of the day" (tap it for the Weather tab); each day page shows a line with the high and low and when rain is likely. A clear or partly cloudy night shows a filled moon on Today. It comes from Open-Meteo (no account; only the town's position is sent), refreshes about once an hour, and keeps the last forecast for offline use, marked with its time once it is a few hours old. Symbols are coloured by the weather: yellow sun, pale blue moon, grey cloud, blue rain, white snow, purple storms and grey-green fog. The Weather tab fits on one screen: the temperature and weather now with a plain outlook (such as "Dry until 15:00, then rain until 18:00"), a strip of the 24 hours coloured by the weather with the current hour outlined and brighter blocks where rain is likely, and the early hours (00:00 to 06:00), morning (06:00 to 12:00), afternoon (12:00 to 18:00) and evening (18:00 to midnight), each with its hours, a symbol, high and low, and chance of rain; the strip has a small gap between the four parts. Other days show the day's high and low and where in the day rain is likely. Day pages and the Weather tab sum each day up the same way from its hours: likely rain, snow or storms in any hour (a 50% chance or more) set the symbol, else the day's usual sky. The arrows, or a swipe, move through the 7 forecast days. Temperatures for a day or part of one read from low to high, such as 7 to 9 degrees. An empty town turns it off.
- Search (`/` or Cmd K): people, events (with the next or last date), jobs (open ones first, by title, notes, list or people, then finished ones), gifts and notes.
- Import contacts from a .vcf file exported from iPhone, Mac or Google Contacts. People already in Life with the same name only have their empty details filled in.
- Light and dark modes (following the system by default) and a choice of colour: orange, amber, coral, rose, violet, blue, teal or green. The colour also tints the backgrounds. Typeface: Sans (the default), Serif, or Mixed (serif headings with sans text).

## Keyboard

| Key | Action |
| --- | --- |
| / or Cmd K | Search |
| N | New event |
| P | New person |
| G | New gift |
| 1 to 6 | Today, Calendar, Jobs, People, Gifts, Weather |
| Left, Right | Previous and next in the calendar |
| T | Back to today in the calendar |
| Esc | Close the open sheet or menu (an editor keeps a draft) |

## Where things are stored

The data lives in the browser's own storage (IndexedDB) on each device. Each device, browser and web address has its own copy. Settings has:

- Export a backup: downloads `life-<date>-<time>.json`, such as `life-2026-12-29-143205.json`, so several exports on one day each keep their own file.
- Restore or merge a backup: Merge keeps the newest version of each person, event and gift from both copies; Replace throws away what is on the device first.
- Data file (Chrome and Edge on a laptop): choose a JSON file and the app saves a copy to it after every change.
- Life server: see below.

The app asks the browser to keep its storage. On iPhone, storage for an app added to the Home Screen is not cleared automatically the way ordinary Safari website data can be. Even so, a Life server or regular exports are the way to keep the data safe.

## Life server

`server/life_server.py` keeps one shared copy of the data. It needs Python 3 and nothing else, so it runs on a Raspberry Pi as it is. It answers only programs on its own computer; Tailscale passes on requests from your own devices over HTTPS, so nothing is opened on the router.

How syncing works: each device fetches the server's copy, merges it with its own record by record (the newest edit of each person, event or gift wins, and deletions are passed on), and sends the result back only if it has something newer. The server refuses a save that was based on an older copy, and the device merges again and retries, so two devices editing at once do not overwrite each other's changes. A device that cannot reach the server keeps working and catches up later. Devices sync when the app opens, when it comes back to the front, a moment after each change, and every minute while it is open.

Before a change the server copies the data file into `backups/` at most once an hour and keeps 90 days of copies.

### Setting up on a Raspberry Pi

1. Copy this repository to the Pi, for example to `/home/pi/Life`.
2. `cp server/config.example.json server/config.json` and fill it in:

| Name | Meaning |
| --- | --- |
| `port` | A free port on the Pi |
| `data` | The folder for `life.json` and `backups/`; keep it outside the repository |
| `serve_app` | `false` to keep only the data on the Pi, with the app hosted elsewhere; `true` to serve the app from the Pi as well |
| `path` | A path the app lives under when it shares the Pi's address with something else, such as `/life`; empty otherwise |
| `apps` | Other web addresses whose pages may use the server, such as a GitHub Pages copy of the app, with no path or slash at the end |
| `hosts` | The Pi's full Tailscale name, such as `your-pi.your-network.ts.net` |

3. Run it: `python3 server/life_server.py`. To start it with the Pi, copy `server/life.service` to `/etc/systemd/system/`, change the user and paths if needed, then `sudo systemctl enable --now life`.
4. Share the port with your own Tailscale devices (once; Tailscale remembers it): `tailscale serve --bg 8820`. HTTPS certificates must be on in the Tailscale DNS settings. Never use `tailscale funnel`: that would open the server to the whole internet.

`server/config.json` is ignored by git, as is any `life*.json`. Never put the server's address or any personal data in the code, docs or commit messages.

### Using it

- To share the Pi's address with another site, set `path` to `/life` and run `sudo tailscale serve --bg --set-path=/life http://127.0.0.1:8820`.
- With the app hosted elsewhere, such as GitHub Pages, put that address in `apps`. On each device, open the app, then Settings, Life server, and enter the Pi's address (plus the path, if set) once. Chrome may ask once to allow access to devices on the local network.
- With `serve_app` on, open `https://your-pi.your-network.ts.net` (plus the path, if set) on each device instead. The app finds the server by itself.
- On iPhone, tap Share, then Add to Home Screen; on a Mac in Safari, File, then Add to Dock.

The dot beside the menu shows the state: green synced, amber syncing, grey not reachable (changes are kept), red a problem. Tap it for what it means, Sync now and the sync settings.

| Request | Answer |
| --- | --- |
| `GET /data` | `{"rev": 3, "data": {...}}`; `data` is `null` before the first save |
| `PUT /data` with `{"rev": 3, "data": {...}}` | `{"rev": 4}`, or 409 with the current copy when `rev` is not the current one |

## Data format

One JSON document, made to be easy to read by people and by tools (a local AI model could be given it whole):

```json
{
  "format": "life",
  "version": 1,
  "contacts": [{
    "id": "abc", "first": "Ada", "middle": "Jane", "last": "Marsh", "nickname": "Ads", "photo": "data:image/jpeg;base64,...",
    "birthday": "1992-01-05", "phones": [{ "label": "Mobile", "value": "07700 900123" }],
    "emails": [], "addresses": [], "links": [], "company": "", "title": "",
    "tags": ["family"], "dates": [{ "label": "Anniversary", "date": "2020-02-05" }],
    "relations": [{ "label": "Partner", "contactId": "def" }, { "label": "Child", "name": "Sam" }],
    "howMet": "", "notes": "", "favourite": true, "giftReminders": true,
    "created": 1798000000000, "updated": 1798000000000
  }],
  "events": [{
    "id": "ghi", "title": "Climbing", "start": "2027-01-05", "end": "2027-01-05", "startTime": "18:30", "endTime": "20:30",
    "calendar": "personal", "location": "", "people": ["abc"], "reminders": [7, 1], "notes": "",
    "repeat": { "freq": "weekly", "interval": 1, "until": "2027-06-30" }, "skip": ["2027-02-09"], "gift": false
  }],
  "gifts": [{
    "id": "jkl", "contactIds": ["abc", "def"], "title": "Walking poles", "status": "idea", "occasion": "Birthday",
    "year": 2027, "price": 45, "link": "", "date": "", "notes": "", "eventId": ""
  }],
  "jobs": [{ "id": "mno", "title": "Book the car service", "date": "2027-01-10", "contactIds": ["abc"], "notes": "", "finished": 1798500000000, "outcome": "done" }],
  "calendars": [{ "id": "personal", "name": "Personal", "colour": "#f5b453", "hidden": false }],
  "settings": { "theme": "system", "accent": "orange", "weekStart": 1, "clock": "24", "giftLead": [30, 7, 1], "christmasGifts": true, "currency": "\u00a3", "ahead": 60 }
}
```

- Dates are `YYYY-MM-DD` and times `HH:MM`, in local time. A birthday or yearly date without a year is `--MM-DD`. An all-day event has an empty `startTime`.
- `repeat.freq` is `daily`, `weekdays`, `weekly`, `monthly` or `yearly`. `skip` lists days removed from a repeating event.
- Gift `status` is `idea`, `bought` or `given`. An idea with no `year` is for any occasion. `contactIds` lists the people a gift is for (older gifts may have a single `contactId`). A gift for an event has `eventId` (and `occasion` holds the event's title); its people are optional. For a repeating event, `year` says which time it is for.
- An event with `gift: true` needs a gift.
- Gift jobs are not stored; a ticked-off one is saved as a finished job with `gift: true` and an id from the person, occasion and year (or the event and day).
- `date` is optional; `list` names its job list, and `order` is its place in that list, or among the undated jobs in no list (it falls back to `created`). `settings.jobListOrder` is the order of the lists.
- A job is open until it has `finished` (when, as a millisecond timestamp) and `outcome` (`done` or `dropped`, shown as Not done).
- `reminders` lists days before an event to remind (older events may have a single `remind`). `settings.giftLead` does the same for gifts.
- `updated` is a millisecond timestamp used for merging. A deleted record stays as `{"id", "deleted": true, "updated"}` for 180 days so other devices learn of the deletion.
- Records made by the example data have `"sample": true`; Settings can remove them.

## Running it

- Locally: `python3 -m http.server 8793 -d Life` and open http://localhost:8793. Over plain HTTP the offline cache is off, so changes to the files show on the next reload.
- From a Life server with `serve_app` on (above).
- On any static HTTPS host, such as GitHub Pages. The folder holds only the app code, never any data.

Over HTTPS the app works offline once it has been opened. Life looks for a new version when it opens, when it comes back to the front, and every half hour. Once one has downloaded, the version label (top right on a phone, at the foot of the sidebar on a laptop) turns into an Update button; tapping it reloads onto the new version. Otherwise the new version starts the next time Life is fully closed and reopened. With each change, bump `LF.VERSION` in `js/util.js` and `CACHE` in `sw.js`; devices only download a new version when `sw.js` changes.

## Files

| Path | Contents |
| --- | --- |
| `index.html` | Page structure |
| `css/app.css` | Layout, themes and every view |
| `js/util.js` | DOM builder, icons, toasts, menus, sheets and form pieces |
| `js/dates.js` | Date maths, bank holidays and occasions, and the expansion of events and birthdays into days |
| `js/store.js` | The data document, IndexedDB storage and merging |
| `js/sync.js` | Syncing with a Life server, and the data file |
| `js/today.js` | The Today view |
| `js/calendar.js` | Month, week, agenda and year views |
| `js/events.js` | Event editor, detail sheet and rows |
| `js/people.js` | People list, a person's page and the editor |
| `js/gifts.js` | Gifts page, a person's gifts and the editor |
| `js/jobs.js` | Jobs page, history and the editor |
| `js/tags.js` | The Tags screen |
| `js/connections.js` | The Connections diagrams and family link suggestions |
| `js/search.js` | Search |
| `js/vcard.js` | Reading .vcf contact files |
| `js/sample.js` | Made-up example data |
| `js/app.js` | Start-up, navigation, sidebar and settings |
| `sw.js` | Offline cache for the app files |
| `js/weather.js` | Weather for the town in Settings, for Today, day pages, the calendar and the Weather tab |
| `js/update.js` | Looks for new versions and offers them on the version label |
| `server/life_server.py` | The Life server |
| `server/config.example.json` | Server settings to copy |
| `server/life.service` | A systemd service for the Pi |
| `tools/make_icons.py` | Regenerates the PNG icons in `icons/` |
