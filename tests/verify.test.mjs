import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import E from '../js/engine.js';
import T from '../js/timetable.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, PRAYERS } = catalog;
const KEYS = PRAYERS.map(([key]) => key);
const start = { y: 2026, m: 12, d: 1 };
const dates = table => table.rows.map(row => `${row.y}-${row.m}-${row.d}`);
const read = text => T.parse(text, start).rows[0]?.times.map(time => [time.minute, time.period]);
const order = text => T.parse(text, start).order;
const six = '5:02 6:35 11:44 2:35 4:54 6:17';
assert.deepEqual(T.KEYS, KEYS);

// 1. One line is one day. Times are found whatever separates them.
const mixed = T.parse([
  '1  5:02  6:35  11:44  2:35  4:54  6:17',
  '2\t5:03\t6:36\t11:45\t2:35\t4:54\t6:17',
  '3,05:03,06:37,11:45,14:35,16:54,18:17',
  '"4";"05:04";"06:37";"11:46";"14:36";"16:55";"18:18"',
].join('\r\n'), start);
assert.equal(mixed.columns, 6);
assert.deepEqual(mixed.order, KEYS);
assert.equal(mixed.named, false);
assert.deepEqual(dates(mixed), ['2026-12-1', '2026-12-2', '2026-12-3', '2026-12-4']);
assert.deepEqual(mixed.rows.map(row => row.line), [1, 2, 3, 4]);
// A time from 1:00 to 12:59 with no marker may belong to either half of the day.
assert.deepEqual(mixed.rows[0].times, [302, 395, 704, 155, 294, 377].map(minute => ({ minute, period: 720 })));
assert.deepEqual(read('3,05:03,06:37,11:45,14:35,16:54,18:17'), [[303, 720], [397, 720], [705, 720], [875, 1440], [1014, 1440], [1097, 1440]]);
assert.deepEqual(T.parse('', start), { columns: 0, rows: [], order: [], named: false, skipped: [], ignored: 0, more: 0 });
assert.equal(T.parse(null, start).rows.length, 0);
assert.equal(T.parse(' \n\n\t', start).ignored, 0);

// Morning and evening markers in Arabic and English, Arabic-Indic and Persian digits.
assert.deepEqual(read('5:02 ص 6:35 ص 11:44 ص 2:35 م 4:54 م 6:17 م'), [302, 395, 704, 875, 1014, 1097].map(minute => [minute, 1440]));
assert.deepEqual(read('5:02 صباحًا · 12:10 مساءً · 12:05 ص'), [[302, 1440], [730, 1440], [5, 1440]]);
assert.deepEqual(read('5:02 AM, 6:35am, 11:44 a.m., 2:35 PM, 4:54pm, 12:17 A.M.'), [302, 395, 704, 875, 1014, 17].map(minute => [minute, 1440]));
assert.deepEqual(read('٥:٠٢ ص\t۶:۳۵\t١١:٤٤'), [[302, 1440], [395, 720], [704, 720]]);
assert.deepEqual(read('\u2066٥:٠٢\u2069 \u200F6:35'), [[302, 720], [395, 720]]);
// A word that only starts with the marker's letter is not a marker.
assert.deepEqual(read('5:02 فجر 4:54 مغرب 7:10 pmx'), [[302, 720], [294, 720], [430, 720]]);
// Seconds are dropped. Impossible times are not times.
assert.deepEqual(read('05:02:40 18:17:59'), [[302, 720], [1097, 1440]]);
assert.deepEqual(read('0:05 00:30 12:00 23:59'), [[5, 1440], [30, 1440], [0, 720], [1439, 1440]]);
assert.equal(T.parse('25:10 5:61 24:00 1:2 123:45 5:123', start).columns, 0);
assert.equal(T.parse('25:10 5:61 24:00 1:2 123:45 5:123', start).ignored, 1);
// A dot separates hours from minutes only where no time has a colon.
assert.deepEqual(read('5.02 6.35 11.44 14.35 16.54 18.17'), [[302, 720], [395, 720], [704, 720], [875, 1440], [1014, 1440], [1097, 1440]]);
assert.equal(T.parse(six + ' 21.42', start).columns, 6);
assert.deepEqual(T.parse('القاهرة 30.04 31.24\n' + six, start).skipped, []);
assert.deepEqual(read('1.12.2026 5.02 6.35'), [[302, 720], [395, 720]]);

