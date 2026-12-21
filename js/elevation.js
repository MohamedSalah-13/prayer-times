// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerElevation = (() => {
  const E = PrayerEngine;
  const { PRAYERS } = PrayerCatalog;
  const { $, h, clock, dayName, ltr, deg, seconds } = PrayerUI;
  const { year, dayIndex } = PrayerCalculations;
  const field = $('heightInput'), slider = $('heightRange');
  const presets = document.querySelectorAll('#elevation [data-height]');
  const lines = [{ key: 'sunrise', color: 'eqt' }, { key: 'maghrib', color: 'solar' }];
  let height = field.valueAsNumber, page, pageTimes, origin, base, plottedDays, plottedHeight, move;

  function difference(minutes) {
    if (!Number.isFinite(minutes)) return '—';
    const t = Math.round(Math.abs(minutes) * 60);
    if (!t) return 'ثابت';
    return ltr((minutes < 0 ? '−' : '+') + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
  }

  // نكبّر الارتفاع في المقطع فقط. يمس خط النظر الدائرة عند نقطة الأفق.
  function scene() {
    const r = 1000, lift = 100 * Math.sqrt(height / 9000), y = 144 - lift;
    const angle = Math.acos(r / (r + lift));
    const x = 80 + r * Math.sin(angle), touchY = 1144 - r * Math.cos(angle);
    const shape = (id, d) => $(id).setAttribute('d', d);
    shape('heightCliff', `M0 144 L34 ${y + lift * .63} L58 ${y + lift * .22} L80 ${y} L91 ${y + lift * .56} L108 145 Z`);
    shape('dipLevel', `M80 ${y} H546`);
    shape('dipSight', `M80 ${y} L548 ${y + 468 * Math.tan(angle)}`);
    shape('dipSector', `M80 ${y} h96 A96 96 0 0 1 ${80 + 96 * Math.cos(angle)} ${y + 96 * Math.sin(angle)} Z`);
    $('dipTouch').setAttribute('cx', x);
    $('dipTouch').setAttribute('cy', touchY);
    $('dipTouch').setAttribute('r', height ? 6 : 11);
    $('dipEye').setAttribute('cy', y);
    $('levelLabel').setAttribute('y', y - 12);
    $('eyeLabel').setAttribute('y', y - 15);
  }

  function compare() {
    const elevated = E.compute({ ...origin, elevation: height });
    $('heightColumn').textContent = height + ' م';
    for (const [i, [key]] of PRAYERS.entries()) {
      const row = $('heightTable').tBodies[0].rows[i];
      const a = base[key].time, b = elevated[key].time, gap = E.minuteGap(b, a);
      row.cells[1].textContent = clock(a, 1);
      row.cells[2].textContent = clock(b, 1);
      row.cells[3].textContent = difference(gap);
      row.cells[3].className = gap < 0 ? 'earlier' : gap > 0 ? 'later' : '';
    }
    const dip = E.horizonDip(height);
    const length = t => t.maghrib.time - t.sunrise.time;
    const gain = (length(elevated) - length(base)) * 3600;
    const effect = !Number.isFinite(gain) ? 'تعذّرت مقارنة طول النهار لغياب الشروق أو الغروب.'
      : `يزيد طول النهار بمقدار ${seconds(gain)}.`;
    $('heightSummary').textContent = height
      ? `عند ارتفاع ${height} م ينخفض الأفق بمقدار ${ltr(deg(dip, 3))}. ${effect}`
      : 'عند سطح البحر يتطابق الأفق مع المستوى الأفقي، فتظلّ المواقيت المتاحة كما هي.';
    $('heightRule').textContent = 'الفرق بالدقائق والثواني قبل تقريب المواقيت. ' + (base.isha.fixed
      ? `يتبع العشاء المغرب لأن الفاصل بينهما ${base.isha.fixed} دقيقة.`
      : 'تظل زوايا الفجر والعشاء محسوبة من المستوى الأفقي للراصد.');
    $('heightFormula').textContent = `نعوّض عن h بالارتفاع بالمتر. نطرح انخفاض الأفق من ارتفاع مركز الشمس المعتاد عند الشروق والغروب (${ltr('−0.833°')})، فنحصل على ${ltr(deg(-.833 - dip, 3))}. نعيد حساب وقت بلوغ هذه الزاوية مع تثبيت الموقع وطريقة الحساب.`;
  }

  function redraw() {
    move = PrayerCharts.edgeChart($('elevationChart'), plottedDays, lines, difference);
  }

  function draw(o, today) {
    page = o;
    pageTimes = today;
    // المقارنة هنا بسطح البحر دائمًا، ولو اختير للمكان ارتفاع في إعدادات الصفحة.
    origin = { ...o, elevation: 0 };
    base = o.elevation ? E.compute(origin) : today;
    const { days } = year();
    $('elevationBase').textContent = `${PrayerState.state.place} · ${dayName(o.m, o.d)} ${o.y}. جرّب ارتفاعًا من 0 إلى 9000 متر مع أفق بحري مفتوح. تظل مواقيت الصفحة كما هي.${o.elevation ? ` ارتفاع المكان في الإعدادات ${o.elevation} م.` : ''}`;
    compare();
    if (plottedDays === days && plottedHeight === height) return move(dayIndex());
    plottedDays = days;
    plottedHeight = height;
    scene();
    $('heightYear').textContent = `الفرق عن سطح البحر بالدقائق عند ${height} م خلال ${o.y}`;
    for (const line of lines) line.values = [];
    for (const { m, d, tz, t } of days) {
      const edges = E.elevationEdges({ ...o, m, d, tz }, height);
      const sea = o.elevation ? E.elevationEdges({ ...o, m, d, tz }, 0) : null;
      for (const line of lines) line.values.push(E.minuteGap(edges[line.key].time, sea ? sea[line.key].time : t[line.key]));
    }
    redraw();
  }

  function controls() {
    slider.value = height;
    slider.setAttribute('aria-valuetext', height + ' متر');
    for (const button of presets) button.setAttribute('aria-pressed', +button.dataset.height === height);
  }
  let frame;
  function setHeight(value, editing = false) {
    $('heightError').hidden = true;
    height = value;
    if (!editing) field.value = height;
    controls();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw(page, pageTimes));
  }
  $('heightTable').tBodies[0].append(...PRAYERS.map(([, name]) => h('tr', null,
    h('th', { scope: 'row' }, name), h('td'), h('td'), h('td'))));
  controls();
  for (const button of presets) button.onclick = () => setHeight(+button.dataset.height);
  slider.oninput = () => setHeight(slider.valueAsNumber);
  field.oninput = () => { if (field.validity.valid) setHeight(field.valueAsNumber, true) };
  field.onblur = () => {
    if (field.validity.valid) return;
    field.value = height;
    $('heightError').textContent = 'أدخل عددًا صحيحًا من 0 إلى 9000 متر. أُعيدت آخر قيمة صالحة.';
    $('heightError').hidden = false;
  };
  return { draw, redraw };
})();
