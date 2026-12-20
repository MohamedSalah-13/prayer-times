// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerState = (() => {
  const E = PrayerEngine;
  const { CITIES, METHODS, NAME } = PrayerCatalog;
  const { $, iso } = PrayerUI;

  // ---------- الحالة ----------
  const myZone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return 'UTC' } })();
  let followToday = true;
  const state = {
    city: (CITIES.find(c => c.zone === myZone) || CITIES[0]).id,
    lat: 0, lng: 0, zone: myZone, place: '', found: false, cc: '', ref: '',
    ramadanIsha: E.hasHijri,
    method: 'egypt', fajr: 18, isha: 17, asr: 1, prayer: 'fajr', dst: true,
    // nearest لأقرب دقيقة، أو safe للتقريب الاحتياطي في المواقيت المعروضة بالدقيقة.
    rounding: 'nearest',
    // دقائق الاحتياط التي تُضاف إلى كل موعد في الجدول، وتُطرح إن كانت سالبة.
    adjust: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  };
  const useCity = id => {
    const c = CITIES.find(c => c.id === id);
    if (!c) return false;
    Object.assign(state, { city: c.id, lat: c.lat, lng: c.lng, zone: c.zone, place: c.name, method: c.method, found: false, cc: c.cc });
    return true;
  };
  function validZone(zone) {
    if (!zone) return false;
    try { return isFinite(E.zoneOffset(zone, 2026, 1, 1)) } catch { return false }
  }
  // مكان جاء من البحث بالاسم أو من رابط: found تعني أنه مكان عام يصح حفظه في الرابط
  function usePlace(name, lat, lng, zone, method, cc) {
    if (!String(lat ?? '').trim() || !String(lng ?? '').trim()) return false;
    if (!(Math.abs(lat) <= 66) || !(Math.abs(lng) <= 180) || !validZone(zone)) return false;
    Object.assign(state, { city: 'other', place: String(name).slice(0, 80) || 'المكان المختار', lat: +(+lat).toFixed(4), lng: +(+lng).toFixed(4), zone, found: true, cc: /^[A-Z]{2}$/.test(cc || '') ? cc : '' });
    if (method) state.method = method;
    return true;
  }

  useCity(state.city);
  // الرابط يحفظ الاختيار ومعه المكان الذي جاء من البحث. الإحداثيات المكتوبة باليد أو المأخوذة من الجهاز لا تُكتب فيه
  (() => {
    const q = new URLSearchParams(location.hash.slice(1));
    const invalid = [];
    if (q.has('c')) {
      if (!useCity(q.get('c'))) invalid.push('المدينة');
    } else if (q.has('z') || q.has('lat') || q.has('lng')) {
      if (!usePlace(q.get('n') || '', q.get('lat'), q.get('lng'), q.get('z'), 'mwl', q.get('cc'))) invalid.push('الموقع');
    }
    if (CITIES.some(c => c.id === q.get('r'))) state.ref = q.get('r');
    const date = E.parseDate(q.get('d'));
    followToday = !date;
    Object.assign(state, date || E.localDate(state.zone));
    if (q.has('d') && !date) invalid.push('التاريخ');
    if (Object.hasOwn(METHODS, q.get('m')) || q.get('m') === 'custom') state.method = q.get('m');
    else if (q.has('m')) invalid.push('طريقة الحساب');
    if (q.get('ramadan') === '0') state.ramadanIsha = false;
    for (const k of ['fajr', 'isha']) {
      if (!q.has(k[0])) continue;
      const v = +q.get(k[0]);
      if (v >= 9 && v <= 21 && Number.isInteger(v * 10)) state[k] = v;
      else invalid.push('زاوية ' + NAME[k]);
    }
    if (q.get('a') === '2') state.asr = 2;
    if (q.get('round') === 'safe') state.rounding = 'safe';
    else if (q.has('round')) invalid.push('التقريب');
    if (q.has('adj')) {
      const adjust = E.parseAdjust(q.get('adj'));
      if (adjust) state.adjust = adjust;
      else invalid.push('دقائق الاحتياط');
    }
    if (Object.hasOwn(NAME, q.get('p'))) state.prayer = q.get('p');
    else if (q.has('p')) invalid.push('الصلاة');
    if (invalid.length) $('inputNote').textContent = 'استُخدمت القيم الافتراضية للبيانات غير الصالحة في الرابط (' + invalid.join('، ') + ').';
    if (q.get('dst') === '0') state.dst = false;
  })();
  const saveHash = () => {
    const q = new URLSearchParams();
    if (state.city !== 'other') q.set('c', state.city);
    else if (state.found) { q.set('n', state.place); q.set('lat', state.lat); q.set('lng', state.lng); q.set('z', state.zone); if (state.cc) q.set('cc', state.cc) }
    if (!followToday) q.set('d', iso(state));
    q.set('m', state.method);
    if (E.hasHijri && !state.ramadanIsha) q.set('ramadan', '0');
    if (state.method === 'custom') { q.set('f', state.fajr); q.set('i', state.isha) }
    if (state.asr === 2) q.set('a', '2');
    if (state.rounding === 'safe') q.set('round', 'safe');
    if (E.adjustText(state.adjust)) q.set('adj', E.adjustText(state.adjust));
    q.set('p', state.prayer);
    if (!state.dst) q.set('dst', '0');
    if (state.ref) q.set('r', state.ref);
    history.replaceState(null, '', '#' + q);
  };

  let refresh;
  function onChange(handler) { refresh = handler }

  // يتبع «اليوم» المنطقة الزمنية للمكان، بينما يظل التاريخ المختار يدويًا ثابتًا.
  function selectDate(date) {
    const { y, m } = state;
    followToday = !date;
    Object.assign(state, date || E.localDate(state.zone));
    $('inputNote').textContent = '';
    refresh(y !== state.y ? 'all' : m !== state.m ? 'month' : 'day');
  }
  function placeChanged() {
    state.dst = true;
    if (followToday) Object.assign(state, E.localDate(state.zone));
    $('inputNote').textContent = '';
    refresh();
  }

  // هل تتبع الصفحة «اليوم» في المكان، أم ثُبّت تاريخها في الرابط؟
  const following = () => followToday;

  return { state, myZone, useCity, usePlace, validZone, saveHash, selectDate, placeChanged, onChange, following };
})();
