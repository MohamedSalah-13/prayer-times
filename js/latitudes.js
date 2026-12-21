// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerLatitudes = (() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME, ESTIMATES } = PrayerCatalog;
  const { $, h, s, ltr, deg, clock, dayName, hm } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { year, tableDays, dayTime, dayIndex, timeOf } = PrayerCalculations;
  const { chartWidth, dayMarker, path, text, months, hover, pickDay } = PrayerCharts;
  const rules = Object.entries(ESTIMATES);
  const keys = ['fajr', 'isha', 'sunrise', 'maghrib'];
  const colors = ['decl', 'eqt', 'axis'], labels = ['متاح', 'تقدير فقط', 'غير متاح'];
  const field = $('polarLat'), slider = $('polarRange');
  const finite = Number.isFinite;
  let origin, base, lat, calendar, move;

  const joined = keys => keys.map(k => NAME[k]).join(' و');
  // يظهر الاختيار في كل يوم من سنة يغيب فيها موعد، فتبقى القاعدة ظاهرة ويمكن إلغاؤها ولو تحققت مواعيد اليوم كلها.
  // التقدير يخصّ مكان الصفحة دائمًا، بصرف النظر عن خط العرض التجريبي.
  function missing() {
    const { days } = year(), day = tableDays()[dayIndex()], guess = day.guess || {};
    const lost = t => PRAYERS.some(([k]) => !finite(t[k])), count = days.filter(({ t }) => lost(t)).length;
    $('missingTimes').hidden = !count;
    if (!count) return;
    const absent = PRAYERS.map(([k]) => k).filter(k => !finite(base[k].time));
    const parts = absent.length ? [] : [`مواقيت هذا اليوم كلها متحققة. تغيب علامة موعد أو أكثر في ${count} يومًا من ${state.y}. `];
    if (!state.estimate) {
      if (absent.length) parts.push(`لا تتحقق في هذا اليوم علامة ${joined(absent)}. `);
      parts.push('اختر قاعدة لتقدير الغائب في جداول الصفحة وملفاتها. تبقى الشروح والمحاكيات والرسوم على الحساب الفلكي.');
    } else {
      const known = PRAYERS.map(([k]) => k).filter(k => k in guess), left = absent.filter(k => !(k in guess));
      parts.push(...known.map(k => h('strong', null, `${NAME[k]} ${dayTime(k, day)}. `)));
      if (left.length) parts.push(`لا تُقدَّر بهذه القاعدة علامة ${joined(left)}، لأنها تقسم ليلًا بين غروب وشروق. القياس على خط العرض 45° يقدّرها. `);
      if (state.estimate === 'parallel' && !finite(base.sunrise.time + base.maghrib.time)) parts.push('لا يكتمل ليل ونهار في هذا اليوم، فأُخذت مواقيته من خط العرض 45° على خط الطول نفسه. ');
      parts.push('التقدير اجتهاد، والمرجع تقويم الجهة المعتمدة في بلدك.');
    }
    $('missingResult').replaceChildren(...parts);
  }

  function compare(o, times) {
    const parts = E.latitudeEstimates(o, times, state.zone);
    // يوم بلا غروب أو بلا شروق: لا ليل يُقسم، ويبقى القياس على مواقيت خط العرض 45° وحده.
    const model = E.estimateTimes(o, Object.fromEntries(PRAYERS.map(([k]) => [k, times[k].time])), 'parallel');
    const fixed = times.isha.fixed;
    const cell = (key, id) => {
      const raw = times[key], value = parts[key]?.[id] ?? (id === 'parallel' ? model[key] : undefined);
      if (!id) return h('td', null, timeOf(key, raw.time), h('small', null,
        !finite(raw.time) ? 'غير متاح' : raw.fixed ? 'فاصل ثابت' : 'فلكي'));
      if (raw.fixed) return h('td', null, timeOf(key, raw.time), h('small', null, 'فاصل ثابت'));
      if (!finite(value)) return h('td', null, '—');
      const needed = !finite(raw.time);
      return h('td', { class: needed ? 'estimated' : '' }, timeOf(key, value),
        h('small', null, needed ? 'تقديري' : 'للمقارنة'));
    };
    const row = ([id, label]) => h('tr', null, h('th', { scope: 'row' }, label), cell('fajr', id), cell('isha', id));
    $('polarTable').tBodies[0].replaceChildren(row(['', 'الطريقة المختارة']), ...rules.map(row));
    $('polarExplanation').textContent = fixed
      ? `العشاء بعد المغرب بـ ${fixed} دقيقة، فلا نطبّق عليه أجزاء الليل. نعرض تقديرات الفجر للمقارنة.`
      : 'عند وجود العلامة الفلكية تظل أوقات التقدير أمثلة للمقارنة فقط. الشرطة تعني تعذّر الحساب.';
    const describe = (key, period) => {
      const p = parts[key];
      return p ? `${period} من ${timeOf('maghrib', p.start)} إلى ${timeOf('sunrise', p.end)}، ومدتها ${hm(p.duration)}.` : `${period} غير مكتملة.`;
    };
    $('polarNights').textContent = describe('fajr', 'ليلة تقدير الفجر') + (fixed ? '' : ' ' + describe('isha', 'ليلة تقدير العشاء'));
    $('polarEdges').textContent = `الشروق ${timeOf('sunrise', times.sunrise.time)} · المغرب ${timeOf('maghrib', times.maghrib.time)}`;
    const notes = [];
    if (!finite(times.sunrise.time) && !finite(times.maghrib.time)) {
      notes.push(E.sunAt(o, times.dhuhr.time).alt > -.833
        ? 'نهار قطبي، لا تغرب الشمس في هذا اليوم.' : 'ليل قطبي، لا تشرق الشمس في هذا اليوم.');
    }
    const absent = ['fajr', 'isha'].filter(key => !finite(times[key].time));
    if (absent.length === 2 && !parts.fajr && !parts.isha) {
      notes.push('لا تكتمل فترتا الغروب والشروق اللازمتان لتقدير الفجر والعشاء بأجزاء الليل.');
    } else for (const key of absent) {
      if (!times[key].fixed) notes.push(`لا تبلغ الشمس زاوية ${NAME[key]} (${o[key]}°).`);
      if (!parts[key]) notes.push(`يتعذّر تقدير ${NAME[key]} لغياب ${key === 'fajr'
        ? 'غروب أمس أو شروق اليوم' : fixed ? 'مغرب اليوم' : 'غروب اليوم أو شروق الغد'}.`);
    }
    if (!notes.length) notes.push('يتوفر الفجر والعشاء بالطريقة المختارة. جرّب 60° شمالًا في 21 يونيو لرؤية أثر قِصَر الليل.');
    $('polarSummary').textContent = notes.join(' ');
  }

  // المسار يمتد 12 ساعة على جانبي الزوال. تظهر زاوية كل صلاة في نصفها فقط.
  function sunPlot(o, times) {
    const host = $('polarSun'), W = host.clientWidth || 400, H = 238;
    const left = 15, right = W - 43, bottom = H - 34, top = 19;
    const noon = times.dhuhr.time, time = i => noon - 12 + i / 12;
    const values = Array.from({ length: 289 }, (_, i) => E.sunAt(o, time(i)).alt);
    const lo = Math.min(-23, ...values) - 3, hi = Math.max(6, ...values) + 4;
    const x = i => left + (right - left) * i / 288, y = v => top + (hi - v) / (hi - lo) * (bottom - top);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const sky = s('linearGradient', { id: 'polarSky', x2: '0', y2: '1' });
    sky.append(s('stop', { 'stop-color': '#18457a' }), s('stop', { offset: 1, 'stop-color': '#5977a1' }));
    svg.append(sky, s('rect', { width: W, height: y(0), fill: 'url(#polarSky)' }));
    for (let i = 0; i <= 288; i += W < 340 ? 144 : 72) {
      svg.append(s('line', { x1: x(i), x2: x(i), y1: top, y2: bottom, stroke: '#ffffff30' }),
        text(x(i), H - 10, clock(time(i), 60, true), i === 0 ? 'left' : 'middle'));
    }
    const level = (a, from, to, color, dash) => svg.append(s('line',
      { x1: x(from), x2: x(to), y1: y(a), y2: y(a), stroke: color, 'stroke-width': 1.6, 'stroke-dasharray': dash }));
    level(0, 0, 288, '#fff', 'none');
    svg.append(text(right + 7, y(0) + 4, '0°', 'left'));
    const peak = E.sunAt(o, noon).alt;
    if (Math.abs(y(peak) - y(0)) > 18) svg.append(text(right + 5, y(peak) + 4, ltr(deg(peak, 0)), 'left'));
    level(-o.fajr, 0, 144, '#75ebda', '6 4');
    if (!times.isha.fixed) level(-o.isha, 144, 288, '#ffa0cc', '6 4');
    svg.append(s('path', { d: path(values, x, y, Infinity), stroke: '#ffd576', 'stroke-width': 3, fill: 'none' }),
      s('circle', { cx: x(144), cy: y(peak), r: 6, fill: '#ffd576', stroke: '#fff', 'stroke-width': 2 }));
    host.replaceChildren(svg);
    const bounds = `أدنى ارتفاع على الرسم ${ltr(deg(Math.min(...values)))} وأعلاه ${ltr(deg(Math.max(...values)))}.`;
    host.setAttribute('aria-label', `ارتفاع الشمس خلال 24 ساعة حول الزوال. ${bounds}`);
    $('polarBounds').textContent = bounds;
    const key = (color, name) => h('li', { style: `--c:${color}` }, h('i'), name);
    $('polarKey').replaceChildren(key('#d79200', 'مسار الشمس'), key('#159d90', `الفجر ${o.fajr}°`),
      ...(times.isha.fixed ? [] : [key('#cf5187', `العشاء ${o.isha}°`)]));
  }

  function buildCalendar(o, days) {
    const atPlace = lat === origin.lat;
    const data = days.map(({ m, d, tz, t }) => {
      if (atPlace) return t;
      const result = E.compute({ ...o, m, d, tz });
      return Object.fromEntries(keys.map(k => [k, result[k].time]));
    });
    const before = E.elevationEdges({ ...o, m: 1, d: 0 }, o.elevation).maghrib.time;
    const after = E.elevationEdges({ ...o, m: 12, d: 32 }, o.elevation).sunrise.time;
    const rows = keys.map(key => data.map((t, i) => {
      if (finite(t[key])) return 0;
      if (key === 'fajr' && finite(t.sunrise) && finite(data[i - 1]?.maghrib ?? before)) return 1;
      if (key === 'isha' && !o.ishaMin && finite(t.maghrib) && finite(data[i + 1]?.sunrise ?? after)) return 1;
      return 2;
    }));
    return { days, lat, rows };
  }

  function yearPlot() {
    const { days, rows } = calendar, n = days.length;
    const host = $('polarYear'), W = chartWidth(), H = 156, L = 8, R = 65, top = 10, bottom = 122;
    const x = i => L + i / (n - 1) * (W - L - R);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const summaries = [];
    rows.forEach((row, index) => {
      const y = top + index * 29, name = NAME[keys[index]];
      svg.append(text(W - R + 9, y + 15, name, 'left', 'strong'));
      const ranges = [];
      let start = 0;
      for (let i = 1; i <= n; i++) {
        if (row[i] === row[start]) continue;
        const a = x(Math.max(0, start - .5)), b = x(Math.min(n - 1, i - .5));
        svg.append(s('rect', { x: a, y, width: Math.max(1, b - a), height: 20, fill: `var(--${colors[row[start]]})` }));
        if (row[start]) {
          const date = j => dayName(days[j].m, days[j].d);
          ranges.push(`${labels[row[start]]} ${i - start === 1 ? 'يوم ' + date(start) : 'من ' + date(start) + ' إلى ' + date(i - 1)}`);
        }
        start = i;
      }
      if (ranges.length) summaries.push(h('li', null, h('b', null, name + ' '), `(${row.filter(Boolean).length} يومًا) · ${ranges.join('، ')}.`));
    });
    months(svg, days, x, [H - 9], top, bottom, W);
    const marker = s('line', { class: 'cross', y1: 3, y2: bottom + 5, 'stroke-width': 2 });
    svg.append(marker);
    move = i => {
      marker.setAttribute('x1', x(i));
      marker.setAttribute('x2', x(i));
    };
    move(dayIndex());
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom }, i => [
      h('b', null, dayName(days[i].m, days[i].d)),
      ...keys.map((key, j) => h('div', null, NAME[key], h('strong', null, labels[rows[j][i]]))),
    ], i => pickDay(days, i));
    $('polarPeriods').replaceChildren(...(summaries.length ? summaries : [h('li', null, 'تتوفر المواعيد الأربعة بالطريقة المختارة طوال السنة.')]));
  }

  function update(resize = false) {
    const o = { ...origin, lat }, times = lat === origin.lat ? base : E.compute(o);
    const { days } = year();
    $('polarDay').textContent = `مسار الشمس في 24 ساعة · ${dayName(o.m, o.d)} ${o.y}`;
    $('polarYearTitle').textContent = `توفر المواعيد عند عرض ${ltr(deg(lat, 2))} خلال ${o.y}`;
    compare(o, times);
    sunPlot(o, times);
    if (calendar?.days !== days || calendar.lat !== lat) {
      calendar = buildCalendar(o, days);
      yearPlot();
    } else if (resize) yearPlot();
    else move(dayIndex());
  }

  function setLatitude(value, editing = false) {
    lat = value;
    if (!editing) field.value = lat;
    slider.value = lat;
    slider.setAttribute('aria-valuetext', ltr(deg(lat, 4)));
    $('polarError').hidden = true;
    $('polarReset').setAttribute('aria-pressed', lat === origin.lat);
    for (const button of presets) button.setAttribute('aria-pressed', +button.dataset.polar === lat);
    update();
  }

  function draw(o, today) {
    const reset = !origin || o.lat !== origin.lat || o.lng !== origin.lng;
    origin = o;
    base = today;
    $('latitudeIntro').textContent = `نثبّت خط طول ${state.place} وتوقيت المكان وطريقة الحساب (${o.name}). جرّب خط عرض بين ${ltr('−89°')} و89°، والشمال موجب. تغيير العرض هنا لا يغيّر مواقيت الصفحة.`;
    missing();
    if (reset) setLatitude(o.lat);
    else update();
  }

  const presets = document.querySelectorAll('[data-polar]');
  for (const button of presets) button.onclick = () => setLatitude(+button.dataset.polar);
  $('polarReset').onclick = () => setLatitude(origin.lat);
  $('polarJune').onclick = () => selectDate({ y: origin.y, m: 6, d: 21 });
  $('polarDecember').onclick = () => selectDate({ y: origin.y, m: 12, d: 21 });
  // أثناء السحب نرسم مرة واحدة فقط في كل إطار.
  let frame;
  slider.oninput = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => setLatitude(slider.valueAsNumber));
  };
  field.oninput = () => { if (field.validity.valid) setLatitude(field.valueAsNumber, true) };
  field.onblur = () => {
    if (field.validity.valid) return;
    field.value = lat;
    $('polarError').textContent = 'اختر خط عرض بين −89° و89°. أُعيدت آخر قيمة صالحة.';
    $('polarError').hidden = false;
  };
  $('compareMissing').onclick = () => {
    setLatitude(origin.lat);
    PrayerNavigation.go('latitudes', 'polarLat');
  };
  return { draw, redraw: () => update(true) };
})();
