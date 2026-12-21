// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerCalculations = (() => {
  const E = PrayerEngine;
  const { PRAYERS, METHODS, CITIES, ESTIMATES } = PrayerCatalog;
  const { ltr } = PrayerUI;
  const { state } = PrayerState;

  // ---------- الحساب ----------
  function params(id = state.method) {
    if (id === 'custom') return { name: 'زوايا مخصصة', fajr: state.fajr, isha: state.isha };
    const method = METHODS[id];
    if (!method.ramadanMin) return method;
    return state.ramadanIsha ? { ...method, hijriShift: state.hijri } : { ...method, ramadanMin: 0 };
  }
  // التاريخ الهجري في الصفحة كلها: تقويم أم القرى بعد تصحيح المستخدم، ومنه رمضان والعشاء فيه.
  const hijriOn = (y, m, d) => E.hijriDate(y, m, d + state.hijri);
  const dayCount = n => Math.abs(n) === 1 ? 'يومًا' : 'يومين';
  const hijriBasis = () => 'تقويم أم القرى' + (state.hijri ? ` بعد ${state.hijri > 0 ? 'تقديمه' : 'تأخيره'} ${dayCount(state.hijri)}` : '');
  // المواقيت المعروضة بالدقيقة تتبع اختيار التقريب. المفتاح imsak يخصّ الفجر حين يُعرض للإمساك.
  const direction = key => state.rounding === 'safe' ? E.safeDirection(key) : 0;
  const timeOf = (key, hours, axis = false) => E.clock(hours, 60, axis, direction(key));
  const minuteOf = (key, hours) => E.wholeMinutes(hours, direction(key));
  // دقائق الاحتياط تخصّ مواقيت الجدول: مواقيت اليوم والليل وجدول الشهر والصيام والملفات المحفوظة.
  // الشروح والمحاكيات والرسوم تعرض اللحظة الفلكية، فتستعمل timeOf مباشرة. الإمساك يأخذ دقائق الفجر.
  const extra = key => state.adjust[key === 'imsak' ? 'fajr' : key] || 0;
  const tableTime = (key, hours, axis = false) => timeOf(key, hours + extra(key) / 60, axis);
  const tableMinute = (key, hours) => minuteOf(key, hours + extra(key) / 60);
  const extraLabel = minutes => ltr((minutes > 0 ? '+' : '−') + Math.abs(minutes)) + ' د';
  // مثل «الفجر +2 د، المغرب −1 د» للمواعيد المذكورة في names، أو نص فارغ إن لم يُضف إليها شيء.
  const extraNote = (names = Object.fromEntries(PRAYERS)) => PRAYERS.filter(([key]) => names[key] && state.adjust[key])
    .map(([key]) => `${names[key]} ${extraLabel(state.adjust[key])}`).join('، ');
  const offset = (y, m, d) => offsetOf(state.zone, y, m, d);
  const at = (y, m, d, tz) => E.compute({ y, m, d, lat: state.lat, lng: state.lng, elevation: state.elevation, tz, asr: state.asr, ...params() });

  let yearKey = '', yearData = null;
  function year() {
    const p = params(), key = [state.y, state.lat, state.lng, state.zone, p.fajr, p.isha, p.ishaMin, p.ramadanMin, p.hijriShift, state.asr, state.elevation].join('|');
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
  // ما لا تتحقق علامته يُقدَّر في الجداول وحدها بالقاعدة المختارة. guess يحمل أسماء المواعيد المقدَّرة.
  // الشروح والمحاكيات والرسوم تقرأ year()، فتبقى على الحساب الفلكي.
  function estimated(day) {
    const { m, d, tz, t, y = state.y } = day;
    const { lat, lng, elevation, asr, estimate } = state;
    const guess = E.estimateTimes({ y, m, d, tz, lat, lng, elevation, asr, ...params() }, t, estimate);
    return Object.keys(guess).length ? { ...day, t: { ...t, ...guess }, guess } : day;
  }
  let tableKey = '', tableData = null;
  function tableDays() {
    const { days } = year();
    if (!state.estimate) return days;
    const key = yearKey + '|' + state.estimate;
    if (key === tableKey) return tableData;
    tableKey = key;
    return tableData = days.map(estimated);
  }
  // مواقيت الجدول في أي يوم. أيام السنة المختارة تُقرأ من حسابها المحفوظ، وغيرها يُحسب عند الطلب.
  function tableOn(y, m, d) {
    if (y === state.y) return tableDays()[Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5)];
    const tz = offset(y, m, d), r = at(y, m, d, tz);
    return estimated({ y, m, d, tz, t: Object.fromEntries(PRAYERS.map(([k]) => [k, r[k].time])) });
  }
  const timesOn = (y, m, d) => tableOn(y, m, d).t;
  // علامة التقدير تسبق الموعد أينما ظهر في جدول أو ملف.
  const MARK = '≈ ';
  const dayTime = (key, day, axis = false, role = key) => (day.guess && key in day.guess ? MARK : '') + tableTime(role, day.t[key], axis);
  const estimateNote = days => days.some(day => day.guess)
    ? `العلامة ${MARK.trim()} لموعد مقدَّر بقاعدة «${ESTIMATES[state.estimate]}» لأن علامات يومه لا تكتمل.` : '';
  // لكل زاوية أو فاصل سلسلة واحدة. نحسب اليوم المطلوب فقط عند قراءة قيمة جديدة.
  const twilight = new Map();
  function methodTime(rule, key) {
    const { days } = year();
    const { y, lat, lng, zone, elevation } = state;
    const angle = key === 'fajr' ? rule.fajr : rule.isha;
    const interval = key === 'isha' && rule.ishaMin ? [rule.ishaMin, rule.ramadanMin || 0, rule.hijriShift || 0, elevation].join('/') : '';
    const id = [y, lat, lng, zone, key, angle, interval].join('|');
    if (!twilight.has(id)) {
      if (twilight.size >= 64) twilight.clear();
      twilight.set(id, []);
    }
    const times = twilight.get(id);
    return i => {
      if (times[i] === undefined) {
        const { m, d, tz, t } = days[i];
        times[i] = E.twilightTime({ y, m, d, tz, lat, lng }, key, rule, t.maghrib);
      }
      return times[i];
    };
  }

  // لا يحتاج جدول المدن إلا إلى أيام الشهر، بينما يحتاج منحنى العاصمة إلى السنة كاملة.
  const offsets = new Map(), others = new Map();
  function offsetOf(zone, y, m, d) {
    const key = [zone, y, m, d].join('|');
    if (offsets.size > 12000) offsets.clear();
    if (!offsets.has(key)) offsets.set(key, E.zoneOffset(zone, y, m, d));
    return offsets.get(key);
  }
  // مدن المقارنة تُحسب عند سطح البحر، فارتفاع المكان لا ينتقل إليها.
  function seriesOf(p, indices) {
    const q = params(), { days } = year();
    const key = [state.y, p.lat, p.lng, p.zone, q.fajr, q.isha, q.ishaMin, q.ramadanMin, q.hijriShift, state.asr].join('|');
    if (!others.has(key)) {
      if (others.size >= 90) others.clear();
      others.set(key, []);
    }
    const out = others.get(key);
    for (const i of indices || days.keys()) {
      if (out[i]) continue;
      const { m, d } = days[i];
      const r = E.compute({ y: state.y, m, d, lat: p.lat, lng: p.lng, tz: offsetOf(p.zone, state.y, m, d), asr: state.asr, ...q });
      out[i] = Object.fromEntries(PRAYERS.map(([k]) => [k, r[k].time]));
    }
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

  return { params, hijriOn, hijriBasis, direction, timeOf, minuteOf, extra, tableTime, tableMinute, extraLabel, extraNote, offset, at, year, tableDays, tableOn, timesOn, dayTime, estimateNote, offsetOf, seriesOf, methodTime, refCity, dayIndex, turningPoints };
})();
