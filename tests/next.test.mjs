import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, PRAYERS } = catalog;
const utc = (y, m, d, h = 0, min = 0, s = 0) => Date.UTC(y, m - 1, d, h, min, s);
const city = id => CITIES.find(c => c.id === id);
const keys = list => Array.from(list, e => e.key);

// 1. The date and clock of a place at an instant, whatever the zone of the device.
{
  const moment = utc(2026, 12, 18, 22, 30);
  assert.deepEqual(E.localNow('Asia/Kuala_Lumpur', moment), { y: 2026, m: 12, d: 19, hours: 6.5 });
  assert.deepEqual(E.localNow('America/New_York', moment), { y: 2026, m: 12, d: 18, hours: 17.5 });
  assert.deepEqual(E.localNow('Africa/Cairo', moment), { y: 2026, m: 12, d: 19, hours: .5 });
  assert.deepEqual(E.localNow('Asia/Kathmandu', utc(2026, 12, 31, 18, 15)), { y: 2027, m: 1, d: 1, hours: 0 });
  // London moves from 00:59:59 GMT to 02:00:00 BST.
  assert.deepEqual(E.localNow('Europe/London', utc(2026, 3, 29, 0, 59, 59)), { y: 2026, m: 3, d: 29, hours: 1 - 1 / 3600 });
  assert.deepEqual(E.localNow('Europe/London', utc(2026, 3, 29, 1)), { y: 2026, m: 3, d: 29, hours: 2 });
  for (const zone of ['UTC', 'Africa/Cairo', 'Pacific/Kiritimati', 'Pacific/Honolulu']) {
    const { y, m, d } = E.localNow(zone, moment);
    assert.deepEqual({ y, m, d }, E.localDate(zone, new Date(moment)));
  }
}

// 2. The page's own scripts, in the order the page loads them, with a clock, timers and nodes that belong to the test.
// They run as one function in this realm: inside a node:vm context the wide checks below take several times longer.
const globals = ['document', 'location', 'history', 'setTimeout', 'clearTimeout', 'Date', 'module'];
const load = new Function(...globals, ['engine', 'catalog', 'ui', 'storage', 'state', 'calculations', 'next']
  .map(name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8')).join('\n')
  + '\nreturn { S: PrayerState, C: PrayerCalculations, N: PrayerNext };');
function page(hash, now) {
  const clock = { now }, nodes = {}, writes = [], pending = new Map(), listeners = {}, renders = [], saved = [];
  let ids = 0;
  const node = id => {
    let text = '';
    return {
      hidden: false, style: { setProperty(name, value) { this[name] = value } },
      get textContent() { return text },
      set textContent(value) { text = String(value); writes.push(id) },
    };
  };
  const document = { hidden: false, getElementById: id => nodes[id] ??= node(id), addEventListener: (type, handler) => { listeners[type] = handler } };
  // "Now" is the clock of the test, also where the scripts ask for the current date.
  class Clock extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clock.now) }
    static now() { return clock.now }
  }
  const { S, C, N } = load(document, { hash }, { replaceState: (state, title, url) => saved.push(url) },
    (run, delay) => { pending.set(++ids, { run, delay }); return ids }, id => pending.delete(id), Clock);
  // The page redraws through this handler. The timer must not reach it, except when the day rolls over.
  S.onChange(change => { renders.push(change); N.draw() });
  const text = id => nodes[id].textContent;
  // Run the one waiting timer after the clock has moved by its delay, or by the time given.
  function fire(ms) {
    assert.equal(pending.size, 1, 'one timer waits');
    const [[id, timer]] = pending;
    pending.delete(id);
    clock.now += ms ?? timer.delay;
    timer.run();
  }
  const show = hidden => { document.hidden = hidden; listeners.visibilitychange() };
  return { state: S.state, S, C, N, clock, nodes, writes, pending, renders, text, fire, show,
    link: () => { S.saveHash(); return saved.at(-1) } };
}

