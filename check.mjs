// Checks the prayer-time engine inside index.html without a browser: node check.mjs
// The reference times were read once from api.aladhan.com for the same coordinates and methods; they are kept
// here so the check needs no connection. A minute of difference is allowed, because that source rounds its own way.
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
function loadScript(id) {
  const code = page.split(`<script id="${id}">`)[1]?.split('</script>')[0];
  if (!code) throw new Error(`${id} script not found in index.html`);
  const holder = {};
  new Function('module', code)(holder);
  return holder.exports;
}
const E = loadScript('engine');
const { CITIES, METHODS, methodRule } = loadScript('catalog');

let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.error('FAIL ' + what) } };
const minutes = text => { const [h, m] = text.split(':'); return h * 60 + +m };
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

// 1. Against published timetables
const reference = [
  ['Cairo, Egyptian method', { y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, zone: 'Africa/Cairo', fajr: 19.5, isha: 17.5 }, '05:12 06:45 11:52 14:40 16:58 18:21'],
  ['Cairo at the January turning point', { y: 2027, m: 1, d: 15, lat: 30.0444, lng: 31.2357, zone: 'Africa/Cairo', fajr: 19.5, isha: 17.5 }, '05:21 06:52 12:04 14:57 17:17 18:39'],
  ['Makkah, Umm al-Qura', { y: 2026, m: 6, d: 21, lat: 21.4225, lng: 39.8262, zone: 'Asia/Riyadh', fajr: 18.5, ishaMin: 90 }, '04:11 05:39 12:22 15:42 19:06 20:36'],
  ['Istanbul, Hanafi Asr', { y: 2026, m: 3, d: 10, lat: 41.0082, lng: 28.9784, zone: 'Europe/Istanbul', fajr: 18, isha: 17, asr: 2 }, '05:53 07:24 13:14 17:19 19:05 20:31'],
  ['Sydney, southern winter', { y: 2026, m: 6, d: 21, lat: -33.8688, lng: 151.2093, zone: 'Australia/Sydney', fajr: 18, isha: 17 }, '05:30 07:00 11:57 14:36 16:54 18:18'],
];
for (const [name, o, expected] of reference) {
  const r = E.compute({ ...o, tz: E.zoneOffset(o.zone, o.y, o.m, o.d) });
  expected.split(' ').forEach((text, i) => {
    const got = r[KEYS[i]].time * 60;
    check(Math.abs(got - minutes(text)) <= 1.01, `${name}: ${KEYS[i]} expected ${text}, got ${(got / 60).toFixed(4)} h`);
  });
}

// 2. The sun really stands at the asked altitude at the returned moment
const R = Math.PI / 180;
const altitude = (o, hours) => {
  const { decl, eqt } = E.sun(E.julian(o.y, o.m, o.d) + (hours - o.tz) / 24), H = 15 * (hours - (12 + o.tz - o.lng / 15 - eqt));
  return Math.asin(Math.sin(o.lat * R) * Math.sin(decl * R) + Math.cos(o.lat * R) * Math.cos(decl * R) * Math.cos(H * R)) / R;
};
for (const [lat, lng, tz] of [[30.0444, 31.2357, 2], [-6.2088, 106.8456, 7], [51.5074, -0.1278, 0], [-33.8688, 151.2093, 10]]) {
  for (let day = 0; day < 365; day += 7) {
    const date = new Date(Date.UTC(2026, 0, 1 + day)), o = { y: 2026, m: date.getUTCMonth() + 1, d: date.getUTCDate(), lat, lng, tz, fajr: 15, isha: 15 };
    const r = E.compute(o), where = `${lat},${lng} on ${o.m}/${o.d}`;
    for (const [key, want] of [['fajr', -15], ['sunrise', -0.833], ['maghrib', -0.833], ['isha', -15]]) {
      if (isFinite(r[key].time)) check(Math.abs(altitude(o, r[key].time) - want) < 0.002, `${where}: sun not at ${want} at ${key}`);
    }
    // At Asr the shadow is the object's length plus the noon shadow
    const noonShadow = Math.tan(Math.abs(lat - r.asr.decl) * R), shadow = 1 / Math.tan(altitude(o, r.asr.time) * R);
    check(Math.abs(shadow - (1 + noonShadow)) < 0.002, `${where}: Asr shadow ${shadow} is not 1 + ${noonShadow}`);
    const times = KEYS.map(k => r[k].time).filter(isFinite);
    check(times.every((t, i) => !i || t > times[i - 1]), `${where}: times out of order`);
  }
}

