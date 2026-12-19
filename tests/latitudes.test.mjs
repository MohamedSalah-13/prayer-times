import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';

const { CITIES, METHODS } = catalog;
const close = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} differs from ${b}`);
const london = CITIES.find(c => c.id === 'london');
function day(y, m, d, site = london, rule = METHODS.mwl) {
  const o = { ...site, ...rule, y, m, d, tz: E.zoneOffset(site.zone, y, m, d) };
  const times = E.compute(o);
  const parts = E.latitudeEstimates(o, times, o.zone);
  return { o, times, ...parts };
}

const june = day(2026, 6, 21);
assert.ok(Number.isNaN(june.times.fajr.time) && Number.isNaN(june.times.isha.time));
assert.equal(E.clock(june.fajr.half), '1:02 ص');
assert.equal(E.clock(june.fajr.seventh), '3:40 ص');
assert.equal(E.clock(june.fajr.angle), '2:31 ص');
assert.equal(E.clock(june.isha.half), '1:02 ص (اليوم التالي)');
assert.equal(E.clock(june.isha.seventh), '10:25 م');
assert.equal(E.clock(june.isha.angle), '11:27 م');
const custom = day(2026, 6, 21, london, { fajr: 15, isha: 12 });
close(custom.fajr.angle, custom.fajr.end - custom.fajr.duration / 4);
close(custom.isha.angle, custom.isha.start + custom.isha.duration / 5);
assert.ok(Number.isFinite(custom.times.isha.time));
for (const m of [1, 3]) {
  const fixed = day(2026, m, 1, london, METHODS.makkah);
  assert.equal(fixed.isha, null);
  assert.equal(fixed.times.isha.fixed, m === 3 && E.hasHijri ? 120 : 90);
  assert.ok(fixed.fajr);
}

// Different nights for dawn and dusk. Check both ends across calendar boundaries.
for (const [y, m, d] of [[1900, 1, 1], [2028, 2, 29], [2026, 12, 31], [2200, 12, 31]]) {
  const current = day(y, m, d);
  const neighbor = step => {
    const t = new Date(Date.UTC(y, m - 1, d + step));
    return day(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  };
  close(current.fajr.start, neighbor(-1).times.maghrib.time - 24);
  close(current.isha.end, neighbor(1).times.sunrise.time + 24);
  close(current.isha.half, neighbor(1).fajr.half + 24);
}
for (const [m, d, jump] of [[3, 29, 1], [10, 25, -1]]) {
  const { fajr } = day(2026, m, d);
  close(fajr.duration, fajr.end - fajr.start - jump);
  close(fajr.half, fajr.start + fajr.duration / 2);
  close(fajr.seventh, fajr.end - fajr.duration / 7);
  close(fajr.half, day(2026, m, d - 1).isha.half - 24);
}

// Berlin on July 26 is just short of 18 degrees before sunrise.
const berlin = day(2026, 7, 26, CITIES.find(c => c.id === 'berlin'));
assert.ok(Number.isNaN(berlin.times.fajr.time));
assert.ok(E.twilightWindow(berlin.o, berlin.times, true).low > -18);
assert.ok(Number.isFinite(berlin.fajr.angle));

let count = 0, partial = 0;
for (const lat of [-89, -70, -66, -60, 51.5, 60, 66, 70, 89]) {
  const site = { lat, lng: 0, zone: 'UTC' };
  const data = Array.from({ length: 368 }, (_, i) => day(2028, 1, i, site));
  for (let i = 1; i <= 366; i++) {
    const { o, times, fajr, isha } = data[i];
    const prev = data[i - 1].times, next = data[i + 1].times;
    const before = times.sunrise.time + 24 - prev.maghrib.time;
    const after = next.sunrise.time + 24 - times.maghrib.time;
    assert.equal(!!fajr, before > 0 && before < 24);
    assert.equal(!!isha, after > 0 && after < 24);
    if (!!fajr !== !!isha) partial++;
    if (fajr) {
      close(fajr.duration, before);
      close(fajr.half, times.sunrise.time - before / 2);
      close(fajr.seventh, times.sunrise.time - before / 7);
      close(fajr.angle, times.sunrise.time - before * .3);
    }
    if (isha) {
      close(isha.duration, after);
      close(isha.half, times.maghrib.time + after / 2);
      close(isha.seventh, times.maghrib.time + after / 7);
      close(isha.angle, times.maghrib.time + after * 17 / 60);
    }
    for (const k of ['sunrise', 'maghrib', 'fajr', 'isha']) {
      const event = times[k];
      if (Number.isFinite(event.time)) close(E.sunAt(o, event.time).alt, event.alt, 1e-5);
    }
    if (Math.abs(lat) >= 70 && o.d === 173) {
      assert.equal(fajr, null);
      assert.equal(isha, null);
    }
    count++;
  }
}
assert.ok(partial > 0);
console.log(`Latitude estimates checked on ${count} days, including ${partial} with just one usable night.`);
