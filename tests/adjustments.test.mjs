import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import E from '../js/engine.js';
import formats from '../js/formats.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, PRAYERS } = catalog;
const at = (h, m, s) => h + m / 60 + s / 3600;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

// 1. The link keeps six whole minutes in the order of the day. Anything else is refused.
assert.equal(E.ADJUST_LIMIT, 30);
assert.deepEqual(E.parseAdjust('2_0_0_0_3_0'), { fajr: 2, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 3, isha: 0 });
assert.deepEqual(E.parseAdjust('-30_-2_0_1_30_5'), { fajr: -30, sunrise: -2, dhuhr: 0, asr: 1, maghrib: 30, isha: 5 });
assert.ok(Object.values(E.parseAdjust('-0_0_-0_0_0_0')).every(value => Object.is(value, 0)));
for (const bad of ['', '2', '2_0_0_0_3', '2_0_0_0_3_0_1', '31_0_0_0_0_0', '0_0_0_0_0_-31', '1.5_0_0_0_0_0', '2,0,0,0,3,0',
  ' 2_0_0_0_3_0', '+2_0_0_0_3_0', 'a_0_0_0_0_0', '2__0_0_0_3_0', '002_0_0_0_0_0', null, undefined]) {
  assert.equal(E.parseAdjust(bad), null, `accepted ${JSON.stringify(bad)}`);
}
assert.equal(E.adjustText({ fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }), '');
assert.equal(E.adjustText({}), '');
assert.equal(E.adjustText({ maghrib: 3 }), '0_0_0_0_3_0');
assert.equal(E.adjustText(E.parseAdjust('-30_-2_0_1_30_5')), '-30_-2_0_1_30_5');

// 2. Added minutes move the shown minute by exactly that many minutes, whatever the rounding.
// A time exactly on a minute must not gain or lose one through float noise.
const steps = [-30, -7, -1, 1, 2, 30];
for (let minute = -1440; minute <= 2880; minute++) {
  for (const way of [-1, 0, 1]) for (const k of steps) {
    assert.equal(E.wholeMinutes(minute / 60 + k / 60, way), minute + k, `minute ${minute} with ${k} in direction ${way}`);
  }
}
let cases = 0;
for (const city of CITIES) {
  for (let date = new Date(Date.UTC(2026, 0, 1)); date.getUTCFullYear() === 2026; date.setUTCDate(date.getUTCDate() + 1)) {
    const m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const times = E.compute({ ...city, ...METHODS[city.method], y: 2026, m, d, tz: E.zoneOffset(city.zone, 2026, m, d) });
    for (const [key] of PRAYERS) {
      const time = times[key].time;
      if (!Number.isFinite(time)) continue;
      for (const way of [0, E.safeDirection(key), key === 'fajr' ? E.safeDirection('imsak') : 0]) for (const k of steps) {
        assert.equal(E.wholeMinutes(time + k / 60, way), E.wholeMinutes(time, way) + k, `${city.id} on ${m}/${d}: ${key} with ${k} in direction ${way}`);
      }
      cases++;
    }
  }
}

// 3. The page's own modules, loaded as the browser loads them, with the choice read from a link.
const read = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
function page(hash) {
  const nodes = {}, saved = [];
  const context = createContext({
    URLSearchParams, location: { hash }, history: { replaceState: (state, title, url) => saved.push(url) },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
  });
  for (const name of ['engine', 'catalog', 'ui', 'storage', 'state', 'calculations']) new Script(read(name), { filename: name + '.js' }).runInContext(context);
  const { state, saveHash, C } = new Script('({ state: PrayerState.state, saveHash: PrayerState.saveHash, C: PrayerCalculations })').runInContext(context);
  saveHash();
  return { state, C, note: nodes.inputNote?.textContent || '', link: saved.at(-1) };
}
const fajr = at(5, 12, 17), sunrise = at(6, 45, 54), maghrib = at(16, 58, 3);

const plain = page('#c=cairo&d=2026-12-18');
assert.deepEqual({ ...plain.state.adjust }, { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 });
assert.equal(plain.C.tableTime('fajr', fajr), '5:12 ص');
assert.equal(plain.C.tableMinute('maghrib', maghrib), 1018);
assert.equal(plain.C.extraNote(), '');
assert.doesNotMatch(plain.link, /adj=/);
assert.equal(plain.note, '');

