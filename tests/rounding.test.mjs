import assert from 'node:assert/strict';
import E from '../js/engine.js';
import formats from '../js/formats.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, PRAYERS } = catalog;
const at = (h, m, s) => h + m / 60 + s / 3600;

// 1. What starts a time of worship moves later, what ends one moves earlier. Anything else keeps the nearest minute.
assert.deepEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'imsak'].map(E.safeDirection), [1, -1, 1, 1, 1, 1, -1]);
assert.equal(E.safeDirection('midnight'), 0);
assert.equal(E.safeDirection(''), 0);

// 2. Whole minutes in each direction. A time already on the minute must not jump because of float noise.
assert.equal(E.wholeMinutes(at(5, 12, 17)), 312);
assert.equal(E.wholeMinutes(at(5, 12, 17), 1), 313);
assert.equal(E.wholeMinutes(at(5, 12, 17), -1), 312);
assert.equal(E.wholeMinutes(at(5, 12, 45)), 313);
assert.equal(E.wholeMinutes(at(5, 12, 45), -1), 312);
assert.ok(Number.isNaN(E.wholeMinutes(NaN, 1)) && Number.isNaN(E.wholeMinutes(NaN, -1)));
for (let minute = -1440; minute <= 2880; minute++) {
  for (const way of [-1, 0, 1]) {
    assert.equal(E.wholeMinutes(minute / 60, way), minute, `minute ${minute} moved in direction ${way}`);
    assert.equal(E.wholeMinutes(minute / 60 - 1.5 + 90 / 60, way), minute, `fixed interval at ${minute} moved in direction ${way}`);
  }
}

// 3. The clock text follows the direction, including the day label around midnight.
assert.equal(E.clock(at(16, 58, 3)), '4:58 م');
assert.equal(E.clock(at(16, 58, 3), 60, false, 1), '4:59 م');
assert.equal(E.clock(at(6, 45, 54)), '6:46 ص');
assert.equal(E.clock(at(6, 45, 54), 60, false, -1), '6:45 ص');
assert.equal(E.clock(at(12, 30, 0), 60, false, 1), '12:30 م');
assert.equal(E.clock(at(12, 30, 0), 60, false, -1), '12:30 م');
assert.equal(E.clock(at(23, 59, 20), 60, false, 1), '12:00 ص (اليوم التالي)');
assert.equal(E.clock(at(23, 59, 20), 60, true, 1), '12:00 ص');
assert.equal(E.clock(at(23, 59, 20), 60, false, -1), '11:59 م');
assert.equal(E.clock(-at(0, 0, 20), 60, false, -1), '11:59 م (اليوم السابق)');
assert.equal(E.clock(-at(0, 0, 20), 60, false, 1), '12:00 ص');
assert.equal(E.clock(NaN, 60, false, 1), '—');
assert.equal(E.clock(at(16, 58, 3), 1), '4:58:03 م');

// 4. Every available time in the 58 cities during 2026: the shown minute is never on the unsafe side,
// never a full minute away, and the six times keep their order.
let cases = 0, moved = 0;
for (const city of CITIES) {
  for (let date = new Date(Date.UTC(2026, 0, 1)); date.getUTCFullYear() === 2026; date.setUTCDate(date.getUTCDate() + 1)) {
    const m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const times = E.compute({ ...city, ...METHODS[city.method], y: 2026, m, d, tz: E.zoneOffset(city.zone, 2026, m, d) });
    const where = `${city.id} on ${m}/${d}`;
    let last = -Infinity;
    for (const [key] of PRAYERS) {
      const exact = times[key].time * 60;
      if (!Number.isFinite(exact)) continue;
      const way = E.safeDirection(key), shown = E.wholeMinutes(times[key].time, way), gap = shown - exact;
      assert.ok(way > 0 ? gap > -1e-5 && gap < 1 : gap < 1e-5 && gap > -1, `${where}: ${key} shown ${gap} minutes from the exact time`);
      assert.ok(shown >= last, `${where}: ${key} shown before the previous time`);
      last = shown;
      if (shown !== Math.round(exact)) moved++;
      cases++;
    }
    // Fajr shown for fasting never falls after dawn, and stays within a minute of Fajr shown for prayer.
    if (Number.isFinite(times.fajr.time)) {
      const imsak = E.wholeMinutes(times.fajr.time, E.safeDirection('imsak')), prayer = E.wholeMinutes(times.fajr.time, E.safeDirection('fajr'));
      assert.ok(imsak <= times.fajr.time * 60 + 1e-5 && prayer - imsak >= 0 && prayer - imsak <= 1, `${where}: imsak ${imsak}, Fajr ${prayer}`);
    }
  }
}
// About half of the times differ from the nearest minute; far fewer would mean the direction is ignored.
assert.ok(moved > cases * .4 && moved < cases * .6, `${moved} of ${cases} times moved`);

// 5. Calendar events use the same minute as the page. The default stays the nearest minute.
const rows = [{ y: 2026, m: 12, d: 18, date: '2026-12-18', tz: 2, t: { fajr: at(5, 12, 17), sunrise: at(6, 45, 54), maghrib: at(16, 58, 3) } }];
const options = { place: 'القاهرة', title: 'مواقيت', description: '', hijri: false };
const starts = extra => formats.calendar(rows, PRAYERS, { ...options, ...extra }, 0).text.split('\r\n')
  .filter(line => line.startsWith('DTSTART:')).map(line => line.slice(-7, -3));
const safe = role => (key, hours) => E.wholeMinutes(hours, E.safeDirection(role(key)));
assert.deepEqual(starts(), ['0312', '0446', '1458']);
assert.deepEqual(starts({ minute: safe(key => key) }), ['0313', '0445', '1459']);
assert.deepEqual(starts({ minute: safe(key => key === 'fajr' ? 'imsak' : key) }), ['0312', '0445', '1459']);

console.log(`Rounding verified for ${cases} times in 58 cities; precautionary rounding changes ${moved} of them.`);
