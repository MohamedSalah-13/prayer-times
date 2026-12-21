// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// محرك الحساب: دوال حسابية خالصة، لا تمس الصفحة. يفحصه check.mjs
const PrayerEngine = (() => {
  const RAD = Math.PI / 180;
  const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD), tan = d => Math.tan(d * RAD);
  const asin = x => Math.asin(x) / RAD, acos = x => Math.acos(x) / RAD;
  const fix = (a, n) => ((a % n) + n) % n;

  // اليوم اليولياني عند منتصف الليل بتوقيت غرينتش
  const julian = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 2440587.5;

  // ميل الشمس بالدرجات ومعادلة الزمن بالساعات (معادلات المرصد البحري الأمريكي المختصرة)
  function sun(jd) {
    const D = jd - 2451545;
    const g = fix(357.529 + 0.98560028 * D, 360);
    const q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    const e = 23.439 - 0.00000036 * D;
    const ra = fix(Math.atan2(cos(e) * sin(L), cos(L)) / RAD, 360) / 15;
    let eqt = q / 15 - ra;
    eqt -= 24 * Math.round(eqt / 24);
    return { decl: asin(sin(e) * sin(L)), eqt, longitude: L, obliquity: e };
  }

  // عيّنة الأنالِمّا عند الظهر الشمسي المتوسط كل يوم، مستقلة عن توقيت الساعة.
  function analemmaPoint(y, m, d, lng) {
    const { decl, eqt } = sun(julian(y, m, d) + .5 - lng / 360);
    return { decl, minutes: eqt * 60, apparent: 12 + eqt };
  }

  // نعزل حد المعادلة مع تثبيت الميل وزاوية الساعة. يرث العشاء الثابت قيمة المغرب.
  function equationImpact(event) {
    if (!Number.isFinite(event.time)) return null;
    return { baseline: event.time + event.eqt, shift: -event.eqt * 3600 };
  }

  // يبدأ كل ربع فلكي عند عبور طول الشمس الظاهري مضاعفًا لـ90 درجة.
  function seasonEvents(y, zone) {
    const jan = julian(y, 1, 1);
    return [0, 90, 180, 270].map((target, quarter) => {
      let jd = julian(y, 3 + quarter * 3, 21);
      for (let i = 0; i < 5; i++) {
        const error = fix(sun(jd).longitude - target + 180, 360) - 180;
        jd -= error / .98564736;
      }
      const instant = Date.UTC(y, 0, 1) + (jd - jan) * 864e5;
      const index = Math.floor(jd - jan + offsetAt(zone, instant) / 24);
      return { quarter, instant, index };
    });
  }

  // نعتمد تاريخ الانتقال المحلي لعنوان اليوم، ونرسم موضع الأرض عند الزوال الشمسي.
  function seasonDay(y, lat, day, index, events) {
    const { m, d, t, tz } = day;
    const position = sun(julian(y, m, d) + (t.dhuhr - tz) / 24);
    const quarter = events.reduce((q, e) => index >= e.index ? e.quarter : q, 3);
    return {
      ...position, quarter, north: quarter, south: (quarter + 2) % 4,
      noonAltitude: 90 - Math.abs(lat - position.decl),
      daylight: t.maghrib - t.sunrise,
    };
  }

  // أيام الانقلابات مرقّمة من أول يناير: انقلاب ديسمبر السابق برقم سالب، ثم انقلابا السنة.
  // kind صفر ليونيو وواحد لديسمبر. يتبع طرفُ يناير انقلابَ ديسمبر الذي سبقه.
  function solsticeDays(y, zone) {
    const events = seasonEvents(y, zone), before = seasonEvents(y - 1, zone)[3];
    const length = (Date.UTC(y, 0, 1) - Date.UTC(y - 1, 0, 1)) / 864e5;
    return [{ kind: 1, index: before.index - length }, { kind: 0, index: events[1].index }, { kind: 1, index: events[3].index }];
  }

  // أطراف الشروق والغروب وطول النهار في سنة. rise و set ساعات كل يوم بعد استبعاد قفزات الساعة.
  // السنة حلقة كما في المنحنى السنوي. gap عدد الأيام بين الطرف وأقرب انقلاب، والسالب قبله.
  function edgeExtremes(rise, set, solstices) {
    const n = rise.length, length = rise.map((time, i) => set[i] - time);
    function pick(values, sign) {
      let i = -1;
      values.forEach((v, j) => { if (Number.isFinite(v) && (i < 0 || sign * (v - values[i]) > 0)) i = j });
      // أقصى قيمة بجوار يوم غائب هي حدّ انقطاع السلسلة، لا طرف حقيقي.
      if (i < 0 || !Number.isFinite(values[(i + 1) % n]) || !Number.isFinite(values[(i + n - 1) % n])) return null;
      const near = solstices.reduce((a, b) => Math.abs(i - b.index) < Math.abs(i - a.index) ? b : a);
      return { i, kind: near.kind, gap: i - near.index };
    }
    return {
      earlyRise: pick(rise, -1), lateRise: pick(rise, 1), earlySet: pick(set, -1), lateSet: pick(set, 1),
      longest: pick(length, 1), shortest: pick(length, -1), missing: length.filter(v => !Number.isFinite(v)).length,
    };
  }

  // أبعد خط عرض تقبله الصفحة. عند القطب نفسه لا معنى لخط الطول ولا للزوال.
  const LATITUDE_LIMIT = 89;

  // ارتفاع الشمس وقت العصر: ظل الشيء = factor من طوله + ظله عند الزوال
  // إذا بقيت الشمس تحت الأفق وقت الزوال، كما في الليل القطبي، فلا ظل ولا عصر.
  const asrAltitude = (factor, lat, decl) => {
    const zenith = Math.abs(lat - decl);
    return zenith < 90 ? Math.atan(1 / (factor + tan(zenith))) / RAD : NaN;
  };

  // التاريخ المدني في منطقة المكان، حتى لو كان يوم الجهاز مختلفًا.
  function localDate(zone, now = new Date()) {
    const { y, m, d } = localNow(zone, +now);
    return { y, m, d };
  }
  // التاريخ والساعة في منطقة المكان عند لحظة بعينها. hours ساعات منذ منتصف ليل ذلك اليوم بساعته.
  function localNow(zone, instant) {
    const t = new Date(instant + offsetAt(zone, instant) * 36e5);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(),
      hours: t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600 };
  }
  function parseDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [y, m, d] = value.split('-').map(Number);
    if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
    return { y, m, d };
  }

  // دقائق الاحتياط: عدد صحيح من الدقائق يضيفه المستخدم إلى كل موعد في جدوله. تُكتب في الرابط بهذا الترتيب.
  const ADJUSTED = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ADJUST_LIMIT = 30;
  function parseAdjust(value) {
    if (!/^-?\d{1,2}(_-?\d{1,2}){5}$/.test(value)) return null;
    const minutes = value.split('_').map(Number);
    if (minutes.some(n => Math.abs(n) > ADJUST_LIMIT)) return null;
    // الجمع مع الصفر يحوّل الصفر السالب إلى صفر عادي.
    return Object.fromEntries(ADJUSTED.map((key, i) => [key, minutes[i] + 0]));
  }
  const adjustText = adjust => ADJUSTED.some(key => adjust[key]) ? ADJUSTED.map(key => adjust[key] || 0).join('_') : '';

  // في التقريب الاحتياطي يتأخر ما يبدأ به وقت العبادة إلى الدقيقة التالية،
  // ويتقدّم ما ينتهي به، وهو الشروق والإمساك عند الفجر، إلى الدقيقة السابقة.
  const SAFE = { fajr: 1, sunrise: -1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1, imsak: -1 };
  const safeDirection = key => SAFE[key] || 0;
  // نتسامح مع جزء من مليون من الوحدة حتى لا يقفز موعد يقع على رأس الدقيقة تمامًا.
  function whole(value, direction = 0) {
    const steps = direction > 0 ? Math.ceil(value - 1e-6) : direction < 0 ? Math.floor(value + 1e-6) : Math.round(value);
    // الجمع مع الصفر يحوّل الصفر السالب إلى صفر عادي.
    return steps + 0;
  }
  const wholeMinutes = (hours, direction = 0) => whole(hours * 60, direction);

  function clock(hours, step = 60, axis = false, direction = 0) {
    const pad = n => String(n).padStart(2, '0');
    if (!isFinite(hours)) return '—';
    const rounded = whole(hours * 3600 / step, direction) * step;
    const t = ((rounded % 86400) + 86400) % 86400;
    const day = Math.floor(rounded / 86400);
    const H = Math.floor(t / 3600), M = Math.floor(t % 3600 / 60), S = t % 60;
    return `${H % 12 || 12}:${pad(M)}${step < 60 ? ':' + pad(S) : ''} ${H < 12 ? 'ص' : 'م'}` + (axis || !day ? '' : day > 0 ? ' (اليوم التالي)' : ' (اليوم السابق)');
  }
  const hijriFormat = (() => {
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
      return f.resolvedOptions().calendar === 'islamic-umalqura' ? f : null;
    } catch { return null }
  })();

  // تُستخدم التواريخ نفسها للإمساكية ولحساب العشاء في كل المدن.
  const hijriCache = new Map();
  function hijriDate(y, m, d) {
    if (!hijriFormat) return null;
    const key = Date.UTC(y, m - 1, d, 12);
    if (!hijriCache.has(key)) {
      if (hijriCache.size >= 1500) hijriCache.clear();
      const parts = {};
      for (const { type, value } of hijriFormat.formatToParts(key)) parts[type] = parseInt(value);
      hijriCache.set(key, { y: parts.year, m: parts.month, d: parts.day });
    }
    return hijriCache.get(key);
  }

  function daySolver(o) {
    const jd0 = julian(o.y, o.m, o.d) - o.tz / 24, base = 12 + o.tz - o.lng / 15;
    const sinLat = sin(o.lat), cosLat = cos(o.lat);
    // موقع الشمس يُحسب عند لحظة الصلاة نفسها، فيُعاد الحساب حتى يستقر
    function solve(guess, sign, altOf) {
      const fixed = typeof altOf === 'number';
      let t = guess, r;
      for (let i = 0; i < 4; i++) {
        const s = sun(jd0 + t / 24), alt = fixed ? altOf : altOf ? altOf(s.decl) : null;
        const cosH = alt != null ? (sin(alt) - sinLat * sin(s.decl)) / (cosLat * cos(s.decl)) : 1;
        const H = Math.abs(cosH) > 1 ? NaN : acos(cosH);
        r = { decl: s.decl, eqt: s.eqt, noon: base - s.eqt, alt, cosH, H, sign, time: base - s.eqt + sign * H / 15 };
        if (!isFinite(r.time)) break;
        t = r.time;
      }
      // قرب طرفي المسار قد تفوّت المحاولة الأولى عبورًا قصيرًا للشفق أو الأفق.
      if (!fixed || !Number.isFinite(r.alt)) return r;
      if (Math.abs(o.lat) < 80 && r.H >= 5 && r.H < 175) return r;
      // لا نحتاج بحثًا دقيقًا إذا ابتعدت الزاوية كثيرًا عن مجال الشمس في هذا اليوم.
      if ((Math.abs(r.cosH) - 1) * cosLat > .04) return r;
      const time = solarCrossings(o, solve(12, 0, null).time, sign < 0).crossing(-r.alt);
      if (!Number.isFinite(time)) return { ...r, time, H: NaN };
      const position = sun(jd0 + time / 24);
      const noon = base - position.eqt, H = sign * (time - noon) * 15;
      return { ...r, ...position, time, noon, H, cosH: cos(H) };
    }
    return solve;
  }

  // تبدأ الليلة الهجرية عند المغرب، فتتبع تاريخ نهار الغد.
  // hijriShift أيام يصحّح بها المستخدم تقويم أم القرى. الموجب يعني أن الشهر بدأ في بلده قبلها.
  function ishaInterval(date, rule) {
    const tomorrow = date.d + 1 + (rule.hijriShift || 0);
    return rule.ramadanMin && hijriDate(date.y, date.m, tomorrow)?.m === 9 ? rule.ramadanMin : rule.ishaMin;
  }
  const dawn = (solve, angle) => solve(5, -1, -angle);
  const dusk = (solve, angle) => solve(19, 1, -angle);

  // في مقارنة الطرق نحتاج إلى موعد واحد فقط، والغروب محسوب مسبقًا.
  function twilightTime(o, key, rule, sunset) {
    if (key === 'fajr') return dawn(daySolver(o), rule.fajr).time;
    const minutes = ishaInterval(o, rule);
    return minutes ? sunset + minutes / 60 : dusk(daySolver(o), rule.isha).time;
  }

  // انخفاض الأفق الهندسي بالدرجات عند النظر إلى سطح البحر من ارتفاع بالمتر.
  function horizonDip(height) {
    if (!Number.isFinite(height) || height < 0) throw new RangeError('Invalid observer height');
    const radius = 6371000;
    return acos(radius / (radius + height));
  }

  function horizonEdges(solve, alt) {
    return { sunrise: solve(6, -1, alt), maghrib: solve(18, 1, alt) };
  }

  // نثبّت تصحيح الانكسار ونصف قطر القرص، ونغيّر الأفق المرئي وحده في تجربة الارتفاع.
  function elevationEdges(o, height, solve = daySolver(o)) {
    return horizonEdges(solve, -0.833 - horizonDip(height));
  }

  // انكسار الحافة العليا عند أفق مفتوح بالدقائق القوسية، وقيمته 34 عند الضغط والحرارة المرجعيين.
  function refractionArc(temperature, pressure) {
    if (!Number.isFinite(temperature) || temperature < -30 || temperature > 50 ||
        !Number.isFinite(pressure) || pressure < 800 || pressure > 1050) {
      throw new RangeError('Outside the atmospheric simulation range');
    }
    return 34 * (pressure / 1010) * (283 / (273 + temperature));
  }
  // نغيّر انكسار الحافة العليا وحده، ونحافظ على زاوية الصفحة المقربة عند المرجع.
  function refractionEdges(o, temperature, pressure) {
    const arcmin = refractionArc(temperature, pressure);
    return { arcmin, ...horizonEdges(daySolver(o), -0.833 - horizonDip(o.elevation ?? 0) - (arcmin - 34) / 60) };
  }

  // o: y m d lat lng tz، fajr و isha زاويتان تحت الأفق، ishaMin دقائق بعد المغرب بدل الزاوية، asr 1 أو 2
  // elevation ارتفاع الراصد بالمتر فوق أفق مفتوح، وصفر افتراضيًا. يغيّر الشروق والمغرب وما يتبع المغرب بفاصل ثابت.
  // air حرارة وضغط تجريبيان { temperature, pressure }، والمرجع افتراضيًا.
  function compute(o) {
    const solve = daySolver(o);
    const lift = o.air ? (refractionArc(o.air.temperature, o.air.pressure) - 34) / 60 : 0;
    const { sunrise, maghrib } = horizonEdges(solve, -0.833 - horizonDip(o.elevation ?? 0) - lift);
    const out = {
      fajr: dawn(solve, o.fajr),
      sunrise,
      dhuhr: solve(12, 0, null),
      asr: solve(15, 1, decl => asrAltitude(o.asr || 1, o.lat, decl)),
      maghrib,
    };
    const minutes = ishaInterval(o, o);
    out.isha = minutes
      ? { ...out.maghrib, fixed: minutes, time: out.maghrib.time + minutes / 60 }
      : dusk(solve, o.isha);
    return out;
  }

  // نطبّق التغييرات واحدًا بعد الآخر على اليوم نفسه، فنصيب كل تغيير هو الفرق عمّا قبله ومجموعها هو الفرق الكلي.
  // إذا غاب الموعد في إحدى الخطوات تعذّر نصيبها ونصيب التي تليها، ويبقى الفرق الكلي بين الطرفين.
  function stepwise(origin, changes) {
    let o = origin, before = compute(origin);
    return changes.map(change => {
      o = { ...o, ...change };
      const times = compute(o), last = before;
      before = times;
      return { times, gaps: Object.fromEntries(ADJUSTED.map(key => [key, minuteGap(times[key].time, last[key].time)])) };
    });
  }

  // أقصر إزاحة شرقًا أو غربًا حتى لا يتحوّل عبور خط 180° إلى فرق يوم كامل.
  function longitudeShift(from, to) {
    const delta = to - from;
    return delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta;
  }
  function locationTimes(origin, lat, lng) {
    if (!Number.isFinite(lat) || Math.abs(lat) > LATITUDE_LIMIT || !Number.isFinite(lng) || Math.abs(lng) > 180) {
      throw new RangeError('Coordinates outside the supported range');
    }
    const shift = longitudeShift(origin.lng, lng);
    return compute({ ...origin, lat, lng: origin.lng + shift });
  }

  // عند ثبات المكان: الوقت = ثابت − معادلة الزمن ± H/15 + فاصل العشاء.
  // نحسب الفروق قبل تقريب المواقيت. في العشاء الثابت نستخدم قيم المغرب الموروثة منه.
  function dailyChange(today, yesterday) {
    if (!Number.isFinite(today.time) || !Number.isFinite(yesterday.time)) return null;
    const decl = today.sign * (today.H - yesterday.H) * 240;
    const eqt = (yesterday.eqt - today.eqt) * 3600;
    const interval = ((today.fixed || 0) - (yesterday.fixed || 0)) * 60;
    const solar = decl + eqt;
    return { decl, eqt, solar, interval, total: solar + interval };
  }

  // فرق التوقيت عن غرينتش بالساعات في ذلك اليوم، ومنه التوقيت الصيفي، من جداول المتصفح نفسه
  const formats = Object.create(null);
  function browserOffset(zone, instant) {
    const f = formats[zone] ||= new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const t = Math.floor(instant / 60000) * 60000, p = {};
    for (const { type, value } of f.formatToParts(t)) p[type] = +value;
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t) / 36e5;
  }
  // بلاد غيّرت توقيتها القانوني في 2026، والمتصفح الذي لم تُحدَّث جداوله يخطئ فيها ساعة كاملة.
  // لكل منطقة لحظة التغيير بتوقيت غرينتش والفرق بعدها، من أخبار جداول المناطق الزمنية (tzdb) حتى إصدار 2026f.
  // عاد المغرب إلى غرينتش طوال السنة، وثبتت مقاطعات كندية على توقيتها الصيفي، وتبقى كوبا عليه حتى نوفمبر 2027.
  const morocco = { from: Date.UTC(2026, 8, 20, 1), offset: 0 };
  const RECENT = {
    'Africa/Casablanca': morocco, 'Africa/El_Aaiun': morocco,
    'America/Vancouver': { from: Date.UTC(2026, 10, 1, 9), offset: -7 },
    'America/Edmonton': { from: Date.UTC(2026, 10, 1, 8), offset: -6 },
    'America/Inuvik': { from: Date.UTC(2026, 10, 1, 8), offset: -6 },
    'America/Winnipeg': { from: Date.UTC(2026, 10, 1, 7), offset: -5 },
    'America/Havana': { from: Date.UTC(2026, 10, 1, 5), to: Date.UTC(2027, 10, 7, 5), offset: -4 },
  };
  // المتصفح الذي يعرف التغيير يُترك لجداوله، فقد تحمل تغييرًا أحدث.
  function offsetAt(zone, instant) {
    const change = RECENT[zone];
    if (change && instant >= change.from && instant < (change.to ?? Infinity)) {
      change.missed ??= browserOffset(zone, change.from) !== change.offset;
      if (change.missed) return change.offset;
    }
    return browserOffset(zone, instant);
  }
  function zoneOffset(zone, y, m, d) {
    const noon = Date.UTC(y, m - 1, d, 12);
    return offsetAt(zone, noon - offsetAt(zone, noon) * 36e5);
  }

  // نصيب الفجر والعشاء من ليل خط العرض 45° في النصف نفسه من الأرض، والعصر من نصف نهاره الثاني.
  // تتحقق العلامات كلها هناك طوال السنة، لأن الشمس تنزل فيه حتى أكبر زاوية تقبلها الصفحة.
  const PARALLEL = 45;
  function parallelDay(o) {
    const at = { ...o, lat: o.lat < 0 ? -PARALLEL : PARALLEL, elevation: 0 }, day = compute(at);
    const t = Object.fromEntries(ADJUSTED.map(key => [key, day[key].time]));
    const before = elevationEdges({ ...at, d: o.d - 1 }, 0).maghrib.time - 24;
    const after = elevationEdges({ ...at, d: o.d + 1 }, 0).sunrise.time + 24;
    return { t, share: {
      fajr: (t.sunrise - t.fajr) / (t.sunrise - before),
      isha: (t.isha - t.maghrib) / (after - t.maghrib),
      asr: (t.asr - t.dhuhr) / (t.maghrib - t.dhuhr),
    } };
  }

  // نستخدم غروب أمس وشروق اليوم للفجر، وغروب اليوم وشروق الغد للعشاء.
  // ساعات العملية كلها على توقيت ثابت ثم نطبّق توقيت المكان لحظة كل تقدير.
  function latitudeEstimates(o, today, zone) {
    const base = Date.UTC(o.y, o.m - 1, o.d), height = o.elevation ?? 0;
    const local = t => t - o.tz + offsetAt(zone, base + (t - o.tz) * 36e5);
    const yesterday = elevationEdges({ ...o, d: o.d - 1 }, height);
    const tomorrow = elevationEdges({ ...o, d: o.d + 1 }, height);
    let model;
    function portions(start, end, morning, angle) {
      const duration = end - start;
      if (!(duration > 0 && duration < 24)) return null;
      const at = fraction => local(morning ? end - duration * fraction : start + duration * fraction);
      model ||= parallelDay(o);
      return { start: local(start), end: local(end), duration,
        half: at(.5), seventh: at(1 / 7), angle: at(angle / 60), parallel: at(model.share[morning ? 'fajr' : 'isha']) };
    }
    return {
      fajr: portions(yesterday.maghrib.time - 24, today.sunrise.time, true, o.fajr),
      isha: today.isha.fixed ? null : portions(today.maghrib.time, tomorrow.sunrise.time + 24, false, o.isha),
    };
  }

  // تقديرات الجداول لما لا تتحقق علامته في يوم واحد. t ساعات اليوم المحسوبة، والناتج المواعيد المقدَّرة وحدها.
  // الساعات بتوقيت ظهر اليوم كبقية الجدول، فتبقى لحظتها صحيحة في ملف التقويم.
  // half وseventh وangle أجزاء من ليل المكان، فلا تقدّر إلا الفجر والعشاء عند وجود الغروب والشروق حولهما.
  // parallel تقيس على خط العرض 45°: بنسبة ليله حين يوجد ليل، وبمواقيته كلها يوم يغيب الشروق أو الغروب.
  function estimateTimes(o, t, rule) {
    const lost = key => !Number.isFinite(t[key]), out = {};
    if (!rule || !ADJUSTED.some(lost)) return out;
    const parallel = rule === 'parallel', model = parallel ? parallelDay(o) : null;
    if (lost('sunrise') || lost('maghrib')) {
      if (parallel) for (const key of ADJUSTED) if (key !== 'dhuhr') out[key] = model.t[key];
      return out;
    }
    const height = o.elevation ?? 0;
    const share = (key, angle) => parallel ? model.share[key] : rule === 'half' ? .5 : rule === 'seventh' ? 1 / 7 : angle / 60;
    if (lost('fajr')) {
      let start = elevationEdges({ ...o, d: o.d - 1 }, height).maghrib.time - 24;
      // أول ليلة بعد نهار قطبي لا غروب قبلها، فنقيس نصفها الآخر على شروقها حول منتصف الليل الشمسي.
      if (parallel && !(start < t.sunrise)) start = 2 * (t.dhuhr - 12) - t.sunrise;
      if (start < t.sunrise) out.fajr = t.sunrise - (t.sunrise - start) * share('fajr', o.fajr);
    }
    if (lost('isha')) {
      let end = elevationEdges({ ...o, d: o.d + 1 }, height).sunrise.time + 24;
      if (parallel && !(end > t.maghrib)) end = 2 * (t.dhuhr + 12) - t.maghrib;
      if (end > t.maghrib) out.isha = t.maghrib + (end - t.maghrib) * share('isha', o.isha);
    }
    if (parallel && lost('asr')) out.asr = t.dhuhr + (t.maghrib - t.dhuhr) * model.share.asr;
    return out;
  }

  // نقسم الزمن المنقضي بين الغروب والفجر قبل التقريب، ثم نقرأ الساعة المحلية عند كل لحظة.
  // extra دقائق الاحتياط لكل موعد، فتُقسَّم الليلة ويُقدَّر الضحى من مواقيت الجدول نفسها.
  // fajr فجر الغد بساعته حين يكون في الجدول تقديرًا، وإلا حُسب بالزاوية.
  function nightTimes(o, today, zone, extra = {}, fajr = NaN) {
    const base = Date.UTC(o.y, o.m - 1, o.d);
    const tomorrow = { ...o, d: o.d + 1, tz: zoneOffset(zone, o.y, o.m, o.d + 1) };
    const more = key => (extra[key] || 0) / 60;
    const start = today.maghrib.time - o.tz + more('maghrib');
    const end = 24 + (Number.isFinite(fajr) ? fajr : dawn(daySolver(tomorrow), o.fajr).time) - tomorrow.tz + more('fajr');
    const offset = hours => offsetAt(zone, base + hours * 36e5);
    const local = hours => Number.isFinite(hours) ? hours + offset(hours) : NaN;
    const duration = end > start ? end - start : NaN;
    const night = {
      sunset: local(start), dawn: local(end), duration,
      midpoint: local(start + duration / 2), lastThird: local(start + duration * 2 / 3),
      clockShift: Number.isFinite(duration) ? offset(end) - offset(start) : 0,
    };

    // نافذة تقريبية للضحى في صباح اليوم المختار، مستقلة عن توفر فجر الغد.
    const from = today.sunrise.time - o.tz + more('sunrise') + 15 / 60;
    const to = today.dhuhr.time - o.tz + more('dhuhr') - 15 / 60;
    const duha = to > from ? { from: local(from), to: local(to), duration: to - from } : null;
    return { night, duha };
  }

  // المسافة بين نقطتين على سطح الأرض بالكيلومتر.
  function arcDistance(lat, lng, toLat, toLng) {
    const a = sin((toLat - lat) / 2) ** 2 + cos(lat) * cos(toLat) * sin((toLng - lng) / 2) ** 2;
    return 2 * 6371.0088 * Math.asin(Math.sqrt(a));
  }
  // اتجاه القبلة من الشمال الحقيقي مع عقارب الساعة، والمسافة إلى الكعبة على سطح الأرض بالكيلومتر
  const KAABA = { lat: 21.4225, lng: 39.8262 };
  function qibla(lat, lng) {
    const dLng = KAABA.lng - lng, top = sin(dLng), bottom = cos(lat) * tan(KAABA.lat) - sin(lat) * cos(dLng);
    return { dLng, top, bottom, bearing: fix(Math.atan2(top, bottom) / RAD, 360), distance: arcDistance(lat, lng, KAABA.lat, KAABA.lng) };
  }

  // ارتفاع الشمس واتجاهها (من الشمال مع عقارب الساعة) عند ساعة معينة من يوم o
  // عند السمت تمامًا قد يتجاوز المجموع الواحد بخطأ التقريب، فنقصره حتى لا يضيع الارتفاع.
  const altitude = (lat, decl, H) => asin(Math.max(-1, Math.min(1, sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(H))));
  function sunAt(o, hours) {
    const s = sun(julian(o.y, o.m, o.d) + (hours - o.tz) / 24), H = 15 * (hours - (12 + o.tz - o.lng / 15 - s.eqt));
    return {
      alt: altitude(o.lat, s.decl, H),
      az: fix(Math.atan2(-sin(H) * cos(s.decl), cos(o.lat) * sin(s.decl) - sin(o.lat) * cos(s.decl) * cos(H)) / RAD, 360),
    };
  }

  // إسقاط نقطة من القبة السماوية على الشاشة لناظر من خارجها، ونصف قطر القبة واحد.
  // turn الاتجاه الذي ينظر نحوه من الشمال مع عقارب الساعة، وtilt ارتفاع عينه عن مستوى الأفق.
  // x إلى اليمين وy إلى أعلى، وnear موجب للنقاط الأقرب إلى الناظر من مركز القبة.
  function domePoint(alt, az, turn, tilt) {
    const ahead = cos(alt) * cos(az - turn), up = sin(alt);
    return { x: cos(alt) * sin(az - turn), y: up * cos(tilt) + ahead * sin(tilt), near: up * sin(tilt) - ahead * cos(tilt) };
  }

  // الزوال الشمسي بالتوقيت العالمي وميل الشمس لحظته. لا يعتمد على خط العرض.
  function solarNoon(y, m, d, lng) {
    let ut = 12 - lng / 15, position;
    for (let i = 0; i < 4; i++) {
      position = sun(julian(y, m, d) + ut / 24);
      ut = 12 - lng / 15 - position.eqt;
    }
    return { ut, decl: position.decl };
  }
  // بُعد الشمس عن السمت عند زوال كل يوم من السنة، وأيام التعامد: أقرب زوال إلى لحظة تساوي الميل وخط العرض.
  // gap موجب إذا كانت الشمس جنوب السمت. closest أقرب يوم في السنة، ولو لم يحدث تعامد.
  function zenithYear(y, lat, lng) {
    const length = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;
    // يوم قبل السنة ويوم بعدها، حتى لا يضيع تعامد يقع بين سنتين قرب مدار الجدي.
    const all = Array.from({ length: length + 2 }, (_, i) => {
      const noon = solarNoon(y, 1, i, lng);
      return { ...noon, gap: lat - noon.decl };
    });
    const crossed = new Set();
    for (let i = 0; i <= length; i++) {
      const a = all[i].gap, b = all[i + 1].gap;
      if (a === 0 || a * b < 0) crossed.add(Math.abs(a) <= Math.abs(b) ? i : i + 1);
    }
    const noons = all.slice(1, -1);
    return {
      noons, days: [...crossed].map(i => i - 1).filter(i => i >= 0 && i < length),
      closest: noons.reduce((best, noon, i) => Math.abs(noon.gap) < Math.abs(noons[best].gap) ? i : best, 0),
    };
  }

  // النقطة التي تتعامد عليها الشمس عند لحظة (ملّي ثانية منذ 1970).
  function subsolar(instant) {
    const { decl, eqt } = sun(instant / 864e5 + 2440587.5);
    const hours = fix(instant / 36e5, 24);
    return { lat: decl, lng: fix(-15 * (hours - 12 + eqt) + 180, 360) - 180 };
  }
  // فترة اليوم من موقع الشمس وحده: H زاوية الساعة من −180 إلى 180، والصباح سالب.
  // الشروق هنا اسم للفترة من الشروق إلى الزوال، والعشاء اسم لليل حتى الفجر.
  function sunPeriod(lat, decl, H, rule, asr = 1) {
    const alt = altitude(lat, decl, H);
    if (alt >= -0.833) return H < 0 ? 'sunrise' : alt <= asrAltitude(asr, lat, decl) ? 'asr' : 'dhuhr';
    if (H < 0) return alt >= -rule.fajr ? 'fajr' : 'isha';
    if (!rule.ishaMin) return alt > -rule.isha ? 'maghrib' : 'isha';
    const cosH = (sin(-0.833) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
    // الفاصل الثابت يُقاس من الغروب. إذا لم يحدث غروب فلا مغرب يُقاس منه.
    return Math.abs(cosH) <= 1 && H - acos(cosH) < rule.ishaMin / 4 ? 'maghrib' : 'isha';
  }
  // امتدادات الفترات على خط عرض واحد: كل امتداد من زاوية ساعة إلى أخرى، وحدوده بالتنصيف لأقل من عُشر درجة.
  function periodRuns(lat, decl, rule, asr) {
    const kind = H => sunPeriod(lat, decl, H, rule, asr), runs = [{ from: -180, kind: kind(-180) }];
    for (let H = -180; H < 180; H += 2) {
      let now = runs.at(-1).kind;
      const next = kind(H + 2 === 180 ? 179.999 : H + 2);
      if (next === now) continue;
      let a = H, b = H + 2;
      while (b - a > .05) {
        const mid = (a + b) / 2;
        if (kind(mid) === now) a = mid; else b = mid;
      }
      runs.at(-1).to = b;
      runs.push({ from: b, kind: next });
    }
    runs.at(-1).to = 180;
    return runs;
  }

  // نبحث في نصف اليوم الشمسي المختار دون طي الساعات عند منتصف الليل.
  function solarCrossings(o, noon, morning) {
    const direction = morning ? -1 : 1;
    const altitude = t => sunAt(o, t).alt;
    // قرب القطب قد لا تبلغ الشمس زاوية مطلوبة. نحدّد أدنى ارتفاع قبل البحث عن العبور.
    function extremum(center, minimum) {
      let a = center - .5, b = center + .5;
      for (let i = 0; i < 24; i++) {
        const third = (b - a) / 3;
        if ((altitude(a + third) < altitude(b - third)) === minimum) b -= third;
        else a += third;
      }
      return (a + b) / 2;
    }
    const night = extremum(noon + direction * 12, true);
    // في التجربة القطبية قد تتزحزح القمة عن الزوال بفعل تغيّر الميل.
    const peak = Math.abs(o.lat) >= 80 ? extremum(noon, false) : noon;
    const low = altitude(night), high = altitude(peak);
    function crossing(depression) {
      const target = -depression;
      if (target < low || target > high) return NaN;
      let light = peak, dark = night;
      for (let i = 0; i < 26; i++) {
        const mid = (light + dark) / 2;
        if (altitude(mid) > target) light = mid;
        else dark = mid;
      }
      return (light + dark) / 2;
    }
    return { night, low, high, crossing };
  }

  function twilightWindow(o, times, morning) {
    const noon = times.dhuhr.time;
    const { night, low, high, crossing } = solarCrossings(o, noon, morning);
    const prayer = times[morning ? 'fajr' : 'isha'];
    const edge = times[morning ? 'sunrise' : 'maghrib'];
    const events = [0, 6, 12, 18].map(angle => ({ angle, time: crossing(angle) }));
    const dayEnd = high > 3 ? crossing(-3) : noon;
    const nightEnd = low < -22 ? crossing(22) : night;
    const bounds = [dayEnd, nightEnd, edge.time, prayer.time].filter(Number.isFinite);
    return { start: Math.min(...bounds), end: Math.max(...bounds), low, events, crossing };
  }

  // اللحظات التي تقع فيها الشمس في اتجاه معين، أو في عكسه فيشير الظل إليه، بين ساعتين من اليوم
  function alignments(o, bearing, from, to) {
    const out = [], off = (az, target) => fix(az - target + 180, 360) - 180;
    const targets = [[bearing, false], [bearing + 180, true]];
    let az = sunAt(o, from).az;
    for (let t = from; t + 1 / 60 <= to; t += 1 / 60) {
      const next = sunAt(o, t + 1 / 60).az;
      for (const [target, shadow] of targets) {
        const a = off(az, target), b = off(next, target);
        if (Math.abs(a) < 90 && Math.abs(b) < 90 && a * b <= 0 && a !== b) out.push({ time: t + a / (a - b) / 60, shadow });
      }
      az = next;
    }
    return out.sort((x, y) => x.time - y.time);
  }

  // نطرح الساعات قبل التقريب أو طيّ موعد العشاء بعد منتصف الليل.
  const minuteGap = (time, base) => Number.isFinite(time) && Number.isFinite(base) ? (time - base) * 60 : NaN;
  return { LATITUDE_LIMIT, minuteGap, dailyChange, localDate, localNow, parseDate, ADJUST_LIMIT, parseAdjust, adjustText, clock, safeDirection, wholeMinutes, hijriDate, hasHijri: !!hijriFormat, julian, sun, analemmaPoint, equationImpact, seasonEvents, seasonDay, solsticeDays, edgeExtremes, asrAltitude, compute, stepwise, horizonDip, elevationEdges, refractionArc, refractionEdges, locationTimes, longitudeShift, twilightTime, twilightWindow, zoneOffset, nightTimes, latitudeEstimates, estimateTimes, KAABA, qibla, arcDistance, sunAt, domePoint, solarNoon, zenithYear, subsolar, sunPeriod, periodRuns, alignments };
})();
if (typeof module !== 'undefined') module.exports = PrayerEngine;
