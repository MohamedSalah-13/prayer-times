import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;

function calculate(id, y, m, d, rule) {
  const { lat, lng, zone, method } = CITIES.find(city => city.id === id);
  const o = { y, m, d, lat, lng, tz: E.zoneOffset(zone, y, m, d), ...(rule || METHODS[method]) };
  const today = E.compute(o);
  return { ...E.nightTimes(o, today, zone), today, o, zone };
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

// Fractional hours retain the day and the seconds until display.
const cairo = calculate('cairo', 2026, 12, 18);
const { night, duha } = cairo;
assert.equal(E.clock(night.midpoint, 1), '11:05:27 م');
assert.equal(E.clock(night.lastThird, 1), '1:07:55 ص (اليوم التالي)');
assert.equal(E.clock(duha.from), '7:00 ص');
assert.equal(E.clock(duha.to), '11:37 ص');
const custom = calculate('cairo', 2026, 12, 18, { fajr: 15, isha: 18 });
assert.ok(custom.night.lastThird > night.lastThird);
assert.deepEqual(custom.duha, duha);
assert.deepEqual(calculate('cairo', 2026, 12, 18, { fajr: 19.5, ishaMin: 90 }).night, night);

// Check the next civil date independently, including the outer limits of the picker.
for (const [y, m, d, nextY, nextM, nextD] of [
  [1900, 1, 1, 1900, 1, 2], [2028, 2, 28, 2028, 2, 29], [2028, 2, 29, 2028, 3, 1],
  [2026, 12, 31, 2027, 1, 1], [2200, 12, 31, 2201, 1, 1],
]) {
  const { night } = calculate('makkah', y, m, d);
  close(night.dawn, 24 + calculate('makkah', nextY, nextM, nextD).today.fajr.time);
}

// Egypt changes at local midnight. London's clock changes later in the night.
// In October, London's last third starts at the first 01:49, before 01:00 UTC.
for (const [id, m, d, shift, midShift, thirdShift] of [
  ['cairo', 4, 23, 1, 0, 1], ['cairo', 10, 29, -1, 0, -1],
  ['london', 3, 28, 1, 0, 0], ['london', 10, 24, -1, 0, 0],
]) {
  const n = calculate(id, 2026, m, d).night;
  assert.equal(n.clockShift, shift);
  close(n.duration, n.dawn - n.sunset - shift);
  close(n.midpoint, n.sunset + n.duration / 2 + midShift);
  close(n.lastThird, n.sunset + n.duration * 2 / 3 + thirdShift);
}

const summer = calculate('london', 2026, 6, 21, METHODS.mwl);
assert.ok(Number.isNaN(summer.night.lastThird) && summer.duha);
const north = { ...summer.o, lat: 66 };
const polar = E.nightTimes(north, E.compute(north), summer.zone);
assert.ok(Number.isNaN(polar.night.midpoint));
assert.equal(polar.duha, null);
const shortDay = { ...cairo.today, sunrise: { time: cairo.today.dhuhr.time - 0.4 } };
assert.equal(E.nightTimes(cairo.o, shortDay, cairo.zone).duha, null);

// Each night must end at the next day's Fajr, including the first and last
// nights without astronomical dawn in cities at high latitudes.
let count = 0;
for (const { id } of CITIES) {
  let current = calculate(id, 2026, 1, 1);
  for (let i = 1; i <= 365; i++) {
    const date = new Date(Date.UTC(2026, 0, i + 1));
    const next = calculate(id, date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    const { night: n, duha: u, today } = current;
    const dawn = next.today.fajr.time;
    const valid = Number.isFinite(today.maghrib.time) && Number.isFinite(dawn);
    assert.equal(Number.isFinite(n.midpoint), valid);
    assert.equal(Number.isFinite(n.lastThird), valid);
    if (valid) {
      close(n.sunset, today.maghrib.time);
      close(n.dawn, 24 + dawn);
      close(n.duration, n.dawn - n.sunset - n.clockShift);
      if (!n.clockShift) {
        close(n.midpoint, (n.sunset + n.dawn) / 2);
        close(n.lastThird, n.dawn - n.duration / 3);
      }
    }
    close(u.from, today.sunrise.time + .25);
    close(u.to, today.dhuhr.time - .25);
    close(u.duration, u.to - u.from);
    current = next;
    count++;
  }
}
console.log(`Night and Duha checked for ${count} city-days, plus clock changes and calendar boundaries.`);