// 2. Days follow the first day. A full Gregorian date in a line restarts the count from it.
const dated = T.parse([
  '2026-12-30 05:18 06:50 11:57 14:45 17:04 18:27',
  '31/12/2026 05:18 06:50 11:58 14:46 17:05 18:28',
  '05:19 06:51 11:58 14:46 17:05 18:28',
  '12/25/2027 05:19 06:51 11:58 14:46 17:05 18:28',
  '20.6.1448 05:19 06:51 11:58 14:46 17:05 18:28',
  '31/2/2027 05:19 06:51 11:58 14:46 17:05 18:28',
  '20/6/1448 2028-02-28 05:19 06:51 11:58 14:46 17:05 18:28',
  '05:19 06:51 11:58 14:46 17:05 18:28',
  '05:19 06:51 11:58 14:46 17:05 18:28',
].join('\n'), start);
assert.deepEqual(dates(dated), ['2026-12-30', '2026-12-31', '2027-1-1', '2027-12-25', '2027-12-26', '2027-12-27', '2028-2-28', '2028-2-29', '2028-3-1']);
assert.equal(dated.columns, 6);
// A day number alone is not a date.
assert.deepEqual(dates(T.parse('15 ' + six, start)), ['2026-12-1']);
assert.deepEqual(dates(T.parse('2199-12-31 ' + six + '\n2201-01-01 ' + six, start)), ['2199-12-31', '2200-1-1']);

// A line with a different number of times is left out and reported. Inside the table it keeps its day.
const gapped = T.parse(['مواقيت ديسمبر', 'آخر تحديث 10:30', 'day fajr sunrise dhuhr asr maghrib isha',
  '1 ' + six, '2 ' + six, '3 5:03 6:37', '4 ' + six, 'ملاحظة: 5:00 تقريبًا'].join('\n'), start);
assert.deepEqual(dates(gapped), ['2026-12-1', '2026-12-2', '2026-12-4']);
assert.deepEqual(gapped.rows.map(row => row.line), [4, 5, 7]);
assert.deepEqual(gapped.skipped, [{ line: 2, count: 1 }, { line: 6, count: 2 }, { line: 8, count: 1 }]);
assert.equal(gapped.ignored, 2);
assert.equal(gapped.named, true);
// With as many lines of one length as of another, the longer lines are the table.
const tie = T.parse('5:02 11:44 2:35 4:54 6:17\n' + six, start);
assert.equal(tie.columns, 6);
assert.deepEqual(tie.skipped, [{ line: 1, count: 5 }]);
assert.deepEqual(dates(tie), ['2026-12-1']);
const long = T.parse(Array.from({ length: T.LIMIT + 5 }, () => six).join('\n'), start);
assert.equal(long.rows.length, T.LIMIT);
assert.equal(long.more, 5);

