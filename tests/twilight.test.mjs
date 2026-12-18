import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS } = catalog;
let windows = 0, missing = 0;
function verify(o) {
  const times = E.compute(o);
  for (const morning of [true, false]) {
    const view = E.twilightWindow(o, times, morning);
    const { start, end, events, low } = view;
    const context = `${o.id} ${o.m}/${o.d} ${morning ? 'AM' : 'PM'}`;
    assert.ok(Number.isFinite(start) && Number.isFinite(end) && start < end, context);
    assert.deepEqual(events.map(e => e.angle), [0, 6, 12, 18]);
    for (const key of morning ? ['fajr', 'sunrise'] : ['maghrib', 'isha']) {
      const t = times[key].time;
      if (Number.isFinite(t)) assert.ok(t >= start && t <= end, `${context} misses ${key}`);
    }
    let previous = times.dhuhr.time;
    for (const angle of [0, 0.833, 6, 12, 15.4, 18, 19.5, 22]) {
      const time = view.crossing(angle);
      if (low > -angle) {
        assert.ok(Number.isNaN(time), `${context} unreachable ${angle}°`);
        missing++;
        continue;
      }
      assert.ok(time >= start && time <= end, `${context} range ${angle}°`);
      assert.ok(morning ? time < previous : time > previous, `${context} order ${angle}°`);
      assert.ok(Math.abs(E.sunAt(o, time).alt + angle) < 0.00001, `${context} altitude ${angle}°`);
      previous = time;
    }
    windows++;
  }
}
for (const city of CITIES) {
  for (let m = 1; m <= 12; m++) {
    verify({ ...city, ...METHODS[city.method], y: 2026, m, d: 21, tz: E.zoneOffset(city.zone, 2026, m, 21) });
  }
}
for (const lat of [-66, 66]) for (const m of [6, 12]) {
  verify({ id: 'latitude limit', lat, lng: 25, tz: 2, y: 2026, m, d: 21, ...METHODS.makkah });
}
const london = { ...CITIES.find(c => c.id === 'london'), ...METHODS.mwl, y: 2026, m: 6, d: 21, tz: 1 };
const summer = E.twilightWindow(london, E.compute(london), true);
assert.ok(Number.isFinite(summer.crossing(12)) && Number.isNaN(summer.crossing(18)));
const spring = { ...london, m: 5, d: 22 };
const late = E.compute(spring);
assert.ok(late.isha.time > 24 && E.twilightWindow(spring, late, false).end >= late.isha.time);
const makkah = { ...CITIES.find(c => c.id === 'makkah'), ...METHODS.makkah, y: 2026, m: 3, d: 1, tz: 3 };
const fixed = E.compute(makkah);
assert.equal(fixed.isha.fixed, E.hasHijri ? 120 : 90);
assert.ok(E.twilightWindow(makkah, fixed, false).end >= fixed.isha.time);
console.log(`Twilight checks passed for ${windows} morning and evening windows, including ${missing} unreachable angles.`);
