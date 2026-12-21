// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// ملخّص اليوم: الموعد القادم في المكان المختار والعدّ التنازلي إليه.
const PrayerNext = (() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME } = PrayerCatalog;
  const { $, dayName, span } = PrayerUI;
  const { state, selectDate, following } = PrayerState;
  const { tableTime, tableMinute, tableOn, offset } = PrayerCalculations;

  const sameDay = (a, b) => a.y === b.y && a.m === b.m && a.d === b.d;
  // نبحث يومين قبل تاريخ الصفحة ويومين بعده: منطقة زمنية تُختار باليد قد تبعد عن شمس المكان أكثر من نصف يوم.
  const DAYS = [-2, -1, 0, 1, 2];

  // مواعيد جدول يوم يبعد shift يومًا عن تاريخ الصفحة. at لحظة الدقيقة المعروضة، بعد دقائق الاحتياط والتقريب.
  // تُحسب اللحظة من توقيت ذلك اليوم نفسه، فتبقى صحيحة ولو تغيّرت الساعة بين اليومين.
  function eventsOf(shift) {
    const date = new Date(Date.UTC(state.y, state.m - 1, state.d + shift));
    const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const tz = offset(y, m, d), { t: times, guess = {} } = tableOn(y, m, d);
    return PRAYERS.map(([key]) => ({
      key, time: times[key], guess: key in guess,
      at: Number.isFinite(times[key]) ? Date.UTC(y, m - 1, d) + Math.round((tableMinute(key, times[key]) - tz * 60) * 60000) : NaN,
    }));
  }

  // الموعد القادم عند اللحظة now (ملّي ثانية منذ 1970)، والموعد الذي مضى قبله، وما غابت علامته بينهما.
  // «اليوم» هو تاريخ المكان في منطقته الزمنية، لا تاريخ الجهاز. إن خالف تاريخَ الصفحة فلا عدّ.
  function find(now) {
    const today = E.localNow(state.zone, now);
    if (!sameDay(today, state)) return { live: false, today };
    const all = DAYS.flatMap(eventsOf), known = all.filter(e => Number.isFinite(e.at)).sort((a, b) => a.at - b.at);
    const i = known.findIndex(e => e.at > now), next = known[i], last = known[i - 1];
    const skipped = all.slice(all.indexOf(last) + 1, all.indexOf(next)).filter(e => !Number.isFinite(e.at));
    // اليوم المدني للموعد القادم في المكان: صفر لليوم وواحد للغد.
    const then = E.localNow(state.zone, next.at);
    const day = Math.round((Date.UTC(then.y, then.m - 1, then.d) - Date.UTC(today.y, today.m - 1, today.d)) / 864e5);
    return { live: true, today, next: { ...next, day }, last, skipped };
  }

  let shown = null, timer = 0;
  const put = (id, text) => { const node = $(id); if (node.textContent !== text) node.textContent = text };
  const later = day => day > 1 ? ' بعد غد' : ' الغد';

  function show(found) {
    shown = found;
    const box = $('nextBox');
    box.hidden = false;
    $('nextLive').hidden = !found.live;
    $('nextAway').hidden = found.live;
    $('nextSkipped').hidden = !found.live || !found.skipped.length;
    if (!found.live) {
      const { today } = found;
      box.style.setProperty('--c', 'var(--axis)');
      put('nextAwayText', `المعروض مواقيت ${dayName(state.m, state.d)} ${state.y}، واليوم في \u2068${state.place}\u2069 ${dayName(today.m, today.d)}${today.y === state.y ? '' : ' ' + today.y}، فلا عدّ تنازلي.`);
      return;
    }
    const { next, last, skipped } = found;
    box.style.setProperty('--c', `var(--${next.key})`);
    put('nextLabel', next.key !== 'sunrise' ? 'الصلاة القادمة' : last.key === 'fajr' ? 'الموعد القادم، وبه ينتهي وقت الفجر' : 'الموعد القادم');
    put('nextName', `${next.day ? NAME[next.key].slice(2) + later(next.day) : NAME[next.key]} ${next.guess ? '≈ ' : ''}${tableTime(next.key, next.time, true)}`);
    put('nextPlace', state.place);
    // في الليل القطبي والنهار القطبي قد لا يتحقق في اليوم إلا الظهر.
    put('nextPeriod', (last.key === next.key ? `بين ${NAME[last.key].slice(2)} يومين متتاليين` : `بين ${NAME[last.key]} و${NAME[next.key]}`)
      + (next.guess ? '، والموعد القادم تقديري' : ''));
    put('nextSkipped', skipped.length ? `تُخطّي ما لا تتحقق علامته هنا: ${skipped.map(e => NAME[e.key]).join(' و')}.` : '');
  }

  // لا يكتب المؤقّت إلا نص العدّ وساعة المكان. يُعاد اختيار الموعد حين يحين أو يتبدّل اليوم في المكان.
  function tick() {
    clearTimeout(timer);
    const now = Date.now(), today = E.localNow(state.zone, now);
    if (!sameDay(today, shown.today) || (shown.live && now >= shown.next.at)) {
      // الصفحة التي تتبع «اليوم» تنتقل إلى اليوم الجديد، ورسمُها يعيد تشغيل المؤقّت.
      if (following() && !sameDay(today, state)) return selectDate(null);
      show(find(now));
    }
    if (shown.live) {
      put('nextCount', span(Math.ceil((shown.next.at - now) / 1000) / 3600));
      put('nextClock', E.clock(today.hours, 60, true, -1));
    }
    // لا مؤقّت والتبويب مخفي. عند ظهوره يُحسب الباقي من الساعة نفسها، لا من عدّ الثواني.
    if (!document.hidden) timer = setTimeout(tick, 1000 - now % 1000);
  }

  function draw() {
    show(find(Date.now()));
    tick();
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (!document.hidden && shown) tick();
  });

  return { find, draw };
})();
