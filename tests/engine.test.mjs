import { ok as check } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;

// The reference times were read once from api.aladhan.com for the same coordinates and methods; they are kept
// here so the check needs no connection. A minute of difference is allowed, because that source rounds its own way.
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
// Countries that changed their legal time in 2026. The answer is the same whether or not this machine's tables know it.
for (const [zone, days] of Object.entries({
  'Africa/Casablanca': [[2026, 1, 1, 1], [2026, 3, 1, 0], [2026, 7, 1, 1], [2026, 9, 19, 1], [2026, 9, 20, 0], [2026, 12, 21, 0], [2027, 7, 1, 0]],
  'Africa/El_Aaiun': [[2026, 7, 1, 1], [2026, 12, 21, 0]],
  'America/Vancouver': [[2026, 1, 15, -8], [2026, 7, 1, -7], [2026, 12, 21, -7], [2027, 7, 1, -7]],
  'America/Edmonton': [[2026, 1, 15, -7], [2026, 12, 21, -6]],
  'America/Inuvik': [[2026, 1, 15, -7], [2026, 12, 21, -6]],
  'America/Winnipeg': [[2026, 1, 15, -6], [2026, 12, 21, -5], [2027, 1, 15, -5]],
  'America/Havana': [[2026, 1, 15, -5], [2026, 12, 21, -4], [2027, 11, 6, -4], [2027, 11, 8, -5]],
  'America/Toronto': [[2026, 7, 1, -4], [2026, 12, 21, -5]],
})) for (const [y, m, d, expected] of days) {
  check(E.zoneOffset(zone, y, m, d) === expected, `${zone} offset on ${y}-${m}-${d}`);
}
// A browser with old tables is corrected, clock and date alike. One that knows the change is believed, even about a later one.
const withTables = zoneAt => {
  class DateTimeFormat {
    constructor(locale, o) { Object.assign(this, { locale, o }); }
    formatToParts(t) { return new Intl.DateTimeFormat(this.locale, { ...this.o, timeZone: zoneAt(t) }).formatToParts(t); }
    resolvedOptions() { return { calendar: 'gregory' }; }
  }
  const box = vm.createContext({ Intl: { DateTimeFormat } });
  vm.runInContext(readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8').replace('const PrayerEngine', 'globalThis.PrayerEngine'), box);
  return box.PrayerEngine;
};
const old = withTables(() => 'Etc/GMT-1'), late = Date.UTC(2026, 11, 21, 23, 30);
check(old.zoneOffset('Africa/Casablanca', 2026, 12, 21) === 0 && old.zoneOffset('Africa/Casablanca', 2026, 9, 1) === 1, 'old tables, Rabat offset');
check(old.localDate('Africa/Casablanca', new Date(late)).d === 21 && old.localNow('Africa/Casablanca', late).hours === 23.5, 'old tables, Rabat clock');
const later = withTables(t => +t < Date.UTC(2028, 0, 1) ? 'UTC' : 'Etc/GMT-1');
check(later.zoneOffset('Africa/Casablanca', 2026, 12, 21) === 0 && later.zoneOffset('Africa/Casablanca', 2028, 6, 1) === 1, 'new tables are believed');

console.log('Prayer engine and reference checks passed.');
