// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerSeasons = (() => {
  const E = PrayerEngine;
  const { PRAYERS } = PrayerCatalog;
  const { $, h, dayName, clock, deg, ltr, hm } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { year, dayIndex } = PrayerCalculations;
  const labels = ['اعتدال مارس', 'انقلاب يونيو', 'اعتدال سبتمبر', 'انقلاب ديسمبر'];
  const names = ['الربيع', 'الصيف', 'الخريف', 'الشتاء'];
  const tones = ['#68e4ae', '#ffce65', '#ffa07a', '#8fcaff'];
  const slider = $('seasonRange'), play = $('seasonPlay'), ref = $('seasonRef');
  const sameClock = $('seasonClock'), table = $('seasonTable');
  let days, events, positions, index, timer;
  const date = i => dayName(days[i].m, days[i].d);
  const shifted = i => (i + (state.lat < 0 ? 2 : 0)) % 4;

  function setup() {
    events = E.seasonEvents(state.y, state.zone);
    positions = days.map((day, i) => E.seasonDay(state.y, state.lat, day, i, events));
    slider.max = days.length - 1;
    const colors = events.map((_, i) => tones[shifted(i)]);
    PrayerOrbit.prepare(colors);
    const corners = document.querySelectorAll('.orbitScene span');
    const selected = ref.value || '0';
    ref.replaceChildren();
    $('seasonDates').replaceChildren(...events.map(({ index: at }, i) => {
      corners[i].textContent = names[shifted(i)];
      corners[i].style.color = colors[i];
      ref.append(h('option', { value: i }, labels[i] + ' · ' + date(at)));
      return h('button', { type: 'button', style: `--tone:${colors[i]}`, onclick: () => preview(at) },
        labels[i], h('small', null, date(at)));
    }));
    ref.value = selected;
    $('seasonClockBox').hidden = !year().changes;
    $('seasonIntro').textContent = `${state.place} · ${state.y}. أسماء الفصول على المدار تخصّ النصف ${state.lat < 0 ? 'الجنوبي' : 'الشمالي'}. جرّب يومًا ثم اعرضه في باقي الصفحة إذا أردت.`;
  }

  function compare() {
    const at = events[+ref.value].index, base = days[at], current = days[index];
    const shift = current.tz - base.tz;
    const correction = sameClock.checked ? shift : 0;
    $('seasonCurrent').textContent = date(index);
    $('seasonBase').textContent = date(at);
    let missing = false;
    PRAYERS.forEach(([key], i) => {
      const cells = table.tBodies[0].rows[i].cells;
      const a = current.t[key], b = base.t[key] + correction;
      const gap = Math.round(E.minuteGap(a, b) * 10) / 10;
      cells[1].textContent = clock(a);
      cells[2].textContent = clock(b);
      cells[3].textContent = !Number.isFinite(gap) ? '—' : !gap ? '0' : ltr((gap > 0 ? '+' : '−') + Math.abs(gap));
      cells[3].className = gap < 0 ? 'early' : gap > 0 ? 'late' : '';
      if (!Number.isFinite(gap)) missing = true;
    });
    let guide = 'السالب تقديم والموجب تأخير. نحسب الفرق قبل تقريب المواعيد.';
    if (shift) guide += sameClock.checked ? ' عُرض اليومان بتوقيت اليوم التجريبي.'
      : ` يدخل في الفرق تغيّر الساعة بمقدار ${Math.round(Math.abs(shift) * 60)} دقيقة.`;
    if (missing) guide += ' الشرطة تعني غياب الموعد أو تعذّر المقارنة.';
    $('seasonGuide').textContent = guide;
    const gap = (current.t.maghrib - current.t.sunrise) - (base.t.maghrib - base.t.sunrise);
    const change = !Number.isFinite(gap) ? 'لا يمكن مقارنة طول النهار لغياب الشروق أو الغروب في أحد اليومين.'
      : Math.abs(gap) < 1 / 120 ? 'الفرق في طول النهار أقل من نصف دقيقة.'
      : `النهار ${gap > 0 ? 'أطول' : 'أقصر'} بنحو ${Math.round(Math.abs(gap) * 60)} دقيقة مقارنة بيوم ${date(at)}.`;
    const { decl } = positions[index];
    const tilt = Math.abs(decl) < .5 ? 'الشمس تتعامد تقريبًا على خط الاستواء.'
      : `يميل النصف ${decl > 0 ? 'الشمالي' : 'الجنوبي'} نحو الشمس.`;
    $('seasonStory').textContent = tilt + ' ' + (index === at ? 'اليومان متطابقان. اختر يومًا آخر من المدار أو غيّر مرجع المقارنة لرؤية الفروق.' : change);
  }

  function show(i) {
    index = i;
    slider.value = i;
    const p = positions[i];
    const title = date(i) + ' ' + state.y;
    $('seasonDate').textContent = title;
    slider.setAttribute('aria-valuetext', title);
    $('seasonApply').disabled = $('seasonReset').disabled = i === dayIndex();
    const event = events.findIndex(e => e.index === i);
    for (const [j, button] of [...$('seasonDates').children].entries()) button.setAttribute('aria-pressed', event === j);
    const north = names[p.north] + ' شمالًا', south = names[p.south] + ' جنوبًا';
    $('seasonName').textContent = (event < 0 ? '' : labels[event] + ' · ') +
      (state.lat < 0 ? south + ' · ' + north : north + ' · ' + south);
    $('seasonDecl').textContent = ltr(deg(p.decl));
    $('seasonAltitude').textContent = ltr(deg(p.noonAltitude, 1));
    $('seasonLength').textContent = hm(p.daylight);
    $('seasonBar').hidden = !Number.isFinite(p.daylight);
    if (Number.isFinite(p.daylight)) $('seasonBar').firstElementChild.style.width = p.daylight / 24 * 100 + '%';
    $('seasonLight').textContent = Number.isFinite(p.daylight)
      ? `الجزء الذهبي يمثّل النهار، نحو ${Math.round(p.daylight / 24 * 100)}٪ من اليوم.`
      : 'لا تتوفر مدة النهار لغياب الشروق أو الغروب.';
    $('orbit').setAttribute('aria-label', `موضع الأرض يوم ${title}، ميل المحور ${deg(p.obliquity)}. ${north} و${south}.`);
    PrayerOrbit.draw(p, state.lng);
    compare();
  }

  // المعاينة تقرأ سنة محسوبة مسبقًا. لا نعيد رسم الصفحة مع كل يوم من الحركة.
  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = 'تشغيل';
    play.setAttribute('aria-pressed', 'false');
  }
  function preview(i) { stop(); show(i) }
  function draw() {
    stop();
    const next = year().days;
    if (next !== days) {
      days = next;
      setup();
    }
    show(dayIndex());
  }

  table.tBodies[0].append(...PRAYERS.map(([, name]) => h('tr', null, h('th', { scope: 'row' }, name), h('td'), h('td'), h('td'))));
  slider.oninput = () => preview(slider.valueAsNumber);
  $('orbit').onclick = event => {
    const target = PrayerOrbit.longitudeAt(event);
    if (target == null) return;
    const distance = p => Math.abs((p.longitude - target + 540) % 360 - 180);
    preview(positions.reduce((best, p, i) => distance(p) < distance(positions[best]) ? i : best, 0));
  };
  ref.onchange = sameClock.onchange = compare;
  $('seasonReset').onclick = () => preview(dayIndex());
  $('seasonApply').onclick = () => {
    const { m, d } = days[index];
    selectDate({ y: state.y, m, d });
  };
  play.onclick = () => {
    if (timer) return stop();
    play.textContent = 'إيقاف';
    play.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => {
      const bounds = $('seasons').getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return stop();
      show((index + 1) % days.length);
    }, 60);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() });
  return { draw };
})();