// 3. The order of the columns comes from a line of names, or from the number of times in a line.
assert.deepEqual(order('العشاء المغرب العصر الظهر الشروق الفجر\n' + six), [...KEYS].reverse());
assert.deepEqual(order('الفَجْر | الشُّرُوق | الظُّهْر | العَصْر | المَغْرِب | العِشَاء\n' + six), KEYS);
assert.deepEqual(order('Date,Imsak,Fajr,Sunrise,Dhuhr,Asr,Maghrib,Isha\n1,4:52,' + six.replaceAll(' ', ',')), ['', ...KEYS]);
// The Ramadan file of the page itself: names in brackets do not take a column.
const ramadan = T.parse('"الميلادي","الفجر (الإمساك)","المغرب (الإفطار)","مدة الصيام"\n"2026-02-18","5:08 ص","5:47 م","12 س 39 د"', start);
assert.deepEqual(ramadan.order, ['fajr', 'maghrib']);
assert.deepEqual(dates(ramadan), ['2026-2-18']);
for (const title of ['مواقيت الصلاة في المغرب', 'الفجر الفجر الظهر العصر المغرب العشاء', 'fajrx sunrise dhuhr asr maghrib isha', 'Nasr Aisha']) {
  const guessed = T.parse(title + '\n' + six, start);
  assert.equal(guessed.named, false, title);
  assert.deepEqual(guessed.order, KEYS, title);
}
assert.deepEqual(order('5:02 11:44 2:35 4:54 6:17'), ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
assert.deepEqual(order('4:52 ' + six), ['', ...KEYS]);
assert.deepEqual(order('5:02 6:35 11:44'), ['fajr', 'sunrise', 'dhuhr']);
assert.deepEqual(order(six + ' 11:30 12:01'), [...KEYS, '', '']);

// 4. The difference is the pasted time minus the minute of the page, in the half of the day nearest to it.
const at = (minute, period = 1440) => ({ minute, period });
assert.equal(T.gap(at(302), 300), 2);
assert.equal(T.gap(at(298), 300), -2);
assert.equal(T.gap(at(294, 720), 1014), 0);
assert.equal(T.gap(at(297, 720), 1014), 3);
assert.equal(T.gap(at(5), 1437), 8);
assert.equal(T.gap(at(1437), 1445), -8);
assert.equal(T.gap(at(7, 720), 1445), 2);
assert.ok(Object.is(T.gap(at(300), 300), 0));
assert.ok(Number.isNaN(T.gap(at(300), NaN)) && Number.isNaN(T.gap(undefined, 300)));
const compared = T.compare(T.parse('4:52 ' + six, start).rows, ['', ...KEYS], () => ({ fajr: 300, sunrise: 395, dhuhr: 704, asr: 875, maghrib: 1017, isha: NaN }));
assert.deepEqual(compared[0].gaps, { fajr: 2, sunrise: 0, dhuhr: 0, asr: 0, maghrib: -3, isha: NaN });
assert.equal(compared[0].page.maghrib, 1017);

assert.equal(T.summarize([NaN, NaN]), null);
assert.deepEqual(T.summarize([0]), { count: 1, exact: 1, near: 1, min: 0, max: 0, mode: 0, share: 1, steady: true, worst: 0 });
assert.deepEqual(T.summarize([2, 3, 2, NaN, 2, 3]), { count: 5, exact: 0, near: 0, min: 2, max: 3, mode: 2, share: 3, steady: true, worst: 1 });
assert.deepEqual(T.summarize([0, -4, 1, 1, 0]), { count: 5, exact: 2, near: 4, min: -4, max: 1, mode: 0, share: 2, steady: false, worst: 1 });
// A steady difference is cancelled by fixed minutes, added to those already in use.
const advise = (gaps, now = 0) => T.advise(T.summarize(gaps), now, E.ADJUST_LIMIT);
assert.deepEqual(advise([2, 2, 2]), { kind: 'set', minutes: 2 });
assert.deepEqual(advise([2, 2, 3], 3), { kind: 'set', minutes: 5 });
assert.deepEqual(advise([-2, -2, -2], 2), { kind: 'set', minutes: 0 });
assert.deepEqual(advise([0, 1, 1]), { kind: 'set', minutes: 1 });
// A minute of difference on some days beside many exact days is rounding, not added minutes.
assert.deepEqual(advise([0, 0, 1, 1, 1]), { kind: 'fine' });
assert.deepEqual(advise([0, 0, 1]), { kind: 'fine' });
assert.deepEqual(advise([-1, 0, 2]), { kind: 'varies' });
assert.deepEqual(advise([60, 60, 61]), { kind: 'far' });
assert.deepEqual(advise([-31, 0]), { kind: 'far' });
assert.deepEqual(advise([20, 20], 15), { kind: 'over' });

// 5. Every day of 2026 in every city, written in four ways, reads back as the minute it was written from.
const pad = n => String(n).padStart(2, '0');
const notations = [
  t => E.clock(t),
  t => Number.isFinite(t) ? E.clock(t, 60, true).slice(0, -2) : '—',
  t => Number.isFinite(t) ? pad(Math.floor(E.wholeMinutes(t) / 60) % 24) + ':' + pad(E.wholeMinutes(t) % 60) : '--:--',
  t => E.clock(t).replace(/\d/g, digit => String.fromCharCode(0x660 + +digit)),
];
let lines = 0, left = 0;
for (const city of CITIES) {
  const days = [];
  for (let date = new Date(Date.UTC(2026, 0, 1)); date.getUTCFullYear() === 2026; date.setUTCDate(date.getUTCDate() + 1)) {
    const m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const times = E.compute({ ...city, ...METHODS[city.method], y: 2026, m, d, tz: E.zoneOffset(city.zone, 2026, m, d) });
    days.push({ m, d, t: Object.fromEntries(KEYS.map(key => [key, times[key].time])) });
  }
  const whole = days.filter(day => KEYS.every(key => Number.isFinite(day.t[key]))).length;
  for (const [n, write] of notations.entries()) {
    // The first notation carries its date. The others count days from the first line.
    const text = days.map(day => (n ? day.d : `${day.d}/${day.m}/2026`) + (n % 2 ? '\t' : ' , ') + KEYS.map(key => write(day.t[key])).join(n % 2 ? '\t' : ' , ')).join('\n');
    const table = T.parse(text, { y: 2026, m: 1, d: 1 }), where = `${city.id}, notation ${n}`;
    assert.equal(table.columns, 6, where);
    assert.equal(table.rows.length, whole, where);
    assert.equal(table.skipped.length, days.length - whole, where);
    const result = T.compare(table.rows, table.order, row => Object.fromEntries(KEYS.map(key => [key, E.wholeMinutes(days[row.line - 1].t[key])])));
    for (const row of result) {
      const day = days[row.line - 1];
      assert.deepEqual([row.y, row.m, row.d], [2026, day.m, day.d], `${where}: wrong day for line ${row.line}`);
      for (const key of KEYS) assert.equal(row.gaps[key], 0, `${where} on ${day.m}/${day.d}: ${key}`);
    }
    lines += table.rows.length;
    left += table.skipped.length;
  }
}

// 6. With the page's own modules: a timetable written with other settings shows their difference.
const source = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
function page(hash) {
  const nodes = {};
  const context = createContext({
    URLSearchParams, location: { hash }, history: { replaceState() {} },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
  });
  for (const name of ['engine', 'catalog', 'ui', 'storage', 'state', 'calculations']) new Script(source(name), { filename: name + '.js' }).runInContext(context);
  return new Script('PrayerCalculations').runInContext(context);
}
const plain = page('#c=cairo&d=2026-12-18');
const official = page('#c=cairo&d=2026-12-18&round=safe&adj=2_-3_0_0_3_0');
// Days of the selected year come from the year already computed, and other days are computed for the same place and method.
assert.equal(plain.timesOn(2026, 12, 18), plain.year().days[351].t);
assert.equal(plain.timesOn(2026, 1, 1), plain.year().days[0].t);
const cairo = CITIES.find(city => city.id === 'cairo');
const later = E.compute({ y: 2027, m: 1, d: 2, lat: cairo.lat, lng: cairo.lng, tz: E.zoneOffset(cairo.zone, 2027, 1, 2), asr: 1, ...METHODS.egypt });
for (const key of KEYS) assert.equal(plain.timesOn(2027, 1, 2)[key], later[key].time);

// Twenty-two days across the end of the year, as the official page shows them.
const span = Array.from({ length: 22 }, (_, i) => new Date(Date.UTC(2026, 11, 20 + i)))
  .map(date => ({ y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() }));
const pasted = T.parse('اليوم\tالفجر\tالشروق\tالظهر\tالعصر\tالمغرب\tالعشاء\n'
  + span.map(({ y, m, d }) => [d, ...KEYS.map(key => official.tableTime(key, official.timesOn(y, m, d)[key]))].join('\t')).join('\n'), span[0]);
assert.equal(pasted.named, true);
assert.equal(pasted.ignored, 1);
assert.deepEqual(dates(pasted), span.map(({ y, m, d }) => `${y}-${m}-${d}`));
const stats = C => {
  const days = T.compare(pasted.rows, pasted.order, row => Object.fromEntries(KEYS.map(key => [key, C.tableMinute(key, C.timesOn(row.y, row.m, row.d)[key])])));
  return KEYS.map(key => T.summarize(days.map(day => day.gaps[key])));
};
assert.ok(stats(official).every(s => s.count === 22 && s.exact === 22 && s.min === 0 && s.max === 0));
// The same rounding without the minutes: each difference is exactly the minutes of the official page.
const rounded = stats(page('#c=cairo&d=2026-12-18&round=safe'));
assert.deepEqual(rounded.map(s => [s.min, s.max, s.mode, s.share]), [2, -3, 0, 0, 3, 0].map(minutes => [minutes, minutes, minutes, 22]));
const advice = rounded.map(s => T.advise(s, 0, E.ADJUST_LIMIT));
assert.deepEqual(advice.map(a => a.kind), ['set', 'set', 'fine', 'fine', 'set', 'fine']);
const minutes = Object.fromEntries(KEYS.map((key, i) => [key, advice[i].minutes || 0]));
assert.equal(E.adjustText(minutes), '2_-3_0_0_3_0');
assert.ok(stats(page('#c=cairo&d=2026-12-18&round=safe&adj=' + E.adjustText(minutes))).every(s => s.exact === 22));
// The nearest minute against precautionary rounding: steady, but a minute apart on some days.
const nearest = stats(plain);
for (const [i, base] of [2, -4, 0, 0, 3, 0].entries()) {
  assert.ok(nearest[i].steady && nearest[i].min >= base && nearest[i].max <= base + 1, KEYS[i]);
}
assert.ok(nearest.some(s => s.min !== s.max));

console.log(`Pasted timetables verified: ${lines} lines read in ${CITIES.length} cities and four notations, ${left} incomplete lines left out, and the page's table helpers.`);
