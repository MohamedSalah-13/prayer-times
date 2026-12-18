import { ok as check } from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS, methodRule } = catalog;

// The comparison uses one place and one clock for every method. Verify grouped lines,
// missing twilight, unrounded differences, and the shared events in a full leap year.
check(Math.abs(E.minuteGap(24.1, 23.9) - 12) < 1e-8, 'comparison across midnight');
check(Number.isNaN(E.minuteGap(NaN, 19)) && Number.isNaN(E.minuteGap(5, NaN)), 'missing comparison');
check(methodRule(METHODS.makkah, 'isha') !== methodRule(METHODS.qatar, 'isha'), 'Ramadan rules need distinct curves');
check(methodRule({ ...METHODS.makkah, ramadanMin: 0 }, 'isha') === methodRule(METHODS.qatar, 'isha'), 'same fixed intervals share a curve');
let methodDays = 0;
for (const city of CITIES.filter(c => ['cairo', 'london', 'makkah'].includes(c.id))) {
  for (let day = 1; day <= 366; day++) {
    const date = new Date(Date.UTC(2028, 0, day)), m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const o = { ...city, y: 2028, m, d, tz: E.zoneOffset(city.zone, 2028, m, d), asr: 2 };
    const ref = E.compute({ ...o, ...METHODS[city.method] });
    const groups = new Map();
    for (const [id, rule] of Object.entries(METHODS)) {
      const r = E.compute({ ...o, ...rule }), where = `${city.id}, ${id} on ${m}/${d}`;
      for (const key of ['sunrise', 'dhuhr', 'asr', 'maghrib']) {
        check(r[key].time === ref[key].time, `${where}: unexpected change in ${key}`);
      }
      for (const key of ['fajr', 'isha']) {
        const time = r[key].time, base = ref[key].time, gap = E.minuteGap(time, base);
        const single = E.twilightTime(o, key, rule, ref.maghrib.time);
        check(Object.is(single, time), `${where}: isolated ${key} must match the full calculation`);
        const group = key + methodRule(rule, key);
        if (groups.has(group)) check(Object.is(groups.get(group), time), `${where}: different times grouped for ${key}`);
        groups.set(group, time);
        if (Number.isFinite(time) && Number.isFinite(base)) {
          check(Math.abs(base + gap / 60 - time) < 1e-10, `${where}: wrong ${key} difference`);
          if (id === city.method) check(gap === 0, `${where}: nonzero reference`);
        } else check(Number.isNaN(gap), `${where}: missing ${key} shown as a number`);
      }
      methodDays++;
    }
  }
}
const egypt = E.compute({ y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.egypt });
const mwl = E.compute({ y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.mwl });
check(E.minuteGap(mwl.fajr.time, egypt.fajr.time).toFixed(1) === '7.2', 'Cairo MWL Fajr is later');
check(E.minuteGap(mwl.isha.time, egypt.isha.time).toFixed(1) === '-2.4', 'Cairo MWL Isha is earlier');

console.log(`Method comparisons verified: ${methodDays} cases across ${Object.keys(METHODS).length} methods.`);
