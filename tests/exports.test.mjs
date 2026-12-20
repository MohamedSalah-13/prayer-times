import assert from 'node:assert/strict';
import formats from '../js/formats.js';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { PRAYERS, METHODS, CITIES } = catalog;
const { csv, calendar, schedule, headings, grouped } = formats;
const crlf = '\r\n';

assert.equal(csv([['الفجر', 'نص, "عربي"', 'أ\nب'], ['−5', '+10', -1]]),
  '\uFEFF"الفجر","نص, ""عربي""","أ\nب"\r\n"−5","+10","-1"\r\n');
for (const value of ['=1+2', '+CMD', '\t@foo', ' -3+4']) assert.equal(csv([[value]])[2], "'");
assert.ok(!csv([['\u2066+12\u2069']]).includes('\u2066'));

// A table header of two rows becomes one name for each column, and a grouped table gets its group as the first column.
const cell = (text, across = 1, down = 1) => ({ text, across, down });
assert.deepEqual(headings([[cell('Time'), cell('Origin'), cell('Difference')]]), ['Time', 'Origin', 'Difference']);
assert.deepEqual(headings([[cell('Both', 2)]]), ['Both']);
assert.deepEqual(headings([]), []);
assert.deepEqual(headings([
  [cell('Latitude', 1, 2), cell('June', 2), cell('December', 2)],
  [cell('Earliest sunrise'), cell('Latest sunset'), cell('Earliest sunset'), cell('Latest sunrise')],
]), ['Latitude', 'Earliest sunrise June', 'Latest sunset June', 'Earliest sunset December', 'Latest sunrise December']);
const flat = grouped([
  { cells: ['June'], group: true }, { cells: ['No extreme'] },
  { cells: ['December'], group: true }, { cells: ['Earliest sunset', '2 December', '4:55', '19 days before'] },
  { cells: ['Latest sunrise', '10 January', '6:52', '20 days after'] },
], 5);
assert.deepEqual(flat, [
  ['June', 'No extreme', '', '', ''],
  ['December', 'Earliest sunset', '2 December', '4:55', '19 days before'],
  ['December', 'Latest sunrise', '10 January', '6:52', '20 days after'],
]);
assert.deepEqual(grouped([{ cells: ['a', 'b'] }], 2), [['', 'a', 'b']]);
assert.deepEqual(grouped([{ cells: ['Only a heading'], group: true }], 3), []);

function build(cityId, year, rule) {
  const city = CITIES.find(c => c.id === cityId), days = [];
  for (let date = new Date(Date.UTC(year, 0, 1)); date.getUTCFullYear() === year; date.setUTCDate(date.getUTCDate() + 1)) {
    const m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const tz = E.zoneOffset(city.zone, year, m, d);
    const times = E.compute({ ...city, ...METHODS[rule || city.method], y: year, m, d, tz });
    days.push({ m, d, tz, t: Object.fromEntries(PRAYERS.map(([k]) => [k, times[k].time])) });
  }
  return (period, index = 0) => schedule(days, year, period, index, E.hijriDate);
}
const cairo = build('cairo', 2028);
assert.equal(cairo('year').length, 366);
assert.equal(cairo(2).length, 29);
assert.equal(cairo('day', 59)[0].date, '2028-02-29');
assert.equal(cairo('day', 365)[0].date, '2028-12-31');
assert.equal(cairo(12).length, 31);
assert.equal(schedule([], 2028, 'ramadan', 0, null).length, 0);
if (E.hasHijri) {
  const ramadan = build('makkah', 2026)('ramadan');
  assert.ok([29, 30].includes(ramadan.length));
  assert.ok(ramadan.every((row, i) => row.hijri.m === 9 && row.hijri.d === i + 1));
  assert.equal(new Set(build('makkah', 2030)('ramadan').map(row => row.hijri.y)).size, 2);
}

const options = { place: 'القاهرة, مصر; \\ نهر\nاختبار', title: 'تقويم مواقيت الصلاة',
  description: 'بيانات عربية طويلة جدًا ☀️'.repeat(5), hijri: true };
const unfold = body => body.replace(/\r\n /g, '');
const result = calendar(cairo('year'), PRAYERS, options, 0);
assert.equal(result.count, 366 * 6);
assert.ok(result.text.startsWith('BEGIN:VCALENDAR' + crlf));
assert.ok(result.text.endsWith('END:VCALENDAR' + crlf));
assert.ok(result.text.split(crlf).every(s => Buffer.byteLength(s, 'utf8') <= 75));
const lines = unfold(result.text).split(crlf);
assert.ok(lines.includes('LOCATION:القاهرة\\, مصر\\; \\\\ نهر\\nاختبار'));
assert.ok(lines.includes('DTSTAMP:19700101T000000Z'));
assert.ok(lines.some(line => line.includes(options.description)));
assert.equal(new Set(lines.filter(line => line.startsWith('UID:'))).size, result.count);
const eventId = place => unfold(calendar(cairo('day'), PRAYERS, { ...options, place }).text).match(/^UID:.*$/m)[0];
assert.notEqual(eventId('القاهرة'), eventId('الجيزة'));
assert.equal(lines.filter(line => line === 'END:VEVENT').length, result.count);
assert.equal(calendar(cairo(2), PRAYERS.slice(0, 1), options).count, 29);

// Independent conversion of UTC events back to local time across both clock changes.
function verifyLocal(city, rows) {
  const out = calendar(rows, PRAYERS, { ...options, hijri: false, description: '' });
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: city.zone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const values = unfold(out.text).split(crlf).filter(s => s.startsWith('DTSTART:'));
  let i = 0;
  for (const row of rows) for (const [key] of PRAYERS) {
    if (!Number.isFinite(row.t[key])) continue;
    const iso = values[i++].replace(/^DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z');
    const parts = Object.fromEntries(formatter.formatToParts(new Date(iso)).map(p => [p.type, +p.value]));
    const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    assert.equal(wall, Date.UTC(row.y, row.m - 1, row.d, 0, Math.round(row.t[key] * 60)));
  }
  assert.equal(i, out.count);
  assert.equal(values.length, i);
}
for (const id of ['cairo', 'london', 'sydney']) verifyLocal(CITIES.find(c => c.id === id), build(id, 2026)('year'));
const london = build('london', 2026, 'mwl');
assert.equal(calendar(london('day', 171), PRAYERS, options).count, 4);
assert.ok(calendar(london('day', 141), PRAYERS, options).text.includes('DTSTART:20260522T230300Z'));
const nextYear = [{ y: 2028, m: 12, d: 31, date: '2028-12-31', tz: 0, t: { isha: 24.5 } }];
assert.ok(calendar(nextYear, PRAYERS, options).text.includes('DTSTART:20290101T003000Z'));
console.log('CSV, table headers and groups, calendars, leap years, Ramadan, missing times and daylight saving checked offline.');