const nearest = page('#c=cairo&d=2026-12-18&adj=2_-3_0_0_3_0');
assert.deepEqual({ ...nearest.state.adjust }, { fajr: 2, sunrise: -3, dhuhr: 0, asr: 0, maghrib: 3, isha: 0 });
assert.equal(nearest.C.tableTime('fajr', fajr), '5:14 ص');
assert.equal(nearest.C.tableTime('sunrise', sunrise), '6:43 ص');
assert.equal(nearest.C.tableTime('maghrib', maghrib), '5:01 م');
assert.equal(nearest.C.tableTime('dhuhr', at(11, 51, 35)), '11:52 ص');
assert.equal(nearest.C.tableTime('fajr', NaN), '—');
assert.equal(nearest.C.tableMinute('maghrib', maghrib), 1021);
// Explanations and simulators keep the astronomical moment.
assert.equal(nearest.C.timeOf('fajr', fajr), '5:12 ص');
assert.equal(nearest.C.minuteOf('maghrib', maghrib), 1018);
assert.equal(nearest.C.extraNote(), 'الفجر \u2066+2\u2069 د، الشروق \u2066−3\u2069 د، المغرب \u2066+3\u2069 د');
assert.equal(nearest.C.extraNote({ fajr: 'الفجر', maghrib: 'المغرب' }), 'الفجر \u2066+2\u2069 د، المغرب \u2066+3\u2069 د');
assert.equal(nearest.C.extraNote({ dhuhr: 'الظهر', asr: 'العصر' }), '');
assert.match(nearest.link, /[#&]adj=2_-3_0_0_3_0(&|$)/);
assert.equal(nearest.note, '');

// Precautionary rounding comes after the added minutes. Fajr shown for fasting takes the minutes of Fajr.
const safe = page('#c=cairo&d=2026-12-18&round=safe&adj=2_-3_0_0_3_0');
assert.equal(safe.C.tableTime('fajr', fajr), '5:15 ص');
assert.equal(safe.C.tableTime('imsak', fajr), '5:14 ص');
assert.equal(safe.C.tableTime('sunrise', sunrise), '6:42 ص');
assert.equal(safe.C.tableTime('maghrib', maghrib), '5:02 م');
assert.equal(safe.C.extra('imsak'), 2);
assert.equal(safe.C.timeOf('fajr', fajr), '5:13 ص');
assert.match(safe.link, /round=safe&adj=2_-3_0_0_3_0/);

// A broken value falls back to no minutes, says so, and leaves the link clean.
for (const bad of ['2_0_0', '99_0_0_0_0_0', '']) {
  const broken = page('#c=cairo&adj=' + bad);
  assert.deepEqual({ ...broken.state.adjust }, { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 });
  assert.match(broken.note, /دقائق الاحتياط/);
  assert.doesNotMatch(broken.link, /adj=/);
}

// 4. The night and Duha are measured from the times of the table.
const cairo = CITIES.find(city => city.id === 'cairo');
const o = { y: 2026, m: 12, d: 18, lat: cairo.lat, lng: cairo.lng, tz: E.zoneOffset(cairo.zone, 2026, 12, 18), ...METHODS[cairo.method] };
const today = E.compute(o), base = E.nightTimes(o, today, cairo.zone);
assert.deepEqual(E.nightTimes(o, today, cairo.zone, {}), base);
assert.deepEqual(E.nightTimes(o, today, cairo.zone, { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }), base);
const moved = E.nightTimes(o, today, cairo.zone, { fajr: 2, sunrise: -3, dhuhr: 1, asr: 9, maghrib: 3, isha: 9 });
close(moved.night.sunset, base.night.sunset + 3 / 60);
close(moved.night.dawn, base.night.dawn + 2 / 60);
close(moved.night.duration, base.night.duration - 1 / 60);
close(moved.night.midpoint, base.night.midpoint + 2.5 / 60);
close(moved.night.lastThird, base.night.lastThird + (3 - 2 / 3) / 60);
close(moved.duha.from, base.duha.from - 3 / 60);
close(moved.duha.to, base.duha.to + 1 / 60);
close(moved.duha.duration, base.duha.duration + 4 / 60);

// 5. Calendar events start at the minute the table shows.
const rows = [{ y: 2026, m: 12, d: 18, date: '2026-12-18', tz: 2, t: { fajr, sunrise, maghrib } }];
const starts = (C, role = key => key) => formats.calendar(rows, PRAYERS, { place: 'القاهرة', title: 'مواقيت', description: '', hijri: false,
  minute: (key, hours) => C.tableMinute(role(key), hours) }, 0).text.split('\r\n')
  .filter(line => line.startsWith('DTSTART:')).map(line => line.slice(-7, -3));
assert.deepEqual(starts(plain.C), ['0312', '0446', '1458']);
assert.deepEqual(starts(nearest.C), ['0314', '0443', '1501']);
assert.deepEqual(starts(safe.C), ['0315', '0442', '1502']);
assert.deepEqual(starts(safe.C, key => key === 'fajr' ? 'imsak' : key), ['0314', '0442', '1502']);

console.log(`Added minutes verified for ${cases} times in 58 cities, with the page's link and table helpers.`);
