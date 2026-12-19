import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS, PRAYERS } = catalog;
const close = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);
const cairo = { y: 2026, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.egypt };

// Apparent minus mean solar time. A fast sundial means an earlier solar transit.
for (const [m, d, minutes] of [[2, 11, -14.2], [6, 21, -1.8], [11, 3, 16.45], [12, 25, 0]]) {
  const p = E.analemmaPoint(2026, m, d, cairo.lng);
  const noon = E.compute({ ...cairo, m, d }).dhuhr;
  close(p.minutes, minutes, .1);
  close(p.apparent, 12 + p.minutes / 60);
  close(E.equationImpact(noon).shift, -minutes * 60, 6);
  close(E.equationImpact(noon).baseline, 12 + cairo.tz - cairo.lng / 15);
}

// Sampling is tied to local mean solar noon. Two opposite date-line
// longitudes sample the same instant on consecutive dates.
assert.deepEqual(E.analemmaPoint(2028, 2, 29, -180), E.analemmaPoint(2028, 3, 1, 180));
for (const y of [1900, 2000, 2026, 2028, 2100, 2200]) {
  const n = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;
  const points = Array.from({ length: n }, (_, i) => E.analemmaPoint(y, 1, i + 1, 0));
  let crossings = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i], next = points[(i + 1) % n];
    assert.ok(Math.abs(p.decl) < 23.5 && Math.abs(p.minutes) < 18);
    assert.ok(Math.abs(p.decl - next.decl) < .5 && Math.abs(p.minutes - next.minutes) < .7);
    if (Math.sign(p.minutes) !== Math.sign(next.minutes)) crossings++;
  }
  assert.equal(crossings, 4);
  const values = points.map(p => p.minutes);
  assert.ok(Math.max(...values) > 16 && Math.min(...values) < -13.5);
}

const london = { ...CITIES.find(c => c.id === 'london'), y: 2026, m: 6, d: 21, tz: 1, ...METHODS.mwl };
assert.equal(E.equationImpact(E.compute(london).fajr), null);
for (const tz of [1, 2, 3]) {
  const result = E.compute({ ...cairo, m: 6, d: 21, tz });
  close(E.equationImpact(result.dhuhr).shift, 108, 1);
  assert.ok(E.equationImpact(result.isha).shift - E.equationImpact(result.fajr).shift > 8);
}

// Removing the equation term alone must leave longitude, offset, hour angle
// and any fixed interval intact. The day-to-day change must also reconcile.
let count = 0, gaps = 0;
for (const city of CITIES) {
  let previous;
  for (let i = 1; i <= 366; i++) {
    const t = new Date(Date.UTC(2028, 0, i)), m = t.getUTCMonth() + 1, d = t.getUTCDate();
    const tz = E.zoneOffset(city.zone, 2028, m, d);
    const o = { ...city, ...METHODS[city.method], y: 2028, m, d, tz };
    const result = E.compute(o);
    const point = E.analemmaPoint(2028, m, d, city.lng);
    const noon = 12 + tz - city.lng / 15;
    close(E.sunAt(o, noon).alt, Math.asin(
      Math.sin(city.lat * Math.PI / 180) * Math.sin(point.decl * Math.PI / 180) +
      Math.cos(city.lat * Math.PI / 180) * Math.cos(point.decl * Math.PI / 180) * Math.cos(point.minutes * Math.PI / 720)
    ) * 180 / Math.PI, 1e-5);
    for (const [key] of PRAYERS) {
      const event = result[key], effect = E.equationImpact(event);
      if (!Number.isFinite(event.time)) {
        assert.equal(effect, null);
        gaps++;
        continue;
      }
      close(effect.baseline, noon + event.sign * event.H / 15 + (event.fixed || 0) / 60);
      close(effect.baseline + effect.shift / 3600, event.time);
      if (event.fixed) close(effect.shift, E.equationImpact(result.maghrib).shift);
      if (previous && Number.isFinite(previous[key].time)) {
        close(effect.shift - E.equationImpact(previous[key]).shift, E.dailyChange(event, previous[key]).eqt);
      }
      count++;
    }
    previous = result;
  }
}
assert.ok(gaps > 0);
console.log(`Analemma checked for ${count} available times and ${gaps} gaps across ${CITIES.length} cities.`);