// 3. The sun itself: solstices, equinox and the extremes of the equation of time
const sunOn = (m, d) => E.sun(E.julian(2026, m, d) + 0.5);
check(Math.abs(sunOn(6, 21).decl - 23.44) < 0.02, 'June solstice declination');
check(Math.abs(sunOn(12, 21).decl + 23.44) < 0.02, 'December solstice declination');
check(Math.abs(sunOn(3, 20).decl) < 0.2, 'March equinox declination');
check(Math.abs(sunOn(2, 11).eqt * 60 + 14.2) < 0.3, 'equation of time in February');
check(Math.abs(sunOn(11, 3).eqt * 60 - 16.4) < 0.3, 'equation of time in November');

// 4. Where twilight never ends the answer is "no time", not a wrong time
check(Number.isNaN(E.compute({ y: 2026, m: 6, d: 21, lat: 51.5074, lng: -0.1278, tz: 1, fajr: 18, isha: 17 }).fajr.time), 'London has no 18° dawn in June');

// 5. Clock offsets, with summer time
check(E.zoneOffset('Africa/Cairo', 2026, 1, 15) === 2 && E.zoneOffset('Africa/Cairo', 2026, 7, 15) === 3, 'Cairo offsets');
check(E.zoneOffset('Asia/Riyadh', 2026, 7, 15) === 3, 'Riyadh offset');
check(E.zoneOffset('Asia/Kolkata', 2026, 7, 15) === 5.5, 'Delhi offset');
check(E.zoneOffset('Australia/Sydney', 2026, 1, 15) === 11 && E.zoneOffset('Australia/Sydney', 2026, 7, 15) === 10, 'Sydney offsets');

// 6. Qibla against the directions published by api.aladhan.com, and a distance that can be worked out by hand
for (const [name, lat, lng, want] of [['Cairo', 30.0444, 31.2357, 136.137], ['London', 51.5074, -0.1278, 118.987], ['New York', 40.7128, -74.006, 58.482],
  ['Jakarta', -6.2088, 106.8456, 295.152], ['Istanbul', 41.0082, 28.9784, 151.621], ['Sydney', -33.8688, 151.2093, 277.5], ['Riyadh', 24.7136, 46.6753, 243.798]]) {
  check(Math.abs(E.qibla(lat, lng).bearing - want) < 0.02, `qibla from ${name}: expected ${want}, got ${E.qibla(lat, lng).bearing}`);
}
const south = E.qibla(E.KAABA.lat - 1, E.KAABA.lng);
check(Math.abs(south.bearing) < 1e-6 && Math.abs(south.distance - 111.195) < 0.01, 'one degree south of the Kaaba is 111.195 km due north');

// 7. Where the sun stands: due south at noon north of the tropics, on the horizon at sunrise, and on the qibla line when said so
{
  const o = { y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, fajr: 19.5, isha: 17.5 }, r = E.compute(o), q = E.qibla(o.lat, o.lng).bearing;
  check(Math.abs(E.sunAt(o, r.dhuhr.time).az - 180) < 0.01, 'sun is due south at Cairo noon');
  check(Math.abs(E.sunAt(o, r.sunrise.time).alt + 0.833) < 0.002, 'sunAt agrees with sunrise');
  check(E.sunAt(o, r.sunrise.time + 1).az < 180 && E.sunAt(o, r.maghrib.time - 1).az > 180, 'sun is east in the morning and west in the afternoon');
  const found = E.alignments(o, q, r.sunrise.time, r.maghrib.time);
  check(found.length > 0, 'the sun crosses the qibla line or its opposite in Cairo in December');
  for (const a of found) {
    const off = ((E.sunAt(o, a.time).az - q - (a.shadow ? 180 : 0)) % 360 + 540) % 360 - 180;
    check(Math.abs(off) < 0.01, `sun is ${off} degrees off the qibla line at ${a.time}`);
  }
}

// 8. What the sun-path chart and the shadow simulator draw: the noon height, the shortest shadow, and both Asr rules
for (const [lat, lng, tz] of [[30.0444, 31.2357, 2], [-6.2088, 106.8456, 7], [51.5074, -0.1278, 0], [-33.8688, 151.2093, 10]]) {
  for (let day = 0; day < 365; day += 14) {
    const date = new Date(Date.UTC(2026, 0, 1 + day)), o = { y: 2026, m: date.getUTCMonth() + 1, d: date.getUTCDate(), lat, lng, tz, fajr: 18, isha: 17 };
    const where = `${lat},${lng} on ${o.m}/${o.d}`, r = E.compute(o), noon = E.sunAt(o, r.dhuhr.time).alt;
    check(Math.abs(noon - (90 - Math.abs(lat - r.dhuhr.decl))) < 0.002, `${where}: noon height ${noon} is not 90 - |lat - decl|`);
    check(noon > E.sunAt(o, r.dhuhr.time - 0.1).alt && noon > E.sunAt(o, r.dhuhr.time + 0.1).alt, `${where}: the sun is not highest at Dhuhr`);
    for (const factor of [1, 2]) {
      const asr = E.compute({ ...o, asr: factor }).asr, shadow = 1 / Math.tan(E.sunAt(o, asr.time).alt * R);
      check(Math.abs(shadow - (factor + Math.tan(Math.abs(lat - asr.decl) * R))) < 0.002, `${where}: Asr shadow ${shadow} is not ${factor} + the noon shadow`);
    }
  }
}

