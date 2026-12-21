// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerState = (() => {
  const E = PrayerEngine;
  const { CITIES, METHODS, NAME, ESTIMATES } = PrayerCatalog;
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
    // ارتفاع المكان بالمتر فوق أفقه. يخصّ المكان، فيعود إلى الصفر مع اختيار مكان آخر.
    elevation: 0,
    // أيام تُضاف إلى تاريخ أم القرى ليوافق بلد المستخدم.
    hijri: 0,
    // قاعدة تقدير ما لا تتحقق علامته في الجداول، أو نص فارغ لتبقى شرطة.
    estimate: '',
    // simple للأقسام اليومية والقبلة وحدها، أو full لكل الأقسام.
    view: 'full',
  };
  const ELEVATION_LIMIT = 9000, HIJRI_LIMIT = 2;
  const useCity = id => {
    const c = CITIES.find(c => c.id === id);
    if (!c) return false;
    Object.assign(state, { city: c.id, lat: c.lat, lng: c.lng, zone: c.zone, place: c.name, method: c.method, found: false, cc: c.cc, elevation: 0 });
    return true;
  };
  function validZone(zone) {
    if (!zone) return false;
    try { return isFinite(E.zoneOffset(zone, 2026, 1, 1)) } catch { return false }
  }
  // مكان جاء من البحث بالاسم أو من رابط: found تعني أنه مكان عام يصح حفظه في الرابط
  function usePlace(name, lat, lng, zone, method, cc) {
    if (!String(lat ?? '').trim() || !String(lng ?? '').trim()) return false;
    if (!(Math.abs(lat) <= E.LATITUDE_LIMIT) || !(Math.abs(lng) <= 180) || !validZone(zone)) return false;
    Object.assign(state, { city: 'other', place: String(name).slice(0, 80) || 'المكان المختار', lat: +(+lat).toFixed(4), lng: +(+lng).toFixed(4), zone, found: true, cc: /^[A-Z]{2}$/.test(cc || '') ? cc : '', elevation: 0 });
    if (method) state.method = method;
    return true;
  }

  // يقرأ المكان من الرابط أو مما حُفظ على الجهاز. null إن لم يُذكر فيه مكان.
  // own تميّز إحداثيات المستخدم في المحفوظ على جهازه، فتبقى خارج الرابط بعد استرجاعها.
  function readPlace(q, kept, invalid = []) {
    const city = q.has('c');
    if (!city && !q.has('z') && !q.has('lat') && !q.has('lng')) return null;
    const done = city ? useCity(q.get('c')) : usePlace(q.get('n') || '', q.get('lat'), q.get('lng'), q.get('z'), 'mwl', q.get('cc'));
    if (!done) return false;
    if (!city && kept && q.get('own') === '1') state.found = false;
    if (q.has('h')) {
      const height = q.get('h');
      if (/^\d{1,4}$/.test(height) && +height <= ELEVATION_LIMIT) state.elevation = +height;
      else invalid.push('ارتفاع المكان');
    }
    return true;
  }
  // ما يحدد مواقيت المكان: الطريقة وزواياها والعصر والتقريب ودقائق الاحتياط وتصحيح التاريخ الهجري وقاعدة التقدير.
  // ما لم يُذكر يأخذ قيمته الافتراضية.
  function readRules(q, invalid = []) {
    Object.assign(state, { ramadanIsha: E.hasHijri && q.get('ramadan') !== '0', fajr: 18, isha: 17, asr: q.get('a') === '2' ? 2 : 1,
      rounding: q.get('round') === 'safe' ? 'safe' : 'nearest', adjust: E.parseAdjust('0_0_0_0_0_0'), hijri: 0, estimate: '' });
    if (Object.hasOwn(METHODS, q.get('m')) || q.get('m') === 'custom') state.method = q.get('m');
    else if (q.has('m')) invalid.push('طريقة الحساب');
    for (const k of ['fajr', 'isha']) {
      if (!q.has(k[0])) continue;
      const v = +q.get(k[0]);
      if (v >= 9 && v <= 21 && Number.isInteger(v * 10)) state[k] = v;
      else invalid.push('زاوية ' + NAME[k]);
    }
    if (q.has('round') && q.get('round') !== 'safe') invalid.push('التقريب');
    if (q.has('adj')) {
      const adjust = E.parseAdjust(q.get('adj'));
      if (adjust) state.adjust = adjust;
      else invalid.push('دقائق الاحتياط');
    }
    if (q.has('hj')) {
      if (/^-?[12]$/.test(q.get('hj'))) state.hijri = +q.get('hj');
      else invalid.push('تصحيح التاريخ الهجري');
    }
    if (Object.hasOwn(ESTIMATES, q.get('est'))) state.estimate = q.get('est');
    else if (q.has('est')) invalid.push('قاعدة التقدير');
  }

  useCity(state.city);
  // الرابط يحفظ الاختيار ومعه المكان الذي جاء من البحث. الإحداثيات المكتوبة باليد أو المأخوذة من الجهاز لا تُكتب فيه.
  // يُقدَّم الرابط على ما حُفظ في الجهاز. إذا لم يذكر الرابط مكانًا أخذنا المكان المحفوظ.
  (() => {
    const kept = new URLSearchParams(PrayerStorage.choices() || ''), linked = location.hash.length > 1;
    const q = linked ? new URLSearchParams(location.hash.slice(1)) : kept;
    const invalid = [];
    const place = readPlace(q, !linked, invalid);
    if (place === false) invalid.push(q.has('c') ? 'المدينة' : 'الموقع');
    if (place === null && linked) readPlace(kept, true);
    if (CITIES.some(c => c.id === q.get('r'))) state.ref = q.get('r');
    const date = E.parseDate(q.get('d'));
    followToday = !date;
    Object.assign(state, date || E.localDate(state.zone));
    if (q.has('d') && !date) invalid.push('التاريخ');
    readRules(q, invalid);
    if (Object.hasOwn(NAME, q.get('p'))) state.prayer = q.get('p');
    else if (q.has('p')) invalid.push('الصلاة');
    if (q.get('v') === 'simple') state.view = 'simple';
    if (invalid.length) $('inputNote').textContent = `استُخدمت القيم الافتراضية للبيانات غير الصالحة في ${linked ? 'الرابط' : 'الاختيارات المحفوظة'} (${invalid.join('، ')}).`;
    if (q.get('dst') === '0') state.dst = false;
  })();

  // own تُكتب فيما يُحفظ على الجهاز وحده، ولا يُمرَّر إلى الرابط.
  function writePlace(q, own) {
    if (state.city !== 'other') q.set('c', state.city);
    else if (state.found || own) {
      q.set('n', state.place); q.set('lat', state.lat); q.set('lng', state.lng); q.set('z', state.zone);
      if (state.cc) q.set('cc', state.cc);
      if (!state.found) q.set('own', '1');
    } else return;
    if (state.elevation) q.set('h', state.elevation);
  }
  function writeRules(q) {
    q.set('m', state.method);
    if (E.hasHijri && !state.ramadanIsha) q.set('ramadan', '0');
    if (state.method === 'custom') { q.set('f', state.fajr); q.set('i', state.isha) }
    if (state.asr === 2) q.set('a', '2');
    if (state.rounding === 'safe') q.set('round', 'safe');
    if (E.adjustText(state.adjust)) q.set('adj', E.adjustText(state.adjust));
    if (state.hijri) q.set('hj', state.hijri);
    if (state.estimate) q.set('est', state.estimate);
  }
  function choices(own) {
    const q = new URLSearchParams();
    writePlace(q, own);
    if (!followToday && !own) q.set('d', iso(state));
    writeRules(q);
    q.set('p', state.prayer);
    if (!state.dst) q.set('dst', '0');
    if (state.ref) q.set('r', state.ref);
    if (state.view === 'simple') q.set('v', 'simple');
    return String(q);
  }
  // فتح رابط لا يبدّل المحفوظ. يُكتب المحفوظ عندما يغيّر المستخدم شيئًا بعد فتح الصفحة.
  let last = null;
  const saveHash = () => {
    history.replaceState(null, '', '#' + choices(false));
    const own = choices(true);
    if (last !== null && own !== last && remembering()) PrayerStorage.saveChoices(own);
    last = own;
  };
  // وجود المحفوظ نفسه هو علامة التذكّر، فتتفق عليها كل نوافذ الصفحة.
  const remembering = () => PrayerStorage.choices() !== null;
  const remember = on => on ? PrayerStorage.saveChoices(choices(true)) : PrayerStorage.clearChoices();

  // المكان المفضل: مكانه وإعدادات مواقيته، دون التاريخ وما يخص العرض.
  function placeQuery() {
    const q = new URLSearchParams();
    writePlace(q, true);
    writeRules(q);
    return String(q);
  }
  function restorePlace(query) {
    const q = new URLSearchParams(query);
    if (!readPlace(q, true)) return false;
    readRules(q);
    return true;
  }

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

  return { state, ELEVATION_LIMIT, HIJRI_LIMIT, myZone, useCity, usePlace, validZone, saveHash, remember, remembering, placeQuery, restorePlace, selectDate, placeChanged, onChange, following };
})();
