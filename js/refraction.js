// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerRefraction = (() => {
  const E = PrayerEngine;
  const { $, h, clock, dayName, deg, ltr } = PrayerUI;
  const { year, dayIndex } = PrayerCalculations;
  const temp = $('airTemp'), pressure = $('airPressure');
  const presets = document.querySelectorAll('[data-air]');
  const lines = [{ key: 'sunrise', color: 'eqt' }, { key: 'maghrib', color: 'solar', name: 'الغروب' }];
  let origin, base, plottedDays, plottedSettings, move, frame;

  const arc = value => ltr(value.toFixed(2) + '′');
  function difference(seconds) {
    if (!Number.isFinite(seconds)) return '—';
    const n = Math.round(Math.abs(seconds) * 10) / 10;
    return ltr((!n ? '' : seconds < 0 ? '−' : '+') + n) + ' ث';
  }

  // الحافة الظاهرية ثابتة عند الأفق. نغيّر موضع القرص الحقيقي وانحناء الشعاع فقط.
  function scene(arcmin) {
    const shift = arcmin * 23 / 16, centre = 111 + shift;
    $('airDisc').setAttribute('transform', `translate(485 ${centre})`);
    $('airRay').setAttribute('d', `M66 88 Q242 88 485 ${88 + shift}`);
    $('airLift').setAttribute('d', `M522 111h12m-6 0V${centre}m-6 0h12`);
    $('airLeader').setAttribute('d', `M485 ${centre + 27}V216`);
    $('airAngle').textContent = 'الانكسار ' + arc(arcmin);
  }

  function compare(t, p) {
    const both = E.refractionEdges(origin, t, p);
    const cases = [
      ['المرجع', { ...base, arcmin: 34 }],
      ['الحرارة فقط', E.refractionEdges(origin, t, 1010)],
      ['الضغط فقط', E.refractionEdges(origin, 10, p)],
      ['معًا', both],
    ];
    const rows = cases.map(([label, result], i) => {
      const cells = lines.map(({ key }) => {
        const time = result[key].time, gap = E.minuteGap(time, base[key].time) * 60;
        return h('td', null, clock(time, 1), i && Number.isFinite(time)
          ? h('small', null, difference(gap)) : null);
      });
      return h('tr', { class: result === both ? 'on' : '' }, h('th', { scope: 'row' }, label),
        h('td', null, arc(result.arcmin)), ...cells);
    });
    $('airTable').tBodies[0].replaceChildren(...rows);
    const length = result => result.maghrib.time - result.sunrise.time;
    const gain = Math.round((length(both) - length(base)) * 36000) / 10;
    const effect = !Number.isFinite(gain) ? 'تعذّرت مقارنة طول النهار لغياب الشروق أو الغروب.'
      : !gain ? 'لم يتغيّر طول النهار ضمن دقة العرض.'
      : `${gain > 0 ? 'يزيد' : 'ينقص'} طول النهار بمقدار ${Math.abs(gain)} ثانية عن المرجع.`;
    $('airSummary').textContent = `ارتفاع مركز الشمس عند ملامسة حافتها الأفق ${ltr(deg(both.sunrise.alt, 3))}. ${effect}`;
    scene(both.arcmin);
  }

  function redraw() {
    move = PrayerCharts.edgeChart($('airChart'), plottedDays, lines, difference);
  }

  function draw(o, today) {
    origin = o;
    base = today;
    const t = temp.valueAsNumber, p = pressure.valueAsNumber, settings = t + ',' + p;
    const { days } = year();
    $('airIntro').textContent = `${PrayerState.state.place} · ${dayName(o.m, o.d)} ${o.y}. غيّر الحرارة والضغط قرب الأفق. تظل مواقيت الصفحة الأساسية كما هي.`;
    $('airTempValue').value = t + ' °C';
    $('airPressureValue').value = p + ' hPa';
    temp.setAttribute('aria-valuetext', t + ' درجة مئوية');
    pressure.setAttribute('aria-valuetext', p + ' هكتوباسكال');
    for (const button of presets) button.setAttribute('aria-pressed', button.dataset.air === settings);
    const conditions = `${ltr(t + '°')}م · ${p} هكتوباسكال`;
    $('airConditions').textContent = conditions;
    compare(t, p);
    if (plottedDays === days && plottedSettings === settings) return move(dayIndex());
    plottedDays = days;
    plottedSettings = settings;
    $('airYear').textContent = `الفرق عن المرجع بالثواني خلال ${o.y} عند ${conditions}`;
    for (const line of lines) line.values = [];
    for (const day of days) {
      const { m, d, tz } = day;
      const edges = E.refractionEdges({ ...o, m, d, tz }, t, p);
      for (const line of lines) line.values.push(E.minuteGap(edges[line.key].time, day.t[line.key]) * 60);
    }
    redraw();
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw(origin, base));
  }
  temp.oninput = pressure.oninput = refresh;
  for (const button of presets) button.onclick = () => {
    [temp.value, pressure.value] = button.dataset.air.split(',');
    refresh();
  };
  return { draw, redraw };
})();