// 9. The date belongs to the selected place. Reject impossible dates before indexing a year.
const instant = new Date('2026-12-18T19:00:00Z');
check(E.localDate('Africa/Cairo', instant).d === 18, 'Cairo local date');
check(E.localDate('Australia/Sydney', instant).d === 19, 'Sydney is already on the next day');
for (const value of ['1900-01-01', '2000-02-29', '2028-02-29', '2200-12-31']) {
  check(E.parseDate(value)?.d === +value.slice(-2), `accepted date ${value}`);
}
for (const value of [null, '', '2026-13-01', '2026-00-01', '2026-04-31', '2026-01-00', '1900-02-29', '2026-02-29', '1899-12-31', '2201-01-01']) {
  check(E.parseDate(value) === null, `rejected date ${value}`);
}
check(E.clock(24 + 3 / 60) === '12:03 ص (اليوم التالي)', 'Isha after midnight');
check(E.clock(24 - 10 / 3600) === '12:00 ص (اليوم التالي)', 'rounding to the next day');
check(E.clock(-0.25) === '11:45 م (اليوم السابق)', 'previous day');
check(E.clock(0) === '12:00 ص' && E.clock(NaN) === '—', 'midnight and missing times');

// 10. Check both sunset boundaries using the browser/runtime calendar, including the opt-out.
const makkah = CITIES.find(c => c.id === 'makkah');
const method = METHODS[makkah.method];
const evening = (m, d, rule) => E.compute({ ...makkah, y: 2026, m, d, tz: 3, ...rule });
if (E.hasHijri) {
  check(evening(3, 1, method).isha.fixed === 120, 'Umm al-Qura in Ramadan');
  for (let day = 1; day <= 60; day++) {
    const following = E.hijriDate(2026, 2, day + 1);
    const r = evening(2, day, method);
    const expected = following.m === 9 ? 120 : 90;
    check(Math.abs((r.isha.time - r.maghrib.time) * 60 - expected) < 1e-6, `Umm al-Qura evening ${day}`);
  }
}
check(evening(3, 1, { ...method, ramadanMin: 0 }).isha.fixed === 90, 'Ramadan adjustment off');
check(evening(3, 1, METHODS.qatar).isha.fixed === 90, 'other fixed intervals are unchanged');
check(evening(6, 21, method).isha.fixed === 90, 'Umm al-Qura outside Ramadan');
for (const [m, expected] of [[1, 1], [3, 0], [7, 1]]) {
  check(E.zoneOffset('Africa/Casablanca', 2026, m, 1) === expected, `Rabat offset in month ${m}`);
}

// 11. Each term has its own sign and unit, even when the two almost cancel.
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
  const short = evening(3, 1, { ...method, ramadanMin: 0 });
  const long = evening(3, 2, { ...method, ishaMin: 120, ramadanMin: 0 });
  const isha = E.dailyChange(long.isha, short.isha), maghrib = E.dailyChange(long.maghrib, short.maghrib);
  check(isha.decl === maghrib.decl && isha.eqt === maghrib.eqt && isha.interval === 1800, 'fixed Isha follows sunset with a separate interval');
}

// 12. Reconcile all six daily changes with the unrounded times, including New Year and clock changes.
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

// 13. The comparison uses one place and one clock for every method. Verify grouped lines,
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
const egypt = cairoDay(2026, 12, 18);
const mwl = E.compute({ y: 2026, m: 12, d: 18, lat: 30.0444, lng: 31.2357, tz: 2, ...METHODS.mwl });
check(E.minuteGap(mwl.fajr.time, egypt.fajr.time).toFixed(1) === '7.2', 'Cairo MWL Fajr is later');
check(E.minuteGap(mwl.isha.time, egypt.isha.time).toFixed(1) === '-2.4', 'Cairo MWL Isha is earlier');

if (failed) { console.error(`${failed} prayer-time checks failed`); process.exit(1) }
console.log(`Prayer-time checks passed, including ${cityDays} days across ${CITIES.length} cities.`);
console.log(`Daily changes verified: ${comparisons} comparisons and ${gaps} gaps.`);
console.log(`Method comparisons verified: ${methodDays} cases across ${Object.keys(METHODS).length} methods.`);