// An independent list of the table's times around a date, each at its real instant. Days are computed once.
const computed = new Map();
function dayOf(place, rule, base) {
  const id = [place.lat, place.lng, place.zone, rule.fajr, rule.isha, rule.ishaMin, base].join('|');
  if (!computed.has(id)) {
    const date = new Date(base), o = { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
    o.tz = E.zoneOffset(place.zone, o.y, o.m, o.d);
    computed.set(id, { tz: o.tz, times: E.compute({ lat: place.lat, lng: place.lng, ...rule, ...o }) });
  }
  return computed.get(id);
}
function agenda(place, rule, y, m, d) {
  const list = [];
  for (let shift = -2; shift <= 2; shift++) {
    const base = Date.UTC(y, m - 1, d + shift), { tz, times } = dayOf(place, rule, base);
    for (const [key] of PRAYERS) {
      const time = times[key].time;
      if (!Number.isFinite(time)) continue;
      const minute = E.wholeMinutes(time);
      list.push({ key, minute, at: base + (minute - tz * 60) * 60000 });
    }
  }
  return list.sort((a, b) => a.at - b.at);
}
const around = (list, now) => { const i = list.findIndex(e => e.at > now); return { next: list[i], last: list[i - 1] } };

// 3. Fixed moments in Cairo on 18 December 2026 (UTC+2): Fajr 5:12, sunrise 6:45, Maghrib 4:58 in the table.
{
  const { N, C } = page('#c=cairo&d=2026-12-18', utc(2026, 12, 18, 9));
  const at = (h, min, s = 0) => N.find(utc(2026, 12, 18, h, min, s));

  // Before Fajr the last time was the Isha of the day before.
  let found = at(1, 0);
  assert.equal(found.live, true);
  assert.deepEqual([found.next.key, found.next.at, found.next.day], ['fajr', utc(2026, 12, 18, 3, 12), 0]);
  assert.equal(found.last.key, 'isha');
  assert.ok(found.last.at < utc(2026, 12, 17, 22) && found.last.at > utc(2026, 12, 17, 15));
  assert.equal(C.tableTime('fajr', found.next.time, true), '5:12 ص');
  assert.equal(found.skipped.length, 0);

  // A time stays the next one until its minute begins. Sunrise is counted as a stop of its own.
  assert.equal(at(3, 11, 59).next.key, 'fajr');
  found = at(3, 12);
  assert.deepEqual([found.next.key, found.next.at, found.last.key, found.last.at], ['sunrise', utc(2026, 12, 18, 4, 45), 'fajr', utc(2026, 12, 18, 3, 12)]);
  assert.deepEqual([at(4, 45).next.key, at(4, 45).last.key], ['dhuhr', 'sunrise']);
  assert.deepEqual([at(10, 30).next.key, at(10, 30).last.key], ['asr', 'dhuhr']);
  assert.deepEqual([at(14, 57, 59).next.key, at(14, 57, 59).next.at], ['maghrib', utc(2026, 12, 18, 14, 58)]);
  assert.deepEqual([at(14, 58).next.key, at(14, 58).last.key], ['isha', 'maghrib']);

  // After Isha the next time is the Fajr of the following day, at that day's own minute.
  const cairo = city('cairo'), tomorrow = agenda(cairo, METHODS.egypt, 2026, 12, 19).find(e => e.key === 'fajr' && e.at > utc(2026, 12, 18, 12));
  found = at(20, 0);
  assert.deepEqual([found.next.key, found.next.at, found.next.day, found.last.key], ['fajr', tomorrow.at, 1, 'isha']);
  assert.ok(tomorrow.at > utc(2026, 12, 19, 3) && tomorrow.at < utc(2026, 12, 19, 3, 30));
  assert.equal(at(21, 59, 59).next.at, tomorrow.at);

  // At midnight in Cairo the date of the page is no longer today: no countdown.
  found = at(22, 0);
  assert.equal(found.live, false);
  assert.deepEqual({ ...found.today }, { y: 2026, m: 12, d: 19, hours: 0 });
  assert.equal(found.next, undefined);
  assert.equal(N.find(utc(2026, 12, 17, 21, 59, 59)).live, false);
}

// 4. The countdown ends at the minute the table shows: safety minutes first, then the rounding choice.
{
  const { N, C } = page('#c=cairo&d=2026-12-18&round=safe&adj=2_-3_0_0_3_0', utc(2026, 12, 18, 9));
  const fajr = N.find(utc(2026, 12, 18, 3, 14, 59));
  assert.deepEqual([fajr.next.key, fajr.next.at], ['fajr', utc(2026, 12, 18, 3, 15)]);
  assert.equal(C.tableTime('fajr', fajr.next.time, true), '5:15 ص');
  assert.deepEqual([N.find(utc(2026, 12, 18, 3, 15)).next.key, N.find(utc(2026, 12, 18, 3, 15)).next.at], ['sunrise', utc(2026, 12, 18, 4, 42)]);
  assert.equal(N.find(utc(2026, 12, 18, 13)).next.at, utc(2026, 12, 18, 15, 2));

  const nearest = page('#c=cairo&d=2026-12-18&adj=2_-3_0_0_3_0', utc(2026, 12, 18, 9)).N;
  assert.equal(nearest.find(utc(2026, 12, 18, 3)).next.at, utc(2026, 12, 18, 3, 14));
  assert.equal(nearest.find(utc(2026, 12, 18, 13)).next.at, utc(2026, 12, 18, 15, 1));
}

// 5. "Today" is the date at the chosen place. The same instant is the 19th in Kuala Lumpur and the 18th in New York,
// and the answer does not depend on the zone of the device.
const deviceZone = process.env.TZ;
let devices = 0;
for (const zone of [undefined, 'Pacific/Kiritimati', 'Pacific/Honolulu', 'America/Los_Angeles']) {
  if (zone) process.env.TZ = zone;
  if (zone) assert.equal(new Intl.DateTimeFormat().resolvedOptions().timeZone, zone);
  devices++;
  const moment = utc(2026, 12, 18, 22, 30);
  for (const [id, today, other] of [['kualalumpur', '2026-12-19', '2026-12-18'], ['newyork', '2026-12-18', '2026-12-19']]) {
    const place = city(id), [y, m, d] = today.split('-').map(Number);
    const found = page(`#c=${id}&d=${today}`, moment).N.find(moment), expected = around(agenda(place, METHODS[place.method], y, m, d), moment);
    assert.equal(found.live, true, `${id} seen from ${zone}`);
    assert.deepEqual([found.next.key, found.next.at, found.last.key, found.last.at], [expected.next.key, expected.next.at, expected.last.key, expected.last.at]);
    const away = page(`#c=${id}&d=${other}`, moment).N.find(moment);
    assert.equal(away.live, false);
    assert.deepEqual([away.today.y, away.today.m, away.today.d], [y, m, d]);
  }
  // 6:30 in the morning in Kuala Lumpur, 5:30 in the afternoon in New York.
  assert.deepEqual(keys([page('#c=kualalumpur&d=2026-12-19', moment).N.find(moment).next, page('#c=newyork&d=2026-12-18', moment).N.find(moment).next]), ['sunrise', 'isha']);
}
if (deviceZone === undefined) delete process.env.TZ; else process.env.TZ = deviceZone;

// 6. Nights when the clock changes: the time left is the real elapsed time, not a difference of clock readings.
{
  const minutes = (found, now) => (found.next.at - now) / 60000;
  // Cairo, 23:30 on Thursday 23 April (UTC+2). The clock jumps an hour at midnight, so Fajr is an hour nearer.
  let p = page('#c=cairo&d=2026-04-23', 0), now = utc(2026, 4, 23, 21, 30), found = p.N.find(now);
  let shownMinute = p.C.tableMinute('fajr', found.next.time);
  assert.deepEqual([E.zoneOffset('Africa/Cairo', 2026, 4, 23), E.zoneOffset('Africa/Cairo', 2026, 4, 24)], [2, 3]);
  assert.deepEqual([found.next.key, found.next.day, minutes(found, now)], ['fajr', 1, 30 + shownMinute - 60]);
  assert.equal(E.localNow('Africa/Cairo', found.next.at).hours * 60, shownMinute);

  // Cairo, 23:30 on Thursday 29 October (UTC+3). The hour from 23:00 runs twice, so Fajr is an hour further.
  p = page('#c=cairo&d=2026-10-29', 0); now = utc(2026, 10, 29, 20, 30); found = p.N.find(now);
  shownMinute = p.C.tableMinute('fajr', found.next.time);
  assert.deepEqual([E.zoneOffset('Africa/Cairo', 2026, 10, 29), E.zoneOffset('Africa/Cairo', 2026, 10, 30)], [3, 2]);
  assert.deepEqual([found.next.key, found.next.day, minutes(found, now)], ['fajr', 1, 30 + shownMinute + 60]);
  // The second 23:30 is still the 29th in Cairo, and Fajr is as far as the clock says.
  const second = p.N.find(utc(2026, 10, 29, 21, 30));
  assert.deepEqual([second.live, second.next.at, minutes(second, utc(2026, 10, 29, 21, 30))], [true, found.next.at, 30 + shownMinute]);
  assert.equal(p.N.find(utc(2026, 10, 29, 22)).live, false);
  assert.equal(E.localNow('Africa/Cairo', found.next.at).hours * 60, shownMinute);

  // London changes after midnight, between the start of the day and Fajr.
  p = page('#c=london&d=2026-03-29', 0); now = utc(2026, 3, 29, 0, 30); found = p.N.find(now);
  shownMinute = p.C.tableMinute('fajr', found.next.time);
  assert.deepEqual([found.next.key, found.next.day, minutes(found, now)], ['fajr', 0, shownMinute - 30 - 60]);
  assert.equal(E.localNow('Europe/London', found.next.at).hours * 60, shownMinute);
  p = page('#c=london&d=2026-10-25', 0); now = utc(2026, 10, 24, 23, 30); found = p.N.find(now);
  shownMinute = p.C.tableMinute('fajr', found.next.time);
  assert.deepEqual([found.live, found.next.key, found.next.day, minutes(found, now)], [true, 'fajr', 0, shownMinute - 30 + 60]);
  assert.equal(E.localNow('Europe/London', found.next.at).hours * 60, shownMinute);
}

// 7. Near latitude 66 a time whose sign does not occur is passed over and reported, never counted down to.
{
  const hash = (lat, date) => `#n=Far&lat=${lat}&lng=25.7&z=Europe/Helsinki&d=${date}`;
  // Midsummer: only Dhuhr and Asr occur.
  let { N } = page(hash(66, '2026-06-21'), 0), found = N.find(utc(2026, 6, 21, 17));
  assert.deepEqual([found.next.key, found.next.day, found.last.key], ['dhuhr', 1, 'asr']);
  assert.deepEqual(keys(found.skipped), ['maghrib', 'isha', 'fajr', 'sunrise']);
  found = N.find(utc(2026, 6, 21, 5));
  assert.deepEqual([found.next.key, found.next.day, found.last.key, keys(found.skipped).join()], ['dhuhr', 0, 'asr', 'maghrib,isha,fajr,sunrise']);
  assert.deepEqual([N.find(utc(2026, 6, 21, 12)).next.key, N.find(utc(2026, 6, 21, 12)).skipped.length], ['asr', 0]);

  // 1 May: the Sun sets and rises, but never reaches the angles of Isha and Fajr.
  ({ N } = page(hash(66, '2026-05-01'), 0));
  found = N.find(utc(2026, 5, 1, 20));
  assert.deepEqual([found.next.key, found.next.day, found.last.key, keys(found.skipped).join()], ['sunrise', 1, 'maghrib', 'isha,fajr']);

  // Every four hours of a leap year at both limits: always a next and a last time, in order, less than two days apart.
  let moments = 0;
  for (const lat of [66, -66]) {
    const far = page(hash(lat, '2028-01-01'), 0), place = { lat, lng: 25.7, zone: 'Europe/Helsinki' };
    for (let date = new Date(utc(2028, 1, 1)); date.getUTCFullYear() === 2028; date.setUTCDate(date.getUTCDate() + 1)) {
      const y = 2028, m = date.getUTCMonth() + 1, d = date.getUTCDate(), list = agenda(place, METHODS.mwl, y, m, d);
      const tz = E.zoneOffset(place.zone, y, m, d);
      Object.assign(far.state, { y, m, d });
      for (let hour = 0; hour < 24; hour += 4) {
        const now = date.getTime() + (hour - tz) * 36e5, found = far.N.find(now);
        if (!found.live) continue;
        const expected = around(list, now);
        assert.deepEqual([found.next.key, found.next.at, found.last.key, found.last.at], [expected.next.key, expected.next.at, expected.last.key, expected.last.at], `${lat} on ${m}/${d} at ${hour}`);
        assert.ok(found.last.at <= now && now < found.next.at && found.next.at - found.last.at < 2 * 864e5);
        for (const e of found.skipped) assert.ok(!Number.isFinite(e.at));
        moments++;
      }
    }
  }
  assert.ok(moments > 4300);
}

// 8. All 58 cities through the day, every 71 minutes: the middle of each month, both ends of the year,
// and the day before, the day of and the day after each clock change.
let checked = 0, changes = 0;
{
  const p = page('#c=cairo&d=2026-01-01', 0), changeDays = new Map();
  for (const place of CITIES) {
    assert.ok(p.S.useCity(place.id));
    if (!changeDays.has(place.zone)) {
      const days = [];
      let before = E.zoneOffset(place.zone, 2025, 12, 31);
      for (let date = new Date(utc(2026, 1, 1)); date.getUTCFullYear() === 2026; date.setUTCDate(date.getUTCDate() + 1)) {
        const tz = E.zoneOffset(place.zone, 2026, date.getUTCMonth() + 1, date.getUTCDate());
        if (tz !== before) days.push(date.getTime());
        before = tz;
      }
      changeDays.set(place.zone, days);
    }
    const dates = new Set([utc(2026, 1, 1), utc(2026, 12, 31)]);
    for (let m = 1; m <= 12; m++) dates.add(utc(2026, m, 15));
    for (const day of changeDays.get(place.zone)) { changes++; for (const n of [-1, 0, 1]) dates.add(day + n * 864e5) }
    for (const base of dates) {
      const date = new Date(base), y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate();
      const list = agenda(place, METHODS[place.method], y, m, d), tz = E.zoneOffset(place.zone, y, m, d);
      Object.assign(p.state, { y, m, d });
      for (let step = 0; step * 71 < 1440; step++) {
        const now = base + (step * 71 - tz * 60) * 60000 + 1000, found = p.N.find(now), today = E.localNow(place.zone, now);
        assert.equal(found.live, today.y === y && today.m === m && today.d === d);
        if (!found.live) continue;
        const expected = around(list, now), where = `${place.id} on ${y}-${m}-${d}, step ${step}`;
        assert.deepEqual([found.next.key, found.next.at, found.last.key, found.last.at], [expected.next.key, expected.next.at, expected.last.key, expected.last.at], where);
        for (const e of found.skipped) assert.ok(!Number.isFinite(e.at), where);
        assert.ok(found.last.at <= now && now < found.next.at && found.next.at - now < 864e5, where);
        // The clock of the place at that instant reads the minute the table shows, and the day flag is its civil date.
        const then = E.localNow(place.zone, found.next.at), minute = p.C.tableMinute(found.next.key, found.next.time);
        assert.equal(Math.round(then.hours * 60), ((minute % 1440) + 1440) % 1440, where);
        assert.equal(found.next.day, (utc(then.y, then.m, then.d) - utc(y, m, d)) / 864e5, where);
        assert.ok(found.next.day === 0 || found.next.day === 1, where);
        checked++;
      }
    }
  }
}

// 9. The summary and its timer, with the page following today in Cairo from 12:30:00.250 on 18 December 2026.
const count = ms => { const s = Math.ceil(ms / 1000), pad = n => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` };
{
  const cairo = city('cairo'), list = agenda(cairo, METHODS.egypt, 2026, 12, 18);
  const event = (key, from) => list.find(e => e.key === key && e.at > from);
  const p = page('#c=cairo', utc(2026, 12, 18, 10, 30) + 250), asr = event('asr', p.clock.now);
  assert.equal(p.S.following(), true);
  assert.deepEqual([p.state.y, p.state.m, p.state.d], [2026, 12, 18]);
  p.N.draw();
  assert.deepEqual(['nextBox', 'nextLive', 'nextAway', 'nextSkipped'].map(id => p.nodes[id].hidden), [false, false, true, true]);
  assert.equal(p.text('nextLabel'), 'الصلاة القادمة');
  assert.equal(p.text('nextName'), `العصر ${E.clock(asr.minute / 60, 60, true)}`);
  assert.equal(p.text('nextCount'), count(asr.at - p.clock.now));
  assert.equal(p.text('nextClock'), '12:30 م');
  assert.equal(p.text('nextPlace'), 'القاهرة');
  assert.equal(p.text('nextPeriod'), 'بين الظهر والعصر');
  assert.equal(p.nodes.nextBox.style['--c'], 'var(--asr)');
  assert.equal([...p.pending.values()][0].delay, 750);

  // A tick on the second rewrites the countdown alone. The clock of the place is rewritten once a minute.
  p.writes.length = 0;
  p.fire();
  assert.deepEqual(p.writes, ['nextCount']);
  assert.equal(p.text('nextCount'), count(asr.at - utc(2026, 12, 18, 10, 30, 1)));
  assert.equal([...p.pending.values()][0].delay, 1000);
  for (let i = 0; i < 59; i++) p.fire();
  assert.equal(p.writes.filter(id => id === 'nextCount').length, 60);
  assert.deepEqual(p.writes.filter(id => id !== 'nextCount'), ['nextClock']);
  assert.equal(p.text('nextClock'), '12:31 م');
  assert.deepEqual(p.renders, []);

  // A hidden tab keeps no timer. Shown again three hours later, it reads the clock anew: Asr has passed.
  p.show(true);
  assert.equal(p.pending.size, 0);
  p.clock.now += 3 * 36e5 + 137;
  p.show(false);
  const maghrib = event('maghrib', p.clock.now);
  assert.equal(p.text('nextName'), `المغرب ${E.clock(maghrib.minute / 60, 60, true)}`);
  assert.equal(p.text('nextCount'), count(maghrib.at - p.clock.now));
  assert.deepEqual([p.text('nextClock'), p.text('nextPeriod'), p.nodes.nextBox.style['--c']], ['3:31 م', 'بين العصر والمغرب', 'var(--maghrib)']);
  assert.equal([...p.pending.values()][0].delay, 1000 - 137);
  p.show(false);
  assert.equal(p.pending.size, 1, 'showing twice keeps one timer');

  // The last second before Maghrib, then the minute itself: the summary moves on to Isha by itself.
  p.fire(maghrib.at - 1000 - p.clock.now);
  assert.deepEqual([p.text('nextCount'), p.text('nextName')], ['0:00:01', `المغرب ${E.clock(maghrib.minute / 60, 60, true)}`]);
  p.fire();
  const isha = event('isha', p.clock.now);
  assert.equal(p.clock.now, maghrib.at);
  assert.deepEqual([p.text('nextName'), p.text('nextCount'), p.text('nextPeriod')], [`العشاء ${E.clock(isha.minute / 60, 60, true)}`, count(isha.at - maghrib.at), 'بين المغرب والعشاء']);

  // After Isha: tomorrow's Fajr. At midnight the page that follows today moves to the new day once, and counts on.
  p.fire(utc(2026, 12, 18, 21, 59, 59) - p.clock.now);
  const fajr = event('fajr', p.clock.now);
  assert.deepEqual([p.text('nextName'), p.text('nextCount'), p.text('nextPeriod')], [`فجر الغد ${E.clock(fajr.minute / 60, 60, true)}`, count(fajr.at - p.clock.now), 'بين العشاء والفجر']);
  assert.deepEqual(p.renders, []);
  p.fire();
  assert.deepEqual(p.renders, ['day']);
  assert.deepEqual([p.state.y, p.state.m, p.state.d, p.S.following()], [2026, 12, 19, true]);
  assert.doesNotMatch(p.link(), /[#&]d=/);
  assert.deepEqual([p.text('nextName'), p.text('nextCount'), p.text('nextClock')], [`الفجر ${E.clock(fajr.minute / 60, 60, true)}`, count(fajr.at - utc(2026, 12, 18, 22)), '12:00 ص']);
  assert.equal(p.pending.size, 1);

  // Between Fajr and sunrise the label says what sunrise ends.
  p.fire(fajr.at - p.clock.now);
  assert.deepEqual([p.text('nextLabel'), p.text('nextPeriod'), p.nodes.nextBox.style['--c']], ['الموعد القادم، وبه ينتهي وقت الفجر', 'بين الفجر والشروق', 'var(--sunrise)']);
  assert.match(p.text('nextName'), /^الشروق \d+:\d\d ص$/);
  assert.deepEqual(p.renders, ['day']);
}

// A date kept in the link stays. When it stops being today the summary says so, and starts again when it is today.
{
  const p = page('#c=cairo&d=2026-12-18', utc(2026, 12, 18, 21, 59, 59));
  p.N.draw();
  assert.deepEqual([p.S.following(), p.nodes.nextLive.hidden, p.nodes.nextAway.hidden], [false, false, true]);
  p.fire();
  assert.deepEqual([p.nodes.nextBox.hidden, p.nodes.nextLive.hidden, p.nodes.nextAway.hidden, p.nodes.nextSkipped.hidden], [false, true, false, true]);
  assert.equal(p.text('nextAwayText'), 'المعروض مواقيت 18 ديسمبر 2026، واليوم في \u2068القاهرة\u2069 19 ديسمبر، فلا عدّ تنازلي.');
  assert.equal(p.nodes.nextBox.style['--c'], 'var(--axis)');
  assert.deepEqual([p.renders.length, p.state.d, p.pending.size], [0, 18, 1]);
  assert.match(p.link(), /[#&]d=2026-12-18(&|$)/);
  p.writes.length = 0;
  for (let i = 0; i < 5; i++) p.fire();
  assert.deepEqual(p.writes, [], 'nothing is written while the date is not today');

  const early = page('#c=cairo&d=2026-12-19', utc(2026, 12, 18, 21, 59, 59));
  early.N.draw();
  assert.equal(early.text('nextAwayText'), 'المعروض مواقيت 19 ديسمبر 2026، واليوم في \u2068القاهرة\u2069 18 ديسمبر، فلا عدّ تنازلي.');
  early.fire();
  assert.deepEqual([early.nodes.nextLive.hidden, early.nodes.nextAway.hidden, early.renders.length], [false, true, 0]);
  assert.match(early.text('nextName'), /^الفجر /);

  // The year is named when it differs. A page following today crosses the year with one full redraw.
  const old = page('#c=cairo&d=2026-12-31', utc(2026, 12, 31, 22));
  old.N.draw();
  assert.equal(old.text('nextAwayText'), 'المعروض مواقيت 31 ديسمبر 2026، واليوم في \u2068القاهرة\u2069 1 يناير 2027، فلا عدّ تنازلي.');
  const eve = page('#c=cairo', utc(2026, 12, 31, 21, 59, 59));
  eve.N.draw();
  assert.match(eve.text('nextName'), /^فجر الغد /);
  eve.fire();
  assert.deepEqual([eve.renders.join(), eve.state.y, eve.state.m, eve.state.d], ['all', 2027, 1, 1]);
  assert.match(eve.text('nextName'), /^الفجر /);
}

// Passed-over times are named, and a sunrise that follows no Fajr is not said to end it.
{
  const p = page('#n=Far&lat=66&lng=25.7&z=Europe/Helsinki&d=2026-05-01', utc(2026, 5, 1, 20));
  p.N.draw();
  assert.deepEqual([p.text('nextLabel'), p.nodes.nextSkipped.hidden, p.text('nextSkipped')], ['الموعد القادم', false, 'تُخطّي ما لا تتحقق علامته هنا: العشاء والفجر.']);
  assert.match(p.text('nextName'), /^شروق الغد \d:\d\d ص$/);
  assert.deepEqual([p.text('nextPlace'), p.text('nextPeriod')], ['Far', 'بين المغرب والشروق']);
}

console.log(`Next time verified at ${checked} moments in 58 cities with ${changes} clock changes, both latitude limits, ${devices} device zones and the summary's timer.`);
