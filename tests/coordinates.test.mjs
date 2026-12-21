import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS, PRAYERS } = catalog;
const cairo = { ...CITIES.find(c => c.id === 'cairo'), ...METHODS.egypt, y: 2026, m: 12, d: 18, tz: 2 };
const original = E.compute(cairo);
const north = E.locationTimes(cairo, cairo.lat + 10, cairo.lng);
const diff = (a, b, k) => E.minuteGap(a[k].time, b[k].time);
assert.equal(diff(north, original, 'dhuhr'), 0);
assert.equal(diff(north, original, 'sunrise').toFixed(1), '26.6');
assert.equal(diff(north, original, 'maghrib').toFixed(1), '-26.6');
const summer = { ...cairo, m: 6, d: 21, tz: 3 };
const summerNorth = E.locationTimes(summer, summer.lat + 10, summer.lng);
assert.ok(diff(summerNorth, E.compute(summer), 'sunrise') < 0);
assert.ok(diff(summerNorth, E.compute(summer), 'maghrib') > 0);
assert.ok(Number.isNaN(E.locationTimes(summer, 60, summer.lng).fajr.time));
assert.ok(Number.isNaN(E.locationTimes(summer, 66, summer.lng).maghrib.time));
assert.ok(Number.isFinite(E.locationTimes(cairo, 89, cairo.lng).dhuhr.time));
for (const [lat, lng] of [[89.01, 0], [-90, 0], [0, 181], [0, -181], [NaN, 0], [0, Infinity]]) {
  assert.throws(() => E.locationTimes(cairo, lat, lng), RangeError);
}

// Crossing the date line by one degree must shift noon by about four minutes, not a day.
for (const [from, to, shift] of [[179.5, -179.5, 1], [-179.5, 179.5, -1], [-180, 180, 0], [180, -180, 0]]) {
  const o = { ...cairo, lng: from, tz: Math.sign(from) * 12 };
  assert.equal(E.longitudeShift(from, to), shift);
  assert.ok(Math.abs(diff(E.locationTimes(o, o.lat, to), E.compute(o), 'dhuhr') + 4 * shift) < .01);
}

let cases = 0;
for (const c of CITIES) {
  for (const [m, d] of [[2, 29], [6, 21], [9, 22], [12, 21]]) {
    const o = Object.freeze({ ...c, ...METHODS[c.method], asr: 2, y: 2028, m, d, tz: E.zoneOffset(c.zone, 2028, m, d) });
    const base = E.compute(o);
    for (const [lat, lng] of [[c.lat, c.lng], [0, c.lng], [c.lat, c.lng + 1], [c.lat, c.lng - 1], [-c.lat, c.lng + 5]]) {
      const result = E.locationTimes(o, lat, lng);
      const expected = E.compute({ ...o, lat, lng });
      for (const [k] of PRAYERS) assert.equal(result[k].time, expected[k].time, `${c.id} ${m}/${d} ${k}`);
      assert.ok(Math.abs(diff(result, base, 'dhuhr') + (lng - c.lng) * 4) < .02);
      cases++;
    }
  }
}
const fixed = { ...cairo, ...METHODS.makkah, m: 3, d: 1 };
const test = E.locationTimes(fixed, -12.5, 40);
assert.equal(test.isha.fixed, E.hasHijri ? 120 : 90);
assert.ok(Math.abs(diff(test, E.compute(fixed), 'isha') - diff(test, E.compute(fixed), 'maghrib')) < 1e-8);
console.log(`Coordinate simulations verified: ${cases} cases across ${CITIES.length} cities.`);
