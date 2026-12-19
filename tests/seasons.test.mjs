import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS, PRAYERS } = catalog;
const close = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} differs from ${b}`);
const date = (year, index) => new Date(Date.UTC(year, 0, index + 1));

// US Naval Observatory, Earth's Seasons, Universal Time. The short solar
// formula is approximate. Reference values are stored for offline checks.
// https://aa.usno.navy.mil/data/Earth_Seasons
for (const [year, reference] of [
  [2024, ['03-20T03:06', '06-20T20:51', '09-22T12:44', '12-21T09:20']],
  [2026, ['03-20T14:46', '06-21T08:24', '09-23T00:05', '12-21T20:50']],
]) {
  for (const { quarter, instant } of E.seasonEvents(year, 'UTC')) {
    close(instant, Date.parse(`${year}-${reference[quarter]}:00Z`), 20 * 60000);
  }
}
assert.deepEqual(E.seasonEvents(2026, 'Africa/Cairo').map(e => e.index), [78, 171, 265, 354]);
assert.deepEqual(E.seasonEvents(2026, 'Australia/Sydney').map(e => e.index), [79, 171, 265, 355]);
assert.deepEqual(E.seasonEvents(2026, 'Pacific/Honolulu').map(e => e.index), [78, 170, 264, 354]);

for (const y of [1900, 2000, 2026, 2028, 2100, 2200]) {
  const events = E.seasonEvents(y, 'Pacific/Kiritimati');
  for (const { quarter, instant, index } of events) {
    const d = date(y, index), local = E.localDate('Pacific/Kiritimati', new Date(instant));
    assert.deepEqual(local, { y, m: d.getUTCMonth() + 1, d: d.getUTCDate() });
    assert.equal(local.m, 3 * (quarter + 1));
    const p = E.sun(instant / 864e5 + 2440587.5);
    close((p.longitude - quarter * 90 + 540) % 360 - 180, 0, 1e-6);
    close(p.decl, [0, p.obliquity, 0, -p.obliquity][quarter], 1e-5);
  }
}

function sample(city, y, index, events) {
  const civil = date(y, index), m = civil.getUTCMonth() + 1, d = civil.getUTCDate();
  const tz = E.zoneOffset(city.zone, y, m, d);
  const o = { ...city, ...METHODS[city.method], y, m, d, tz };
  const r = E.compute(o);
  const t = Object.fromEntries(PRAYERS.map(([key]) => [key, r[key].time]));
  const p = E.seasonDay(y, city.lat, { m, d, tz, t }, index, events);
  close(p.decl, r.dhuhr.decl, 1e-6);
  close(p.noonAltitude, E.sunAt(o, t.dhuhr).alt, 1e-5);
  assert.equal(p.south, (p.north + 2) % 4);
  assert.equal(p.daylight, t.maghrib - t.sunrise);
  return p;
}

let count = 0;
for (const city of CITIES) {
  const events = E.seasonEvents(2028, city.zone);
  for (const { quarter, index } of events) {
    assert.equal(sample(city, 2028, index - 1, events).north, (quarter + 3) % 4);
    assert.equal(sample(city, 2028, index, events).north, quarter);
  }
  let last;
  for (let i = 0; i < 366; i++) {
    const p = sample(city, 2028, i, events);
    if (last) {
      const advance = (p.longitude - last.longitude + 360) % 360;
      assert.ok(advance > .85 && advance < 1.15);
    }
    last = p;
    count++;
  }
}

for (const lat of [-45, 0, 45, 66]) {
  const city = { lat, lng: 0, zone: 'UTC', method: 'mwl' };
  const events = E.seasonEvents(2026, city.zone);
  const june = sample(city, 2026, events[1].index, events);
  const december = sample(city, 2026, events[3].index, events);
  if (lat === 66) assert.ok(Number.isNaN(june.daylight));
  else if (!lat) close(june.daylight, december.daylight, .03);
  else assert.equal(june.daylight > december.daylight, lat > 0);
}
console.log(`Season events, hemisphere changes and solar positions verified for ${count} city-days.`);
