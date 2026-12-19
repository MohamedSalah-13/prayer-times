import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS } = catalog;
const cairo = { y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.egypt };
const keys = ['sunrise', 'maghrib'];
const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
for (const [t, p] of [[-31, 1010], [51, 1010], [NaN, 1010], [10, Infinity], [10, 799], [10, 1051], [10, '1010']]) {
  assert.throws(() => E.refractionEdges(cairo, t, p), RangeError);
}
const sample = E.refractionEdges(cairo, 35, 990);
close(sample.arcmin, 30.62, .005);
close(sample.sunrise.alt, -.777, .0005);
assert.equal(E.clock(sample.sunrise.time, 1), '6:45:23 ص');
assert.equal(E.clock(sample.maghrib.time, 1), '4:57:46 م');
close(E.refractionEdges(cairo, 10, 909).arcmin, 30.6);
close(E.refractionEdges(cairo, 27, 1010).arcmin, 34 * 283 / 300);

let count = 0;
for (const city of CITIES) for (let m = 1; m <= 12; m++) {
  const d = m === 2 ? 29 : 21;
  const o = { ...city, ...METHODS[city.method], y: 2028, m, d, tz: E.zoneOffset(city.zone, 2028, m, d) };
  const base = E.compute(o);
  const reference = E.refractionEdges(o, 10, 1010);
  assert.equal(reference.arcmin, 34);
  for (const k of keys) assert.deepEqual(reference[k], base[k]);
  for (const [t, p, direction] of [[-30, 1010, 1], [50, 1010, -1], [10, 800, -1], [10, 1050, 1],
    [-30, 1050, 1], [50, 800, -1]]) {
    const result = E.refractionEdges(o, t, p);
    for (const k of keys) {
      const { time, sign } = result[k];
      assert.ok(sign * (time - base[k].time) * direction > 0);
      // Recover the upper limb's apparent altitude independently from solar position.
      close(E.sunAt(o, time).alt + (16 + result.arcmin) / 60, 0, .00035);
    }
    count++;
  }
  assert.deepEqual(E.compute(o), base);
}

// Check disappearance, reappearance and crossings after midnight near both polar circles.
let gaps = 0, changed = 0, late = 0;
for (const lat of [-66, 66]) for (let d = 1; d <= 366; d++) {
  const o = { ...cairo, lat, lng: 25, y: 2028, m: 1, d };
  const base = E.compute(o);
  const views = keys.map(k => E.twilightWindow(o, base, k === 'sunrise'));
  for (const [t, p] of [[-30, 1050], [50, 800], [10, 1010]]) {
    const result = E.refractionEdges(o, t, p);
    for (const [i, k] of keys.entries()) {
      const expected = views[i].crossing(.833 + (result.arcmin - 34) / 60);
      const actual = result[k].time;
      if (Number.isFinite(actual) !== Number.isFinite(base[k].time)) changed++;
      if (actual > 24) late++;
      if (Number.isFinite(expected)) close(actual, expected, 1 / 3600);
      else { assert.ok(Number.isNaN(actual)); gaps++ }
    }
  }
}
assert.ok(gaps && changed && late);
console.log(`Refraction verified for ${count} cases in ${CITIES.length} cities, ${gaps} missing edges and ${changed} changes in availability.`);
