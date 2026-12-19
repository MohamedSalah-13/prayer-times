// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// يشترك المدار والأنالِمّا في ألوان الفصول والتحكم في معاينة السنة.
const PrayerYearPreview = (() => {
  const { $, h, dayName } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { year, dayIndex } = PrayerCalculations;
  const labels = ['اعتدال مارس', 'انقلاب يونيو', 'اعتدال سبتمبر', 'انقلاب ديسمبر'];
  const names = ['الربيع', 'الصيف', 'الخريف', 'الشتاء'];
  const tones = ['#68e4ae', '#ffce65', '#ffa07a', '#8fcaff'];
  const shifted = i => (i + (state.lat < 0 ? 2 : 0)) % 4;

  function create(section, prefix, setup, display) {
    const slider = $(prefix + 'Range'), play = $(prefix + 'Play'), dates = $(prefix + 'Dates');
    const apply = $(prefix + 'Apply'), reset = $(prefix + 'Reset');
    let days, events, index, timer;

    function show(i) {
      index = i;
      slider.value = i;
      const title = dayName(days[i].m, days[i].d) + ' ' + state.y;
      $(prefix + 'Date').textContent = title;
      slider.setAttribute('aria-valuetext', title);
      apply.disabled = reset.disabled = i === dayIndex();
      const event = events.findIndex(e => e.index === i);
      for (const [j, button] of [...dates.children].entries()) button.setAttribute('aria-pressed', event === j);
      display(i, title, event);
    }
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
        events = PrayerEngine.seasonEvents(state.y, state.zone);
        const colors = events.map((_, i) => tones[shifted(i)]);
        slider.max = days.length - 1;
        dates.replaceChildren(...events.map(({ index: at }, i) =>
          h('button', { type: 'button', style: `--tone:${colors[i]}`, onclick: () => preview(at) },
            labels[i], h('small', null, dayName(days[at].m, days[at].d)))));
        setup(days, events, colors);
      }
      show(dayIndex());
    }

    slider.oninput = () => preview(slider.valueAsNumber);
    reset.onclick = () => preview(dayIndex());
    apply.onclick = () => {
      const { m, d } = days[index];
      selectDate({ y: state.y, m, d });
    };
    play.onclick = () => {
      if (timer) return stop();
      play.textContent = 'إيقاف';
      play.setAttribute('aria-pressed', 'true');
      timer = setInterval(() => {
        const bounds = $(section).getBoundingClientRect();
        if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return stop();
        show((index + 1) % days.length);
      }, 60);
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop() });
    return { draw, preview };
  }
  return { create, labels, names, shifted };
})();
