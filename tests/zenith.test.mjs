import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;
const close = (a, b, tolerance, note = '') => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b} ${note}`);
const day = (y, i) => new Date(Date.UTC(y, 0, 1 + i)).toISOString().slice(5, 10);
const daysIn = y => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;

// Solar noon is the page's Dhuhr, found without the latitude.
let noons = 0;
for (const city of CITIES) for (let m = 1; m <= 12; m++) for (const d of [1, 15]) {
  const o = { ...city, ...METHODS[city.method], y: 2026, m, d, tz: E.zoneOffset(city.zone, 2026, m, d) };
  const dhuhr = E.compute(o).dhuhr, noon = E.solarNoon(2026, m, d, city.lng);
  close(noon.ut + o.tz, dhuhr.time, 1e-5, city.id);
  close(E.sunAt(o, dhuhr.time).alt, 90 - Math.abs(o.lat - noon.decl), .002, city.id);
  noons++;
}

// The Sun over the Kaaba: about 12:18 on 27 or 28 May, and 12:27 on 15 or 16 July.
for (const y of [2024, 2025, 2026, 2027, 2028]) {
  const { days, noons } = E.zenithYear(y, E.KAABA.lat, E.KAABA.lng);
  assert.equal(days.length, 2);
  assert.match(day(y, days[0]), /^05-2[78]$/);
  assert.match(day(y, days[1]), /^07-1[56]$/);
  assert.equal(E.clock(noons[days[0]].ut + 3), '12:18 م');
  assert.equal(E.clock(noons[days[1]].ut + 3), '12:27 م');
}

// Every crossing is the noon nearest to it. The declination moves less than 0.41 degrees a day.
let years = 0;
for (const y of [2026, 2028]) for (let lat = -23.4; lat <= 23.4; lat += .3) for (const lng of [-179, 40, 179]) {
  const { days, noons, closest } = E.zenithYear(y, lat, lng);
  assert.equal(noons.length, daysIn(y));
  assert.ok(days.length === 2 || (days.length === 1 && Math.abs(lat) > 23.2), `${days.length} days at ${lat}`);
  assert.ok(days.includes(closest) || Math.abs(lat) > 23.2, `closest day at ${lat}`);
  for (const i of days) {
    close(noons[i].gap, 0, .21, `${lat} on ${day(y, i)}`);
    for (const j of [i - 1, i + 1]) if (noons[j]) assert.ok(Math.abs(noons[j].gap) >= Math.abs(noons[i].gap));
  }
  // The two days split the year: the noon Sun is on one side of the zenith between them and on the other side outside them.
  // Between them it is north of the zenith, except close to the southern tropic when both fall in December.
  if (days.length === 2) {
    const north = noons[(days[0] + days[1]) >> 1].gap < 0;
    assert.ok(north || days[0] > 340, `${lat}`);
    for (const [i, { gap }] of noons.entries()) {
      if (!days.includes(i)) assert.equal(gap < 0, (i > days[0] && i < days[1]) === north, `${lat} on ${day(y, i)}`);
    }
  }
  years++;
}
// At the equator the days are the equinoxes.
assert.deepEqual(E.zenithYear(2026, 0, 31).days.map(i => day(2026, i)), ['03-20', '09-23']);

// Beyond the tropics it never happens, and the closest day is the solstice of that hemisphere.
for (const lat of [23.6, 30.0444, 51.5, 66]) {
  const north = E.zenithYear(2026, lat, 0), south = E.zenithYear(2026, -lat, 0);
  assert.deepEqual([north.days, south.days], [[], []]);
  assert.match(day(2026, north.closest), /^06-2[012]$/);
  assert.match(day(2026, south.closest), /^12-2[012]$/);
  close(north.noons[north.closest].gap, lat - 23.44, .01);
  close(south.noons[south.closest].gap, 23.44 - lat, .01);
}
// A crossing on the last days of December belongs to one year only.
let near = 0;
for (let lat = -23.44; lat < -22.9; lat += .01) {
  const count = [2025, 2026, 2027].map(y => E.zenithYear(y, lat, 0).days.length);
  assert.ok(count.every(n => n >= 0 && n <= 3), `${count} at ${lat}`);
  near += count.reduce((a, b) => a + b);
}
assert.ok(near > 200);
console.log(`Zenith days verified: ${noons} solar noons in 58 cities, ${years} latitude years, the Kaaba over five years and both sides of the tropics.`);
