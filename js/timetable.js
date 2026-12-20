// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// قراءة جدول مواقيت ملصوق ومقارنته بدقائق جدول الصفحة: دوال خالصة، لا تمس الصفحة. يفحصها check.mjs
const PrayerTimetable = (() => {
  const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  // سنة كاملة وزيادة. ما بعدها يُترك ويُذكر عدده.
  const LIMIT = 400;

  // أسماء الأعمدة في سطر العناوين. الاسم الذي لا يقابله موعد في الصفحة يأخذ عمودًا ويُتجاهل.
  const NAMES = {
    fajr: 'الفجر|فجر|الصبح|fajr|fadjr|subh',
    sunrise: 'الشروق|شروق|طلوع الشمس|sunrise|shuruq|shurooq|shorouk|chourouk',
    dhuhr: 'الظهر|ظهر|dhuhr|zuhr|duhr|dhuhur|zohr|dhohr',
    asr: 'العصر|عصر|asr',
    maghrib: 'المغرب|مغرب|maghrib|maghreb',
    isha: 'العشاء|عشاء|isha|ishaa|icha',
    '': 'الإمساك|الامساك|إمساك|امساك|imsak|منتصف الليل|midnight|الضحى|الغروب|sunset',
  };
  const WORDS = new Map(Object.entries(NAMES).flatMap(([key, words]) => words.split('|').map(word => [word, key])));
  // الأطول أولًا حتى لا يُقرأ «فجر» من داخل «الفجر».
  const NAME = new RegExp([...WORDS.keys()].sort((a, b) => b.length - a.length).join('|'), 'gi');
  const LETTER = /\p{L}/u;

  // التاريخ الكامل وحده يُقرأ من السطر. نطلب ما قبله في المطابقة نفسها لأن بعض المتصفحات لا تعرف النظر إلى الخلف.
  const DATE = /(^|\D)(?:(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}))(?!\d)/g;
  const MARK = 'ص(?:باحا?)?|م(?:ساءا?)?|[ap]\\.?\\s?m\\.?';
  // الثواني تُهمل. العلامة بعد الوقت لا تُقبل إن كانت بداية كلمة مثل «مغرب».
  const time = mark => new RegExp(`(^|[^\\d.:])(\\d{1,2})${mark}(\\d{2})(?::\\d{2})?(?![.:]?\\d)(?:\\s*(${MARK})(?![\\p{L}\\p{N}])|(?!\\p{L}))`, 'giu');
  const COLON = time(':'), DOT = time('\\.');

  // الأرقام العربية والفارسية تصير لاتينية، ويُحذف التشكيل والتطويل وعلامات الاتجاه.
  const normalize = text => String(text ?? '')
    .replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x6F0)
    .replace(/[\u0640\u064B-\u065F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/\u00A0/g, ' ');
  const valid = (y, m, d) => y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();

  // period هي ما لا يُعرف من الوقت: يوم كامل إن عُرف نصف اليوم، ونصف يوم إن كُتب بنظام 12 ساعة بلا علامة.
  function read(hours, minutes, mark) {
    if (hours > 23 || minutes > 59) return null;
    if (mark && hours >= 1 && hours <= 12) return { minute: (hours % 12 + (/^[مp]/i.test(mark) ? 12 : 0)) * 60 + minutes, period: 1440 };
    if (hours === 0 || hours > 12) return { minute: hours * 60 + minutes, period: 1440 };
    return { minute: hours % 12 * 60 + minutes, period: 720 };
  }

  // ترتيب الأعمدة من سطر عناوين يذكر الأسماء، إن وافق عددها عدد المواقيت في السطر.
  function header(lines, columns) {
    for (const line of lines) {
      const found = [];
      for (const match of line.matchAll(NAME)) {
        const before = line[match.index - 1] || ' ', after = line[match.index + match[0].length] || ' ';
        if (!LETTER.test(before) && !LETTER.test(after)) found.push(WORDS.get(match[0].toLowerCase()));
      }
      const keys = found.filter(Boolean);
      if (!keys.length || new Set(keys).size !== keys.length) continue;
      if (found.length === columns) return found;
      if (keys.length === columns) return keys;
    }
    return null;
  }
  // بلا عناوين: ستة أعمدة هي مواقيت اليوم، وخمسة بلا شروق، وسبعة يسبقها الإمساك.
  const byCount = n => n === 5 ? KEYS.filter(key => key !== 'sunrise') : n === 7 ? ['', ...KEYS] : Array.from({ length: n }, (_, i) => KEYS[i] || '');

  // كل سطر يوم. تتوالى الأيام من start، والسطر الذي يحمل تاريخًا كاملًا يبدأ العدّ منه.
  function parse(text, start) {
    const lines = normalize(text).split(/\r\n?|\n/).map(raw => {
      let date = null;
      const rest = raw.replace(DATE, (all, before, y, m, d, a, b, year) => {
        // اليوم قبل الشهر، إلا إذا استحال ذلك.
        const found = y ? valid(+y, +m, +d) && { y: +y, m: +m, d: +d }
          : valid(+year, +b, +a) ? { y: +year, m: +b, d: +a } : valid(+year, +a, +b) && { y: +year, m: +a, d: +b };
        date ||= found || null;
        return before + ' ';
      });
      return { date, rest };
    });
    // النقطة تفصل الساعة عن الدقيقة في جدول ليس فيه نقطتان. وإلا فهي كسر عشري في رقم آخر.
    const pattern = lines.some(({ rest }) => rest.search(COLON) >= 0) ? COLON : DOT;
    const rows = [], titles = [];
    for (const [i, { date, rest }] of lines.entries()) {
      if (!rest.trim()) continue;
      const times = [...rest.matchAll(pattern)].map(match => read(+match[2], +match[3], match[4])).filter(Boolean);
      if (times.length) rows.push({ line: i + 1, date, times });
      else titles.push(rest);
    }
    // عدد المواقيت في أغلب السطور هو عدد الأعمدة. السطر المخالف يُترك ويُذكر رقمه.
    const tally = new Map();
    for (const row of rows) tally.set(row.times.length, (tally.get(row.times.length) || 0) + 1);
    const columns = [...tally].reduce((best, next) => next[1] > best[1] || (next[1] === best[1] && next[0] > best[0]) ? next : best, [0, 0])[0];
    // السطر المتروك وسط الجدول يأخذ يومه، فلا تنزاح تواريخ ما بعده.
    let next = Date.UTC(start.y, start.m - 1, start.d), more = 0;
    const days = [], skipped = [];
    for (const { line, date, times } of rows) {
      const kept = times.length === columns;
      if (!kept) skipped.push({ line, count: times.length });
      if (!kept && !days.length) continue;
      if (date) next = Date.UTC(date.y, date.m - 1, date.d);
      const day = new Date(next);
      next += 864e5;
      if (!kept) continue;
      if (days.length < LIMIT) days.push({ line, y: day.getUTCFullYear(), m: day.getUTCMonth() + 1, d: day.getUTCDate(), times });
      else more++;
    }
    const named = columns ? header(titles, columns) : null;
    return { columns, rows: days, order: named || byCount(columns), named: !!named, skipped, ignored: titles.length, more };
  }

  // فرق الجدول الملصوق عن دقيقة الصفحة. الوقت المكتوب بلا علامة يؤخذ في نصف اليوم الأقرب إليها.
  function gap(time, minute) {
    if (!time || !Number.isFinite(minute)) return NaN;
    const { period } = time, rest = ((time.minute - minute) % period + period) % period;
    return rest > period / 2 ? rest - period : rest;
  }

  // minutes(row) تعطي دقائق جدول الصفحة لذلك اليوم لكل موعد، و NaN لما لا يتحقق منها.
  function compare(rows, order, minutes) {
    return rows.map(row => {
      const page = minutes(row), gaps = {};
      for (const [i, key] of order.entries()) if (key) gaps[key] = gap(row.times[i], page[key]);
      return { ...row, page, gaps };
    });
  }

  // ملخص فروق موعد واحد. steady تعني أن الفرق لا يتغيّر بأكثر من دقيقة، فتلغيه دقائق ثابتة.
  function summarize(gaps) {
    const known = gaps.filter(Number.isFinite);
    if (!known.length) return null;
    const tally = new Map();
    for (const value of known) tally.set(value, (tally.get(value) || 0) + 1);
    // الفرق الغالب، وعند تساوي العدد الأقرب إلى الصفر.
    const [mode, share] = [...tally].reduce((a, b) => b[1] > a[1] || (b[1] === a[1] && Math.abs(b[0]) < Math.abs(a[0])) ? b : a);
    const min = Math.min(...known), max = Math.max(...known), widest = Math.max(-min, max);
    return {
      count: known.length, exact: tally.get(0) || 0, near: known.filter(value => Math.abs(value) <= 1).length,
      min, max, mode, share, steady: max - min <= 1, worst: gaps.findIndex(value => Math.abs(value) === widest),
    };
  }

  // ما يُقترح لموعد بعد ملخصه. now دقائق احتياطه الحالية و limit حدّها.
  // set: دقائق ثابتة تلغي الفرق الغالب. fine: لا يحتاج إلى تغيير. varies: فرق متغيّر لا تلغيه دقائق ثابتة.
  // far: فرق أكبر من الحد، وأقرب أسبابه خطأ في الأعمدة أو الأيام. over: الدقائق اللازمة تتجاوز الحد.
  function advise(summary, now, limit) {
    const { min, max, mode, exact, count, steady } = summary;
    if (Math.max(-min, max) > limit) return { kind: 'far' };
    if (!steady) return { kind: 'varies' };
    // فرق دقيقة في بعض الأيام مع تطابق كثير منها أثر تقريب، لا دقائق مضافة.
    if (!mode || exact * 3 > count) return { kind: 'fine' };
    return Math.abs(now + mode) > limit ? { kind: 'over' } : { kind: 'set', minutes: now + mode };
  }

  return { KEYS, LIMIT, parse, gap, compare, summarize, advise };
})();
if (typeof module !== 'undefined') module.exports = PrayerTimetable;
