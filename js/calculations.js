// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerCalculations = (() => {
  const E = PrayerEngine;
  const { PRAYERS, METHODS, CITIES } = PrayerCatalog;
  const { state } = PrayerState;

  // ---------- الحساب ----------
  function params(id = state.method) {
    if (id === 'custom') return { name: 'زوايا مخصصة', fajr: state.fajr, isha: state.isha };
    const method = METHODS[id];
    return method.ramadanMin && !state.ramadanIsha ? { ...method, ramadanMin: 0 } : method;
  }
  const offset = (y, m, d) => offsetOf(state.zone, y, m, d);
  const at = (y, m, d, tz) => E.compute({ y, m, d, lat: state.lat, lng: state.lng, tz, asr: state.asr, ...params() });

  let yearKey = '', yearData = null;
  function year() {
    const p = params(), key = [state.y, state.lat, state.lng, state.zone, p.fajr, p.isha, p.ishaMin, p.ramadanMin, state.asr].join('|');
    if (key === yearKey) return yearData;
    const days = [];
    // يقارن أول يناير بآخر يوم من السنة السابقة، لا بآخر يوم من هذه السنة.
    let prevZone = offset(state.y - 1, 12, 31);
    let prev = at(state.y - 1, 12, 31, prevZone);
    for (let i = 0; ; i++) {
      const date = new Date(Date.UTC(state.y, 0, 1 + i));
      if (date.getUTCFullYear() !== state.y) break;
      const m = date.getUTCMonth() + 1, d = date.getUTCDate(), tz = offset(state.y, m, d), r = at(state.y, m, d, tz);
      const t = Object.fromEntries(PRAYERS.map(([k]) => [k, r[k].time]));
      const effects = Object.fromEntries(PRAYERS.map(([k]) => [k, E.dailyChange(r[k], prev[k])]));
      days.push({ m, d, tz, t, effects, clockShift: (tz - prevZone) * 3600 });
      prev = r;
      prevZone = tz;
    }
    // قد يتطابق توقيت يناير ويوليو رغم تغيّر الساعة في شهور أخرى.
    const std = Math.min(...days.map(day => day.tz));
    yearKey = key;
    return yearData = { days, std, changes: days.some(day => day.tz !== std) };
  }
  // مواقيت سنة لمكان وطريقة محدّدين. تتشارك المقارنتان النتائج عند تطابق المعطيات.
  const offsets = new Map(), others = new Map();
  function offsetOf(zone, y, m, d) {
    const key = [zone, y, m, d].join('|');
    if (offsets.size > 12000) offsets.clear();
    if (!offsets.has(key)) offsets.set(key, E.zoneOffset(zone, y, m, d));
    return offsets.get(key);
  }
  function seriesOf(p, q = params()) {
    const key = [state.y, p.lat, p.lng, p.zone, q.fajr, q.isha, q.ishaMin, q.ramadanMin, state.asr].join('|');
    if (others.has(key)) return others.get(key);
    if (others.size > 90) others.clear();
    const out = [];
    for (let i = 0; ; i++) {
      const date = new Date(Date.UTC(state.y, 0, 1 + i));
      if (date.getUTCFullYear() !== state.y) break;
      const m = date.getUTCMonth() + 1, d = date.getUTCDate();
      const r = E.compute({ y: state.y, m, d, lat: p.lat, lng: p.lng, tz: offsetOf(p.zone, state.y, m, d), asr: state.asr, ...q });
      out.push(Object.fromEntries(PRAYERS.map(([k]) => [k, r[k].time])));
    }
    others.set(key, out);
    return out;
  }
  // مدينة المقارنة: ما اختاره المستخدم، وإلا عاصمة بلد المكان، وإلا أقرب عاصمة في القائمة
  const far = c => (c.lat - state.lat) ** 2 + ((c.lng - state.lng) * Math.cos(state.lat * Math.PI / 180)) ** 2;
  const refCity = () => CITIES.find(c => c.id === state.ref) || CITIES.find(c => c.capital && c.cc === state.cc)
    || CITIES.filter(c => c.capital).reduce((a, b) => far(a) <= far(b) ? a : b);
  const dayIndex = () => Math.round((Date.UTC(state.y, state.m - 1, state.d) - Date.UTC(state.y, 0, 1)) / 864e5);

  // نقاط الانقلاب: حيث يتوقف الوقت عن التأخر ويبدأ التقدّم أو العكس، وحولها الأيام التي لا تبعد عنها أكثر من دقيقة
  function turningPoints(v) {
    const n = v.length, step = i => v[(i + 1) % n] - v[i], out = [];
    for (let i = 0; i < n; i++) {
      const a = step((i - 1 + n) % n), b = step(i);
      if (!isFinite(a) || !isFinite(b)) continue;
      const kind = a > 0 && b <= 0 ? 'max' : a < 0 && b >= 0 ? 'min' : null;
      if (!kind) continue;
      let from = i, to = i, days = 1;
      while (days < n && Math.abs(v[(from - 1 + n) % n] - v[i]) <= 1 / 60) { from = (from - 1 + n) % n; days++ }
      while (days < n && Math.abs(v[(to + 1) % n] - v[i]) <= 1 / 60) { to = (to + 1) % n; days++ }
      out.push({ i, kind, from, to, days });
    }
    return out;
  }

  return { params, offset, at, year, offsetOf, seriesOf, refCity, dayIndex, turningPoints };
})();
