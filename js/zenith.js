// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// تعامد الشمس: اليومان اللذان تمر فيهما الشمس بالسمت وقت الظهر بين المدارين، فيختفي ظل القائم.
const PrayerZenith = (() => {
  const E = PrayerEngine;
  const { CITIES } = PrayerCatalog;
  const { $, h, s, clock, dayName, ltr, deg } = PrayerUI;
  const { state } = PrayerState;
  const { year, dayIndex, offsetOf } = PrayerCalculations;
  const { chartWidth, ticks, text, path, range, months, hover, tipRow, dayMarker, pickDay } = PrayerCharts;
  const field = $('zenithLat'), slider = $('zenithRange');
  const presets = document.querySelectorAll('#zenith [data-zenith]');
  // نصف قطر قرص الشمس بالدرجات. إذا كان البُعد عن السمت أقل منه غطّى القرص السمت.
  const DISC = .267;
  let origin, lat, placeLat, days, model, plotted = '', move, frame;

  const shadow = gap => Math.tan(Math.abs(gap) * Math.PI / 180);
  // ظل عمود طوله متر، بالسنتيمتر أو بالمتر.
  function length(gap) {
    const cm = shadow(gap) * 100;
    return cm < .05 ? 'لا ظل' : cm < 100 ? `${cm < 10 ? cm.toFixed(1) : Math.round(cm)} سم` : `${(cm / 100).toFixed(2)} م`;
  }
  const sideOf = gap => Math.abs(gap) < .005 ? 'في السمت' : gap > 0 ? 'جنوب السمت' : 'شمال السمت';
  const away = gap => ltr(deg(Math.abs(gap))) + ' ' + sideOf(gap);
  const noonAt = i => model.noons[i].ut + days[i].tz;

  // مقطع من الشمال إلى الجنوب وقت الظهر. الشمال إلى اليمين.
  function scene() {
    const { gap } = model.noons[dayIndex()], x = 280, ground = 236, stick = 84, a = gap * Math.PI / 180;
    // الشمس ورأس العمود ورأس الظل على خط واحد.
    const sunX = x - 118 * Math.sin(a), sunY = ground - stick - 118 * Math.cos(a), tip = x + stick * Math.tan(a), edge = Math.max(10, Math.min(550, tip));
    const up = Math.abs(gap) < 89.5;
    $('zenithSun').setAttribute('transform', `translate(${sunX.toFixed(1)} ${sunY.toFixed(1)})`);
    $('zenithRay').setAttribute('d', up ? `M${sunX.toFixed(1)} ${sunY.toFixed(1)}L${x} ${ground - stick}${Math.abs(tip - x) < 270 ? `L${tip.toFixed(1)} ${ground}` : ''}` : '');
    $('zenithShade').setAttribute('d', up && Math.abs(edge - x) > .5 ? `M${x} ${ground}H${edge.toFixed(1)}` : '');
    $('zenithAngle').setAttribute('d', Math.abs(gap) < 1 ? '' : `M${x} ${ground - stick - 58}A58 58 0 0 ${gap > 0 ? 0 : 1} ${(x - 58 * Math.sin(a)).toFixed(1)} ${(ground - stick - 58 * Math.cos(a)).toFixed(1)}`);
    $('zenithScene').setAttribute('aria-label', `عمود قائم وقت الظهر والشمس على بُعد ${Math.abs(gap).toFixed(1)} درجة ${sideOf(gap)}، وظل العمود الذي طوله متر: ${length(gap)}.`);
  }

  function facts() {
    const i = dayIndex(), rows = [['اليوم المختار', i], ...model.days.map((day, n) => [model.days.length > 1 ? n ? 'التعامد الثاني' : 'التعامد الأول' : 'يوم التعامد', day])];
    if (!model.days.length) rows.push(['أقرب يوم إلى التعامد', model.closest]);
    $('zenithDays').tBodies[0].replaceChildren(...rows.map(([name, day], n) => {
      const { gap } = model.noons[day], { m, d } = days[day];
      return h('tr', { class: n ? '' : 'on', onclick: () => pickDay(days, day) }, h('th', { scope: 'row' }, name, h('small', null, dayName(m, d))),
        h('td', null, clock(noonAt(day))), h('td', null, away(gap)), h('td', null, length(gap)));
    }));
    const { gap } = model.noons[model.closest], close = dayName(days[model.closest].m, days[model.closest].d);
    const here = `عند خط العرض ${ltr(deg(lat, 2))}`;
    // بين التعامدين تكون الشمس جهة القطب، إلا إذا وقعت فترتها في الجنوب بين سنتين.
    const [first, second] = model.days, south = lat < 0;
    const inside = second !== undefined && (model.noons[(first + second) >> 1].gap > 0) === south;
    $('zenithStory').textContent = model.days.length > 1
      ? `${here} تمر الشمس بالسمت يومين في ${state.y}: ${model.days.map(day => dayName(days[day].m, days[day].d)).join(' و')}. ${inside ? 'بينهما' : 'من الثاني إلى الأول في السنة التالية'} تكون الشمس وقت الظهر ${south ? 'جنوب' : 'شمال'} السمت، فينقلب ظل الظهر إلى ${south ? 'الشمال' : 'الجنوب'}.`
      : model.days.length ? `${here} تبلغ الشمس السمت مرة واحدة في ${state.y}، يوم ${dayName(days[model.days[0]].m, days[model.days[0]].d)}، لأن خط العرض يكاد يساوي أقصى ميل للشمس أو يقع تعامده الآخر خارج السنة.`
      : Math.abs(gap) < DISC ? `${here} لا يبلغ مركز الشمس السمت، لكن قرصها يغطيه يوم ${close}، فيكاد ظل الظهر يختفي.`
      : `${here} لا تتعامد الشمس في أي يوم، لأن أقصى ميل لها ${ltr('23.44°')} أصغر من خط العرض. أقرب ما تكون إلى السمت يوم ${close} على بُعد ${ltr(deg(Math.abs(gap)))}، وظل العمود الذي طوله متر حينها ${length(gap)}.`;
  }

  // بُعد الشمس عن السمت عند ظهر كل يوم. يعبر الخطُّ الصفرَ يوم التعامد.
  function redraw() {
    if (!model) return;
    const host = $('zenithChart'), gaps = model.noons.map(noon => noon.gap), n = gaps.length;
    const W = chartWidth(), L = 12, R = 62, top = 14, bottom = 224, H = bottom + 32;
    const [lo, hi] = range([0, ...gaps], 4), x = i => L + i / (n - 1) * (W - L - R), y = v => top + (hi - v) / (hi - lo) * (bottom - top);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [bottom + 20], top, bottom, W);
    for (const v of ticks(lo, hi, [1, 2, 5, 10, 15, 30], 6)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(v), y2: y(v) }), text(W - R + 6, y(v) + 4, v ? ltr(deg(v, 0)) : 'السمت', 'left'));
    }
    svg.append(s('path', { class: 'ln', d: path(gaps, x, y, Infinity), stroke: 'var(--dhuhr)' }));
    for (const day of model.days) {
      const px = x(day), end = px > W - R - 80 ? 'right' : px < L + 80 ? 'left' : 'middle';
      svg.append(s('circle', { class: 'dot', cx: px, cy: y(0), r: 6, fill: 'var(--gold)' }), text(px, y(0) - 12, dayName(days[day].m, days[day].d), end, 'strong'));
    }
    move = dayMarker(svg, x, top, bottom, i => [[y(gaps[i]), 'var(--ink)']]);
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom }, i => [
      h('b', null, dayName(days[i].m, days[i].d)),
      tipRow('dhuhr', sideOf(gaps[i]), ltr(deg(Math.abs(gaps[i])))),
      h('span', null, `الظهر ${clock(noonAt(i))} · ظل المتر ${length(gaps[i])}`),
    ], i => pickDay(days, i));
    host.setAttribute('aria-label', `بُعد الشمس عن السمت وقت الظهر عند خط العرض ${lat.toFixed(2)} لكل يوم من ${state.y}.`);
  }

  // المدن المعروفة بين المدارين، كل مدينة بخط طولها وساعتها.
  let cityYear;
  function cities() {
    if (cityYear === state.y) return;
    cityYear = state.y;
    const near = CITIES.filter(c => Math.abs(c.lat) < 24.2).sort((a, b) => b.lat - a.lat);
    $('zenithCities').tBodies[0].replaceChildren(...near.map(c => {
      const found = E.zenithYear(state.y, c.lat, c.lng);
      const cell = i => {
        const { m, d } = days[i];
        return [dayName(m, d), h('small', null, clock(found.noons[i].ut + offsetOf(c.zone, state.y, m, d)))];
      };
      return h('tr', null, h('th', { scope: 'row' }, c.name, h('small', null, ltr(deg(c.lat)))), ...found.days.length
        ? [0, 1].map(n => h('td', null, ...found.days[n] === undefined ? ['—'] : cell(found.days[n])))
        : [h('td', null, 'لا تتعامد'), h('td', null, `أقرب يوم ${dayName(days[found.closest].m, days[found.closest].d)}`, h('small', null, `على بُعد ${ltr(deg(Math.abs(found.noons[found.closest].gap)))}`))]);
    }));
    $('zenithCities').dataset.period = $('zenithCities').dataset.file = String(state.y);
  }

  function draw(o) {
    origin = o;
    days = year().days;
    // خط العرض التجريبي يتبع المكان ما لم يغيّره المستخدم في هذا المكان.
    if (placeLat !== o.lat) placeLat = lat = o.lat;
    const id = [o.y, lat, o.lng].join();
    const same = plotted === id;
    if (!same) model = E.zenithYear(o.y, lat, o.lng);
    plotted = id;
    if (document.activeElement !== field) field.value = lat;
    slider.value = lat;
    slider.setAttribute('aria-valuetext', deg(lat));
    for (const button of presets) button.setAttribute('aria-pressed', +button.dataset.zenith === lat);
    $('zenithReset').setAttribute('aria-pressed', lat === o.lat);
    $('zenithIntro').textContent = `بين مداري السرطان والجدي تمر الشمس فوق الرأس تمامًا وقت الظهر يومين في السنة، فلا يبقى للعمود القائم ظل. نثبّت خط طول ${state.place} وتوقيته، ونغيّر خط العرض في هذا القسم وحده.`;
    $('zenithChartTitle').textContent = `بُعد الشمس عن السمت وقت الظهر خلال ${o.y} عند ${ltr(deg(lat))}`;
    scene();
    facts();
    cities();
    if (same && move) move(dayIndex()); else redraw();
  }
  function setLat(value) {
    lat = value;
    $('zenithError').hidden = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw(origin));
  }
  slider.oninput = () => setLat(slider.valueAsNumber);
  field.oninput = () => { if (field.validity.valid) setLat(field.valueAsNumber) };
  field.onblur = () => {
    if (field.validity.valid) return;
    field.value = lat;
    $('zenithError').textContent = `أدخل خط عرض بين ${ltr('−89°')} و89°. أُعيدت آخر قيمة صالحة.`;
    $('zenithError').hidden = false;
  };
  for (const button of presets) button.onclick = () => { field.value = button.dataset.zenith; setLat(+button.dataset.zenith) };
  $('zenithReset').onclick = () => { field.value = origin.lat; setLat(origin.lat) };
  return { draw, redraw };
})();
