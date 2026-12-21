import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
import land from '../js/land.js';
const { CITIES, METHODS } = catalog;
const wrap = lng => ((lng + 180) % 360 + 360) % 360 - 180;

// 1. The Sun stands overhead at the subsolar point, and sinks by one degree for each degree away from it.
let moments = 0;
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 864e5 * 3 + 5e6) {
  const { lat, lng } = E.subsolar(t), date = new Date(t);
  assert.ok(Math.abs(lat) < 23.45 && lng >= -180 && lng < 180);
  const o = { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate(), tz: 0 };
  const hours = (t - Date.UTC(o.y, o.m - 1, o.d)) / 36e5;
  assert.ok(E.sunAt({ ...o, lat, lng }, hours).alt > 89.99);
  assert.ok(Math.abs(E.sunAt({ ...o, lat: lat + 40, lng }, hours).alt - 50) < .01);
  moments++;
}

// 2. The period of a point agrees with the times the page computes for it.
const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
let samples = 0;
for (const city of CITIES) for (const id of ['egypt', 'makkah', 'france', city.method]) for (const m of [1, 4, 6, 10, 12]) for (const asr of [1, 2]) {
  const rule = METHODS[id], o = { ...city, ...rule, ramadanMin: 0, asr, y: 2026, m, d: 20, tz: E.zoneOffset(city.zone, 2026, m, 20) };
  const times = E.compute(o), midnight = Date.UTC(2026, m - 1, 20) - o.tz * 36e5;
  const read = hours => {
    const { lat, lng } = E.subsolar(midnight + hours * 36e5);
    return E.sunPeriod(city.lat, lat, wrap(city.lng - lng), rule, asr);
  };
  for (const [i, key] of order.entries()) {
    const from = times[key].time, to = key === 'isha' ? Math.min(from + 1, times.dhuhr.time + 12) : times[order[i + 1]].time;
    // On short nights the evening ends at the middle of the night, so its period can be brief.
    if (!Number.isFinite(from) || !(to - from > .05)) continue;
    for (const hours of [from + .02, (from + to) / 2, to - .02]) {
      assert.equal(read(hours), key, `${city.id} ${id} month ${m} asr ${asr} at ${hours}`);
      samples++;
    }
  }
  if (Number.isFinite(times.fajr.time)) assert.equal(read(times.fajr.time - .02), 'isha');
}

// 3. The runs of one latitude cover the whole circle once, and each point falls in the run of its own period.
let runs = 0;
for (const rule of [METHODS.egypt, METHODS.makkah]) for (const decl of [-23.44, -10, 0, 15, 23.44]) for (let lat = -60; lat <= 78; lat += 6) {
  const list = E.periodRuns(lat, decl, rule, 1);
  assert.equal(list[0].from, -180);
  assert.equal(list.at(-1).to, 180);
  for (const [i, run] of list.entries()) {
    assert.ok(run.to > run.from);
    if (i) assert.ok(run.from === list[i - 1].to && run.kind !== list[i - 1].kind);
    assert.equal(E.sunPeriod(lat, decl, (run.from + run.to) / 2, rule, 1), run.kind);
    runs++;
  }
}
// Under the midnight Sun there is no night, and in the polar night no day.
const kinds = (lat, decl) => [...new Set(E.periodRuns(lat, decl, METHODS.egypt, 1).map(run => run.kind))].sort();
assert.deepEqual(kinds(75, 23.44), ['asr', 'dhuhr', 'sunrise']);
assert.deepEqual(kinds(75, -23.44), ['fajr', 'isha', 'maghrib']);

// 4. The hand-drawn land: valid rings, every known city on or beside it, and open sea where it should be.
const ring = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
for (const shape of [...land.coasts, ...land.lakes]) {
  assert.ok(shape.length >= 6 && shape.length % 2 === 0);
  for (const [lng, lat] of ring(shape)) assert.ok(Math.abs(lng) <= 180 && Math.abs(lat) <= 84);
}
const inside = (points, x, y) => points.reduce((odd, [ax, ay], i) => {
  const [bx, by] = points[(i + 1) % points.length];
  return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !odd : odd;
}, false);
const away = (points, x, y) => Math.min(...points.map(([ax, ay], i) => {
  const [bx, by] = points[(i + 1) % points.length], dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + t * dx - x, ay + t * dy - y);
}));
const coasts = land.coasts.map(ring), dry = (lng, lat) => coasts.some(points => inside(points, lng, lat));
for (const { id, lat, lng } of CITIES) assert.ok(dry(lng, lat) || Math.min(...coasts.map(points => away(points, lng, lat))) < 1, `${id} is far from the drawn land`);
for (const [lng, lat] of [[-30, 0], [-140, 0], [80, -30], [-40, 40], [160, 30], [18, 35], [38, 20], [51.5, 27], [-90, 25], [90, 12], [5, 40]]) assert.ok(!dry(lng, lat), `${lng}, ${lat} should be sea`);
for (const [lng, lat] of [[25, 25], [100, 60], [-100, 45], [-60, -10], [135, -25], [47, -19], [138, 36], [-42, 72], [170.5, -44.5]]) assert.ok(dry(lng, lat), `${lng}, ${lat} should be land`);
assert.ok(inside(ring(land.lakes[0]), 51, 42));
// Known distances: Cairo to Makkah about 1290 km, London to New York about 5570 km.
const at = id => CITIES.find(city => city.id === id), far = (a, b) => E.arcDistance(at(a).lat, at(a).lng, at(b).lat, at(b).lng);
assert.ok(Math.abs(far('cairo', 'makkah') - 1290) < 15 && Math.abs(far('london', 'newyork') - 5570) < 15);
console.log(`World map verified: ${moments} subsolar points, ${samples} periods in 58 cities, ${runs} runs of latitude and ${coasts.length} coasts.`);
