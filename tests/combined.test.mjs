import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, PRAYERS } = catalog;
const KEYS = PRAYERS.map(([key]) => key);
const close = (a, b, tolerance = 1e-9, note = '') => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b} ${note}`);
const same = (a, b) => { for (const key of KEYS) assert.ok(Object.is(a[key].time, b[key].time), key) };

assert.equal(E.refractionArc(10, 1010), 34);
for (const bad of [[-31, 1010], [51, 1010], [10, 799], [10, 1051], [NaN, 1010], ['10', 1010]]) assert.throws(() => E.refractionArc(...bad), RangeError);

const cairo = { y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, asr: 1, ...METHODS.egypt };
// The reference air changes nothing, and each condition alone gives the result of its own simulator.
same(E.compute({ ...cairo, air: { temperature: 10, pressure: 1010 } }), E.compute(cairo));
const air = { temperature: -5, pressure: 800 }, elevation = 2000;
const edges = E.refractionEdges(cairo, air.temperature, air.pressure);
for (const key of ['sunrise', 'maghrib']) assert.equal(E.compute({ ...cairo, air })[key].time, edges[key].time);
assert.throws(() => E.compute({ ...cairo, air: { temperature: 90, pressure: 1010 } }), RangeError);

// Together they lower the horizon by both amounts, and only sunrise, sunset and what follows sunset move.
const both = E.compute({ ...cairo, air, elevation });
const horizon = -.833 - E.horizonDip(elevation) - (E.refractionArc(air.temperature, air.pressure) - 34) / 60;
for (const key of ['sunrise', 'maghrib']) close(E.sunAt(cairo, both[key].time).alt, horizon, 1e-5);
for (const key of ['fajr', 'dhuhr', 'asr', 'isha']) assert.equal(both[key].time, E.compute(cairo)[key].time);

// The shares add up to the whole difference, and the last step is the experiment itself.
const add = (steps, key) => steps.reduce((sum, step) => sum + step.gaps[key], 0);
let cases = 0, missing = 0;
for (const city of CITIES) for (const m of [3, 6, 9, 12]) {
  const o = { ...city, ...METHODS[city.method], y: 2026, m, d: 21, asr: 1, tz: E.zoneOffset(city.zone, 2026, m, 21) };
  const changes = [{ lat: city.lat * .9 }, { lng: city.lng + 7 }, { m: 10, d: 5 }, { elevation }, { air: { ...air, pressure: 1010 } }, { air },
    { fajr: 0, isha: 0, ishaMin: 0, ramadanMin: 0, ...METHODS.mwl }, { asr: 2 }];
  const steps = E.stepwise(o, changes), base = E.compute(o), final = E.compute(Object.assign({}, o, ...changes));
  same(steps.at(-1).times, final);
  // The order decides the shares, not the total.
  const turned = E.stepwise(o, [...changes].reverse().filter(change => change.air?.pressure !== 1010));
  for (const key of KEYS) {
    const total = E.minuteGap(final[key].time, base[key].time);
    // A prayer missing at either end or in a step on the way has no complete set of shares.
    for (const [order, list] of [['given', steps], ['reversed', turned]]) {
      const sum = add(list, key);
      if (Number.isFinite(sum)) { close(sum, total, 1e-6, `${city.id} ${key} ${order}`); cases++ }
      else { assert.ok(!Number.isFinite(total) || list.some(step => !Number.isFinite(step.times[key].time))); missing++ }
    }
  }
  // A change that cannot reach a prayer has no share in it.
  if (Number.isFinite(final.fajr.time)) assert.equal(steps[3].gaps.fajr, 0);
  assert.equal(steps[7].gaps.dhuhr, 0);
  assert.ok(steps[7].gaps.asr > 0);
}
assert.deepEqual(E.stepwise(cairo, []), []);

// A step without a sunrise leaves its own share and the next one unknown, while the later steps are known again.
const polar = E.stepwise({ ...cairo, m: 6, d: 21 }, [{ lat: 66.4, elevation: 3000 }, { lat: 45 }, { elevation: 0 }]);
assert.ok(Number.isNaN(polar[0].gaps.sunrise) && Number.isNaN(polar[1].gaps.sunrise));
assert.ok(Number.isFinite(polar[2].gaps.sunrise));
console.log(`Combined changes verified: ${cases} totals in 58 cities match the sum of their shares in both orders, and ${missing} are unknown.`);
