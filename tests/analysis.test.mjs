import { ok as check } from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

// Each term has its own sign and unit, even when the two almost cancel.
const cairoDay = (y, m, d, asr = 1) => E.compute({ y, m, d, lat: 30.0444, lng: 31.2357, tz: 2, asr, ...METHODS.egypt });
{
  const a = cairoDay(2026, 1, 14), b = cairoDay(2026, 1, 15);
  const fajr = E.dailyChange(b.fajr, a.fajr);
  check(fajr.decl.toFixed(1) === '-22.2' && fajr.eqt.toFixed(1) === '21.6' && fajr.solar.toFixed(1) === '-0.6', 'Cairo Fajr cancellation');
  check(E.dailyChange(b.dhuhr, a.dhuhr).decl === 0, 'declination does not shift noon');
  for (const factor of [1, 2]) {
    const prev = cairoDay(2028, 2, 28, factor).asr, next = cairoDay(2028, 2, 29, factor).asr;
    const effect = E.dailyChange(next, prev);
    check(Math.abs(effect.solar - (next.time - prev.time) * 3600) < 1e-7, `leap day Asr, factor ${factor}`);
  }
  const evening = (m, d, rule) => E.compute({ ...CITIES.find(c => c.id === 'makkah'), y: 2026, m, d, tz: 3, ...rule });
  const short = evening(3, 1, { ...METHODS.makkah, ramadanMin: 0 });
  const long = evening(3, 2, { ...METHODS.makkah, ishaMin: 120, ramadanMin: 0 });
  const isha = E.dailyChange(long.isha, short.isha), maghrib = E.dailyChange(long.maghrib, short.maghrib);
  check(isha.decl === maghrib.decl && isha.eqt === maghrib.eqt && isha.interval === 1800, 'fixed Isha follows sunset with a separate interval');
}

// Reconcile all six daily changes with the unrounded times, including New Year and clock changes.
let cityDays = 0, comparisons = 0, gaps = 0;
for (const city of CITIES) {
  const method = METHODS[city.method];
  check(!!method, `default method for ${city.id}`);
  let prevZone = E.zoneOffset(city.zone, 2025, 12, 31);
  let prev = E.compute({ ...city, y: 2025, m: 12, d: 31, tz: prevZone, ...method });
  for (let i = 1; i <= 365; i++) {
    const date = new Date(Date.UTC(2026, 0, i)), m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const tz = E.zoneOffset(city.zone, 2026, m, d);
    const r = E.compute({ ...city, y: 2026, m, d, tz, ...method });
    const where = `${city.id} on ${m}/${d}`;
    const times = KEYS.map(k => r[k].time).filter(Number.isFinite);
    check(['sunrise', 'dhuhr', 'asr', 'maghrib'].every(k => Number.isFinite(r[k].time)), `${where}: missing daytime event`);
    check(times.every((t, j) => !j || t > times[j - 1]), `${where}: times out of order`);
    if (city.id === 'london' && m === 5 && d === 22) check(E.clock(r.isha.time).includes('اليوم التالي'), 'London late Isha');
    for (const key of KEYS) {
      const now = r[key], old = prev[key], parts = E.dailyChange(now, old);
      if (!Number.isFinite(now.time) || !Number.isFinite(old.time)) {
        check(parts === null, `${where} ${key}: expected a gap`);
        gaps++;
        continue;
      }
      const elapsed = (now.time - old.time) * 3600;
      const shift = (tz - prevZone) * 3600;
      const interval = ((now.fixed || 0) - (old.fixed || 0)) * 60;
      const noonChange = (now.noon - old.noon) * 3600 - shift;
      check(Math.abs(parts.eqt - noonChange) < 1e-7, `${where} ${key}: equation of time`);
      check(Math.abs(parts.decl - (elapsed - shift - noonChange - interval)) < 1e-7, `${where} ${key}: declination`);
      check(Math.abs(parts.solar + interval + shift - elapsed) < 1e-7, `${where} ${key}: astronomical change`);
      check(Math.abs(parts.total + shift - elapsed) < 1e-7, `${where} ${key}: total change`);
      comparisons++;
    }
    prev = r;
    prevZone = tz;
    cityDays++;
  }
}

console.log(`Prayer-time checks passed, including ${cityDays} days across ${CITIES.length} cities.`);
console.log(`Daily changes verified: ${comparisons} comparisons and ${gaps} gaps.`);
