// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerTwilight = (() => {
  const { $, h, s, dayName, clock, deg, ltr, seconds } = PrayerUI;
  const { state } = PrayerState;
  const { timeOf } = PrayerCalculations;
  const E = PrayerEngine;
  const phases = { 6: 'الشفق المدني', 12: 'الشفق البحري', 18: 'الشفق الفلكي' };
  const colors = { 0: '#e2ba67', 6: '#ef894f', 12: '#a889d9', 18: '#668adc' };
  const rad = Math.PI / 180, horizon = 144;
  let morning = ['fajr', 'sunrise'].includes(state.prayer);
  let day, view, time, radius, events, selected = '6';

  // ألوان تعليمية تتدرج مع زاوية الشمس. تبقى النجوم وخطوط القياس ثابتة عند تحريك الساعة.
  const sky = [
    [-18, [6, 12, 37], [13, 25, 59], [28, 44, 83]],
    [-12, [12, 22, 64], [45, 54, 111], [133, 92, 144]],
    [-6, [34, 54, 115], [158, 100, 150], [255, 155, 92]],
    [0, [56, 117, 172], [247, 154, 115], [255, 211, 132]],
    [3, [53, 136, 195], [135, 199, 228], [255, 226, 157]],
  ];
  const stops = ['twTop', 'twMid', 'twLow'];
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  function paint(alt) {
    const value = clamp(alt, -18, 3);
    const index = Math.max(1, sky.findIndex(row => row[0] >= value));
    const a = sky[index - 1], b = sky[index], f = (value - a[0]) / (b[0] - a[0]);
    stops.forEach((id, i) => {
      const rgb = a[i + 1].map((v, k) => Math.round(v + (b[i + 1][k] - v) * f));
      $(id).setAttribute('stop-color', 'rgb(' + rgb.join(',') + ')');
    });
    $('twLight').setAttribute('opacity', clamp((alt + 14) / 14, 0, 1));
    $('twStars').setAttribute('opacity', clamp((-alt - 3) / 13, 0, 1));
    const x = 44 + radius * Math.cos(alt * rad), y = horizon - radius * Math.sin(alt * rad);
    $('twRay').setAttribute('x2', x);
    $('twRay').setAttribute('y2', y);
    $('twSun').setAttribute('transform', `translate(${x} ${y})`);
    $('twArc').setAttribute('d', `M44 144h104 A104 104 0 0 ${alt < 0 ? 1 : 0} ${44 + 104 * Math.cos(alt * rad)} ${144 - 104 * Math.sin(alt * rad)}Z`);
  }

  function drawGuides() {
    const guides = $('twGuides');
    guides.replaceChildren();
    for (const angle of [0, 6, 12, 18]) {
      const y = horizon + radius * Math.sin(angle * rad);
      guides.append(s('line', { x1: 0, x2: 640, y1: y, y2: y, stroke: '#fff',
        opacity: angle ? .32 : .95, 'stroke-dasharray': angle ? '5 6' : 'none' }),
        s('text', { x: 620, y: y - 8, direction: 'ltr', 'text-anchor': 'end', fill: '#fff', 'font-size': 22, 'font-weight': 600 },
          angle ? '−' + angle + '°' : '0°'));
    }
  }

  function move(hours, id = '') {
    $('twError').hidden = true;
    time = clamp(hours, view.start, view.end);
    selected = id;
    const alt = E.sunAt(day, time).alt;
    const label = clock(time, 1), angle = deg(Math.abs(alt) < .005 ? 0 : alt);
    $('twTime').value = Math.round(time * 3600);
    $('twTime').setAttribute('aria-valuetext', label + '، ارتفاع الشمس ' + angle);
    $('twClock').textContent = label;
    $('twAltitude').textContent = angle;
    $('twPrev').disabled = $('twTime').value === $('twTime').min;
    $('twNext').disabled = $('twTime').value === $('twTime').max;
    paint(alt);

    const active = events.find(e => e.id === id);
    const phase = alt > -.833 ? 'النهار' : alt > -6 ? phases[6] : alt > -12 ? phases[12] : alt > -18 ? phases[18] : 'الليل الفلكي';
    const title = active ? active.name : phase;
    const prayer = events.find(e => e.id === 'prayer');
    const reference = active === prayer ? events.find(e => e.id === '18') : prayer;
    const diff = (time - reference.time) * 3600;
    let relative = '';
    if (Number.isFinite(diff)) {
      relative = Math.abs(diff) < .5 ? ` · يتزامن مع ${reference.name}`
        : ` · ${diff > 0 ? 'بعد' : 'قبل'} ${reference.name} بـ${seconds(diff)}`;
    } else if (active === prayer) relative = ' · ' + phase;
    $('twPhase').textContent = title + relative;
    $('twSky').setAttribute('aria-label', `${title}، ارتفاع مركز الشمس ${angle} في الساعة ${label}`);
    for (const button of $('twEvents').children) button.setAttribute('aria-pressed', button.value === id);
  }

  function tryAngle(angle) {
    const t = view.crossing(angle);
    if (Number.isFinite(t)) move(t, String(angle));
    else {
      $('twError').textContent = `لا تنخفض الشمس إلى ${angle}° تحت الأفق في هذه الفترة. جرّب زاوية أصغر.`;
      $('twError').hidden = false;
    }
  }

  function draw(o, times) {
    day = o;
    view = E.twilightWindow(day, times, morning);
    const prayer = times[morning ? 'fajr' : 'isha'], edge = times[morning ? 'sunrise' : 'maghrib'];
    const angle = prayer.fixed ? (Number.isFinite(prayer.time) ? -E.sunAt(day, prayer.time).alt : null) : -prayer.alt;
    const name = morning ? 'الفجر' : 'العشاء';
    const period = morning ? 'بداية' : 'نهاية';
    events = view.events.map(e => ({
      id: String(e.angle), angle: e.angle, color: colors[e.angle],
      time: !prayer.fixed && angle === e.angle && Number.isFinite(prayer.time) ? prayer.time : e.time,
      name: e.angle ? period + ' ' + phases[e.angle] : 'المركز على الأفق'
    }));
    events.push({ id: 'edge', name: morning ? 'الشروق' : 'الغروب', time: edge.time, angle: -edge.alt, color: 'var(--sunrise)' },
      { id: 'prayer', name, time: prayer.time, angle, color: morning ? 'var(--fajr)' : 'var(--isha)' });
    // قد يُحسب العشاء بفاصل زمني يمتد إلى ما بعد أدنى ارتفاع للشمس.
    events.sort((a, b) => {
      if (Number.isFinite(a.time) && Number.isFinite(b.time)) return a.time - b.time;
      return (morning ? -1 : 1) * ((a.angle ?? 90) - (b.angle ?? 90));
    });

    $('twilightTitle').textContent = `محاكي الشفق في ${state.place}`;
    $('twMorning').setAttribute('aria-pressed', morning);
    $('twEvening').setAttribute('aria-pressed', !morning);
    $('twIntro').textContent = `${dayName(day.m, day.d)} ${day.y} · ${morning ? 'راقب اقتراب الشمس من الأفق صباحًا وقارن بداية كل شفق بالفجر.' : 'راقب انخفاض الشمس مساءً وقارن نهاية كل شفق بالعشاء.'}`;
    const notes = [];
    if (prayer.fixed && Number.isFinite(prayer.time)) notes.push(`العشاء بعد المغرب بـ${prayer.fixed} دقيقة. الزاوية المعروضة هي ارتفاع الشمس حينها.`);
    if (events.some(e => !Number.isFinite(e.time))) {
      notes.push(`الشرطة تعني أن الموعد غير متاح. أدنى ارتفاع للشمس في هذه الفترة ${ltr(deg(view.low))}.`);
    }
    $('twNote').textContent = notes.join(' ');
    let previous;
    $('twEvents').replaceChildren(...events.map(e => {
      const valid = Number.isFinite(e.time);
      const gap = valid && previous !== undefined ? seconds((e.time - previous) * 3600) : '—';
      if (valid) previous = e.time;
      const degrees = Number.isFinite(e.angle) ? ltr(deg(e.angle ? -e.angle : 0, e.id === 'edge' ? 3 : e.id === 'prayer' ? 2 : 0)) : '';
      // الشروق والغروب وموعد الصلاة تتبع تقريب الصفحة، وتبقى مراحل الشفق لأقرب دقيقة.
      const role = e.id === 'edge' ? (morning ? 'sunrise' : 'maghrib') : e.id === 'prayer' ? (morning ? 'fajr' : 'isha') : '';
      return h('button', { type: 'button', class: 'twEvent', value: e.id, disabled: !valid, onclick: () => move(e.time, e.id) },
        h('span', null, h('i', { style: '--c:' + e.color }), e.name, h('small', null, degrees)),
        h('strong', { class: 'num' }, timeOf(role, e.time)), h('small', { class: 'num' }, gap));
    }));
    $('twTime').min = Math.round(view.start * 3600);
    $('twTime').max = Math.round(view.end * 3600);
    const deepest = Math.max(22, Number.isFinite(angle) ? angle : 0);
    radius = Math.min(460, 192 / Math.sin(deepest * rad));
    drawGuides();
    const event = events.find(e => e.id === selected);
    if (event && Number.isFinite(event.time)) move(event.time, event.id);
    else {
      const custom = !event && selected !== '' ? Number(selected) : null;
      move((view.start + view.end) / 2);
      if (custom !== null) tryAngle(custom);
    }
  }

  function setMorning(value) {
    if (morning === value) return;
    morning = value;
    if (!selected) selected = '6';
    draw(day, E.compute(day));
  }
  for (let i = 1; i <= 52; i++) {
    $('twStars').append(s('circle', { cx: i * 137 % 631, cy: 6 + i * i * 11 % 108, r: .6 + (i % 4) * .35 }));
  }
  $('twMorning').onclick = () => setMorning(true);
  $('twEvening').onclick = () => setMorning(false);
  $('twTime').oninput = e => move(e.target.valueAsNumber / 3600);
  $('twPrev').onclick = () => move(time - 1 / 60);
  $('twNext').onclick = () => move(time + 1 / 60);
  $('twTry').onsubmit = e => { e.preventDefault(); tryAngle($('twAngle').valueAsNumber) };
  return { draw, setMorning };
})();
