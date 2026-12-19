import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;

function close(a, b, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);
}

assert.equal(E.horizonDip(0), 0);
for (const invalid of [-1, NaN, Infinity, '100']) assert.throws(() => E.horizonDip(invalid), RangeError);
// Independent right-triangle check using the distance to the tangent point.
for (const h of [1, 100, 1000, 3000, 9000]) {
  const distance = Math.sqrt(h * (2 * 6371000 + h));
  close(E.horizonDip(h), Math.atan(distance / 6371000) * 180 / Math.PI);
}

const cairo = { y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.egypt };
const high = E.compute({ ...cairo, elevation: 1000 });
assert.equal(E.clock(high.sunrise.time, 1), '6:39:51 ص');
assert.equal(E.clock(high.maghrib.time, 1), '5:03:18 م');
assert.deepEqual(E.compute(cairo), E.compute({ ...cairo, elevation: 0 }));

// A fixed interval follows sunset, including the optional Ramadan extension.
for (const m of [1, 3]) {
  const o = { ...cairo, ...METHODS.makkah, m, d: 1 };
  const sea = E.compute(o), hill = E.compute({ ...o, elevation: 1200 });
  assert.equal(hill.isha.fixed, m === 3 && E.hasHijri ? 120 : 90);
  close(hill.isha.time - sea.isha.time, hill.maghrib.time - sea.maghrib.time);
}

let count = 0;
for (const city of CITIES) {
  for (let m = 1; m <= 12; m++) {
    const o = { ...city, ...METHODS[city.method], y: 2028, m, d: m === 2 ? 29 : 21,
      tz: E.zoneOffset(city.zone, 2028, m, m === 2 ? 29 : 21), asr: m % 2 + 1 };
    const sea = E.compute(o);
    let prev = sea;
    for (const elevation of [1, 100, 1000, 3000, 9000]) {
      const result = E.compute({ ...o, elevation });
      const edges = E.elevationEdges(o, elevation);
      for (const key of ['sunrise', 'maghrib']) {
        const { time, sign } = result[key];
        assert.equal(time, edges[key].time);
        if (!Number.isFinite(time)) continue;
        assert.ok((time - prev[key].time) * sign > 0);
        close(E.sunAt(o, time).alt, -.833 - E.horizonDip(elevation), 1e-5);
      }
      for (const key of ['fajr', 'dhuhr', 'asr']) assert.deepEqual(result[key], sea[key]);
      if (!o.ishaMin) assert.deepEqual(result.isha, sea.isha);
      prev = result;
      count++;
    }
  }
}

// Near the Arctic Circle the sea-level Sun can set while the higher observer
// still sees it all night. A brief crossing on June 30 must not be lost.
const north = { ...cairo, ...METHODS.makkah, lat: 63, lng: 25, m: 6, d: 21 };
assert.ok(Number.isFinite(E.compute(north).maghrib.time));
const midnightSun = E.compute({ ...north, elevation: 9000 });
for (const key of ['sunrise', 'maghrib', 'isha']) assert.ok(Number.isNaN(midnightSun[key].time));
const late = { ...north, d: 30, elevation: 9000 };
const sunset = E.compute(late).maghrib;
assert.ok(sunset.time > 24);
close(E.sunAt(late, sunset.time).alt, sunset.alt, 1e-5);

// Verify reachability throughout a leap year in both hemispheres.
for (const lat of [-66, 66]) for (let d = 1; d <= 366; d++) {
  const o = { ...north, lat, y: 2028, m: 1, d };
  const sea = E.compute(o);
  for (const morning of [true, false]) {
    const view = E.twilightWindow(o, sea, morning);
    for (const height of [0, 1000, 9000]) {
      const edge = E.elevationEdges(o, height)[morning ? 'sunrise' : 'maghrib'];
      const target = view.crossing(.833 + E.horizonDip(height));
      if (Number.isNaN(target)) assert.ok(Number.isNaN(edge.time));
      else close(edge.time, target, 1 / 3600);
    }
  }
}
console.log(`Elevation verified for ${count} cases across ${CITIES.length} cities and a leap year at both latitude limits.`);
