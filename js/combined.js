// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// كل المتغيرات معًا: نطبّقها بالترتيب على يوم الصفحة، ونعرض نصيب كل متغير من فرق كل موعد.
const PrayerCombined = (() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME, METHODS } = PrayerCatalog;
  const { $, h, s, dayName, ltr, deg } = PrayerUI;
  const { state } = PrayerState;
  const { year, dayIndex, params, timeOf } = PrayerCalculations;
  const { chartWidth, ticks, text, range } = PrayerCharts;
  const AIR = { temp: 10, pressure: 1010 };
  // changed يحمل ما غيّره المستخدم وحده. ما ليس فيه يتبع إعدادات الصفحة، فتبقى التجربة صحيحة بعد تغيير اليوم.
  let changed = {}, origin, base, days, placeKey = '', prayer = state.prayer, choose = false, frame;
  const current = () => ({ lat: origin.lat, lng: origin.lng, day: dayIndex(), height: origin.elevation || 0, ...AIR, method: state.method, asr: origin.asr });
  const degrees = v => ltr(deg(v, Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 4));
  const day = i => dayName(days[i].m, days[i].d);
  const methodName = id => params(id).name;
  const factors = [
    { key: 'lat', name: 'خط العرض', id: 'mixLat', show: degrees, change: v => ({ lat: v }) },
    { key: 'lng', name: 'خط الطول', id: 'mixLng', show: degrees, change: v => ({ lng: origin.lng + E.longitudeShift(origin.lng, v) }) },
    { key: 'day', name: 'التاريخ', id: 'mixDay', show: day, change: v => ({ m: days[v].m, d: days[v].d }) },
    { key: 'height', name: 'الارتفاع', id: 'mixHeight', show: v => `${v} م`, change: v => ({ elevation: v }) },
    { key: 'temp', name: 'الحرارة', id: 'mixTemp', show: v => ltr(deg(v, 0)) + 'م', change: v => ({ air: { temperature: v, pressure: AIR.pressure } }) },
    { key: 'pressure', name: 'الضغط', id: 'mixPressure', show: v => `${v} هكتوباسكال`, change: (v, now) => ({ air: { temperature: now.temp, pressure: v } }) },
    { key: 'method', name: 'طريقة الحساب', id: 'mixMethod', show: methodName, change: v => ({ fajr: 0, isha: 0, ishaMin: 0, ramadanMin: 0, ...params(v) }) },
    { key: 'asr', name: 'وقت العصر', id: 'mixAsr', show: v => v === 2 ? 'مِثلاه' : 'مِثل الشيء', change: v => ({ asr: v }) },
  ];
  const minutes = v => {
    if (!Number.isFinite(v)) return '—';
    const n = Math.round(Math.abs(v) * 10) / 10;
    return !n ? '0' : ltr((v > 0 ? '+' : '−') + n);
  };

  // شلال الفروق: يبدأ كل شريط من حيث انتهى سابقه، وآخرها المجموع من الصفر.
  function chart(steps, total) {
    const host = $('mixChart'), names = [...steps.map(({ factor }) => factor.name), 'المجموع'];
    $('mixChartTitle').textContent = `كيف يتكوّن فرق ${NAME[prayer]} بالدقائق؟`;
    const known = steps.length && Number.isFinite(total[prayer]) && steps.every(step => Number.isFinite(step.gaps[prayer]));
    if (!known) {
      host.replaceChildren(h('p', { class: 'sub' }, steps.length ? `لا يتحقق ${NAME[prayer]} في إحدى خطوات التجربة، فلا يمكن تقسيم الفرق. الجدول يعرض المتاح.` : 'حرّك أي متغير أو اختر مثالًا ليظهر نصيبه من الفرق هنا.'));
      host.setAttribute('aria-label', 'لا توجد فروق معروضة.');
      return;
    }
    let sum = 0;
    const bars = steps.map(step => ({ from: sum, to: sum += step.gaps[prayer] }));
    bars.push({ from: 0, to: total[prayer] });
    const W = chartWidth(), row = 32, top = 8, L = 12, R = 122, bottom = top + bars.length * row, H = bottom + 28;
    const [lo, hi] = range([0, ...bars.flatMap(b => [b.from, b.to])], 2), x = v => L + 44 + (v - lo) / (hi - lo) * (W - L - R - 88);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    for (const v of ticks(lo, hi, [.2, .5, 1, 2, 5, 10, 20, 30, 60, 120, 240, 480], W < 620 ? 5 : 9)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: x(v), x2: x(v), y1: top, y2: bottom }), text(x(v), bottom + 18, minutes(v)));
    }
    bars.forEach(({ from, to }, i) => {
      const y = top + i * row, a = x(Math.min(from, to)), b = x(Math.max(from, to)), last = i === bars.length - 1;
      svg.append(s('rect', { x: a, y: y + 6, width: Math.max(2, b - a), height: row - 12, rx: 3, fill: last ? 'var(--bar)' : to >= from ? 'var(--solar)' : 'var(--eqt)' }),
        text(W - R + 116, y + 21, names[i], 'right', last ? 'strong' : ''),
        to >= from ? text(b + 6, y + 21, minutes(to - from), 'left', 'strong') : text(a - 6, y + 21, minutes(to - from), 'right', 'strong'));
      if (!last) svg.append(s('line', { x1: x(to), x2: x(to), y1: y + row - 6, y2: y + row + 6, stroke: 'var(--muted)', 'stroke-width': 1 }));
    });
    host.replaceChildren(svg);
    host.setAttribute('aria-label', `فرق ${NAME[prayer]} بالدقائق: ` + bars.map(({ from, to }, i) => `${names[i]} ${(to - from).toFixed(1)}`).join('، '));
  }

  function update() {
    const from = current(), now = { ...from, ...changed };
    const active = factors.filter(({ key }) => key in changed);
    const steps = E.stepwise(origin, active.map(({ key, change }) => change(now[key], now))).map((step, i) => ({ ...step, factor: active[i] }));
    const result = steps.at(-1)?.times || base;
    const total = Object.fromEntries(PRAYERS.map(([k]) => [k, E.minuteGap(result[k].time, base[k].time)]));
    for (const { key, id, show } of factors) {
      const control = $(id);
      if (control.type === 'range') control.setAttribute('aria-valuetext', show(now[key]).replace(/[\u2066\u2069]/g, ''));
      control.value = now[key];
      const read = $(id + 'Read');
      if (read) read.textContent = show(now[key]);
      control.closest('label').classList.toggle('changed', key in changed);
    }
    $('mixReset').disabled = !active.length;
    const known = PRAYERS.filter(([k]) => Number.isFinite(total[k]));
    const most = known.reduce((a, b) => a && Math.abs(total[a[0]]) >= Math.abs(total[b[0]]) ? a : b, null);
    // المثال الجاهز يعرض الموعد الأكثر تأثرًا به.
    if (choose && most) prayer = $('mixPrayer').value = most[0];
    choose = false;
    const cells = (tag, build) => PRAYERS.map(([k]) => h(tag, { class: k === prayer ? 'shown' : '' }, build(k)));
    $('mixTable').tHead.replaceChildren(h('tr', null, h('th', { scope: 'col' }, 'المتغير'), ...PRAYERS.map(([k, name]) => h('th', { scope: 'col', class: k === prayer ? 'shown' : '' }, name))));
    $('mixTable').tBodies[0].replaceChildren(
      h('tr', null, h('th', { scope: 'row' }, 'مواقيت الصفحة'), ...cells('td', k => timeOf(k, base[k].time))),
      ...steps.map(({ gaps, factor }) => h('tr', null,
        h('th', { scope: 'row' }, factor.name, h('small', { ...(factor.key === 'lat' || factor.key === 'lng' ? { 'data-coords': '' } : {}) }, `${factor.show(from[factor.key])} ← ${factor.show(now[factor.key])}`)),
        ...cells('td', k => h('span', { class: gaps[k] < -.05 ? 'early' : gaps[k] > .05 ? 'late' : 'same' }, minutes(gaps[k]))))),
      h('tr', { class: 'on' }, h('th', { scope: 'row' }, 'مواقيت التجربة'), ...cells('td', k => timeOf(k, result[k].time))),
      h('tr', { class: 'on' }, h('th', { scope: 'row' }, 'الفرق الكلي'), ...cells('td', k => minutes(total[k]))));
    const missing = PRAYERS.filter(([k]) => !Number.isFinite(result[k].time)).map(([, name]) => name);
    $('mixSummary').textContent = (!active.length ? 'التجربة الآن هي مواقيت الصفحة نفسها، بلا أي تغيير.'
      : most && Math.abs(total[most[0]]) >= .05 ? `أكبر أثر على ${most[1]}: ${total[most[0]] > 0 ? 'يتأخر' : 'يتقدّم'} ${Math.abs(total[most[0]]).toFixed(1)} دقيقة عن مواقيت الصفحة.`
      : 'لم يتغيّر أي موعد متاح ضمن دقة العرض.') + (missing.length ? ` لا تتحقق في التجربة علامة ${missing.join(' و')}.` : '');
    chart(steps, total);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }
  // القيمة التي تعود إلى قيمة الصفحة لا تُعدّ تغييرًا.
  function set(key, value) {
    if (value === current()[key]) delete changed[key];
    else changed[key] = value;
    refresh();
  }

  function draw(o, today) {
    origin = o;
    base = today;
    days = year().days;
    const place = [o.lat, o.lng, state.zone].join();
    if (place !== placeKey) changed = {};
    placeKey = place;
    $('mixDay').max = days.length - 1;
    if (changed.day >= days.length) delete changed.day;
    for (const { key } of factors) if (changed[key] === current()[key]) delete changed[key];
    $('mixPage').hidden = state.method !== 'custom';
    $('mixIntro').textContent = `${state.place} · ${dayName(o.m, o.d)} ${o.y}. غيّر أي عدد من المتغيرات معًا لترى نصيب كل منها من فرق كل موعد. التجربة لا تغيّر إعدادات الصفحة.`;
    update();
  }

  $('mixMethod').append(...Object.entries(METHODS).map(([id, m]) => h('option', { value: id }, m.name)), h('option', { value: 'custom', id: 'mixPage' }, 'زوايا مخصصة'));
  for (const { key, id } of factors) {
    const control = $(id);
    if (control.type === 'range') control.oninput = () => set(key, control.valueAsNumber);
    else control.onchange = () => set(key, key === 'asr' ? +control.value : control.value);
  }
  $('mixPrayer').append(...PRAYERS.map(([k, name]) => h('option', { value: k }, name)));
  $('mixPrayer').value = prayer;
  $('mixPrayer').onchange = e => { prayer = e.target.value; update() };
  $('mixReset').onclick = () => { changed = {}; $('mixLat').focus({ preventScroll: true }); update() };
  // مثالان جاهزان يبدآن من مواقيت الصفحة.
  const examples = {
    mountain: () => ({ height: 2000, temp: -5, pressure: 800 }),
    summer: () => ({ lat: Math.max(-E.LATITUDE_LIMIT, Math.min(E.LATITUDE_LIMIT, Math.round(origin.lat + (origin.lat < 0 ? -15 : 15)))),
      day: E.seasonEvents(state.y, state.zone)[origin.lat < 0 ? 3 : 1].index }),
  };
  for (const button of document.querySelectorAll('[data-mix]')) button.onclick = () => {
    changed = {};
    choose = true;
    for (const [key, value] of Object.entries(examples[button.dataset.mix]())) set(key, value);
  };
  function selectPrayer(key) {
    prayer = $('mixPrayer').value = key;
    if (origin) update();
  }
  return { draw, redraw: () => { if (origin) update() }, selectPrayer };
})();
