// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerCoordinates = (() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME } = PrayerCatalog;
  const { $, h, s, dayName, ltr, deg, hm } = PrayerUI;
  const { timeOf } = PrayerCalculations;
  const { ticks, path, range } = PrayerCharts;
  const axes = [
    { key: 'lat', id: 'geoLat', limit: E.LATITUDE_LIMIT, step: 1, half: 45, name: 'العرض' },
    { key: 'lng', id: 'geoLng', limit: 180, step: 2, half: 90, name: 'الطول' },
  ];
  let origin, base, prayer = PrayerState.state.prayer;
  const point = {};
  const round = value => +value.toFixed(4);
  const minutes = v => {
    if (!Number.isFinite(v)) return '—';
    const sign = Math.abs(v) < .05 ? '' : v > 0 ? '+' : '−';
    return ltr(sign + Math.abs(v).toFixed(1)) + ' د';
  };
  const gap = (times, k) => E.minuteGap(times[k].time, base[k].time);
  const at = (lat, lng) => lat === origin.lat && lng === origin.lng ? base : E.locationTimes(origin, lat, lng);
  const isolated = (key, value) => key === 'lat' ? at(value, origin.lng) : at(origin.lat, value);

  // المنحنيان مستقلان. لا نعيد حساب عيناتهما عند سحب أيّ من المؤشرين.
  function plot(axis) {
    const { id, limit, step, half, samples, key } = axis;
    const host = $(id + 'Chart'), W = host.clientWidth || 360, H = 164;
    const left = 46, right = W - 17, bottom = H - 29;
    const x = value => left + (value + limit) / (2 * limit) * (right - left);
    const values = samples.map(t => gap(t, prayer));
    const [lo, hi] = range([0, ...values], 4);
    const y = v => bottom - (v - lo) / (hi - lo) * (bottom - 12);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' });
    const label = (px, py, str, anchor = 'middle') => s('text', { x: px, y: py, 'text-anchor': anchor }, str);
    const tick = v => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v);
    for (const v of ticks(lo, hi, [1, 2, 5, 10, 20, 30, 60, 120, 240, 360, 720], 5)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: left, x2: right, y1: y(v), y2: y(v) }),
        label(left - 7, y(v) + 4, tick(v), 'end'));
    }
    for (const v of (W < 320 ? [-limit, 0, limit] : [-limit, -half, 0, half, limit])) {
      svg.append(s('line', { class: 'grid', x1: x(v), x2: x(v), y1: 12, y2: bottom }),
        label(x(v), H - 7, deg(v, 0), v === limit ? 'end' : v === -limit ? 'start' : 'middle'));
    }
    const ref = x(origin[key]);
    svg.append(s('line', { class: 'ref', x1: ref, x2: ref, y1: 12, y2: bottom }));
    if (Number.isFinite(base[prayer].time)) {
      // ينقطع خط الطول عند الانتقال بين نصفي الكرة المتقابلين.
      svg.append(s('path', { class: 'ln', stroke: 'var(--c)',
        d: path(values, j => x(j * step - limit), y, key === 'lng' ? 720 : Infinity) }));
    } else {
      svg.append(label((left + right) / 2, 54, 'موعد الأصل غير متاح'));
    }
    const marker = s('line', { stroke: 'var(--c)', y1: 12, y2: bottom, opacity: .65 });
    const dot = s('circle', { class: 'dot', r: 5.5, fill: 'var(--c)' });
    svg.append(marker, dot);
    host.replaceChildren(svg);
    host.setAttribute('aria-label', `فرق ${NAME[prayer]} بالدقائق عند تغيير خط ${axis.name} وحده. الخط المتقطع للمكان الأصلي.`);
    svg.onclick = e => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      const value = (px - left) / (right - left) * 2 * limit - limit;
      point[key] = +Math.max(-limit, Math.min(limit, value)).toFixed(1);
      update();
    };
    axis.mark = delta => {
      const px = x(point[key]);
      marker.setAttribute('x1', px);
      marker.setAttribute('x2', px);
      dot.setAttribute('visibility', Number.isFinite(delta) ? 'visible' : 'hidden');
      if (Number.isFinite(delta)) {
        dot.setAttribute('cx', px);
        dot.setAttribute('cy', Math.max(12, Math.min(bottom, y(delta))));
      }
    };
  }

  function update(editing) {
    $('geoError').hidden = true;
    $('geoNorth').disabled = round(point.lat + 10) > E.LATITUDE_LIMIT;
    $('geoSouth').disabled = round(point.lat - 10) < -E.LATITUDE_LIMIT;
    const result = at(point.lat, point.lng);
    for (const axis of axes) {
      const { key, id } = axis, value = point[key];
      const times = isolated(key, value), delta = gap(times, prayer);
      if (editing !== key) $(id).value = value;
      $(id + 'Range').value = value;
      $(id + 'Range').setAttribute('aria-valuetext', deg(value, 4));
      $(id + 'Read').textContent = `${NAME[prayer]} ${timeOf(prayer, times[prayer].time)} · ${minutes(delta)}`;
      axis.mark(delta);
    }
    for (const [i, [key]] of PRAYERS.entries()) {
      const row = $('geoTable').tBodies[0].rows[i];
      row.classList.toggle('on', key === prayer);
      row.cells[1].textContent = timeOf(key, base[key].time);
      row.cells[2].textContent = timeOf(key, result[key].time);
      row.cells[3].textContent = minutes(gap(result, key));
    }
    const duration = t => t.maghrib.time - t.sunrise.time;
    const shift = E.longitudeShift(origin.lng, point.lng);
    const notes = [shift === 0 ? 'يتغيّر طول النهار مع خط العرض والفصل، ويبقى الظهر ثابتًا عند تثبيت خط الطول.'
      : `تحرّكت ${ltr(deg(Math.abs(shift)))} ${shift > 0 ? 'شرقًا' : 'غربًا'}، ف${shift > 0 ? 'تقدّم' : 'تأخّر'} الظهر بنحو ${Math.abs(shift * 4).toFixed(1)} دقيقة، أي أربع دقائق لكل درجة.`];
    if (Number.isFinite(duration(result)) && Number.isFinite(duration(base))) {
      notes.push(`طول النهار في الأصل ${hm(duration(base))}، وفي التجربة ${hm(duration(result))}.`);
    } else notes.push('لا يمكن حساب طول النهار لغياب الشروق أو الغروب.');
    if (PRAYERS.some(([k]) => !Number.isFinite(result[k].time))) notes.push('لا تتحقق بعض العلامات الفلكية عند الإحداثيات المختارة في هذا اليوم.');
    $('geoSummary').textContent = notes.join(' ');
  }

  function setPoint(lat, lng) {
    point.lat = lat;
    point.lng = lng;
    update();
  }
  function redraw() {
    for (const axis of axes) plot(axis);
    update();
  }
  function selectPrayer(key) {
    prayer = key;
    $('geoPrayer').value = key;
    redraw();
  }
  function draw(o, today) {
    if (!origin || origin.lat !== o.lat || origin.lng !== o.lng) {
      point.lat = o.lat;
      point.lng = o.lng;
    }
    origin = o;
    base = today;
    const { place, zone } = PrayerState.state;
    $('geoBase').textContent = `الأصل ${place} يوم ${dayName(o.m, o.d)} ${o.y}، عند عرض ${ltr(deg(o.lat, 4))} وطول ${ltr(deg(o.lng, 4))}. نثبّت توقيت ${ltr(zone)} وطريقة الحساب ومذهب العصر. التجربة لا تغيّر إعدادات الصفحة.`;
    for (const axis of axes) {
      const { limit, step, key } = axis;
      axis.samples = Array.from({ length: 2 * limit / step + 1 }, (_, j) => isolated(key, j * step - limit));
    }
    redraw();
  }

  $('geoPrayer').append(...PRAYERS.map(([key, name]) => h('option', { value: key }, name)));
  $('geoPrayer').value = prayer;
  $('geoPrayer').onchange = e => selectPrayer(e.target.value);
  $('geoTable').tBodies[0].append(...PRAYERS.map(([, name]) => h('tr', null,
    h('th', { scope: 'row' }, name), h('td'), h('td'), h('td'))));
  for (const { id, key, limit } of axes) {
    const field = $(id);
    $(id + 'Range').oninput = e => {
      point[key] = e.target.valueAsNumber;
      update();
    };
    field.oninput = () => {
      if (field.validity.valid) {
        point[key] = field.valueAsNumber;
        update(key);
      }
    };
    field.onchange = () => {
      if (field.validity.valid) return;
      field.value = point[key];
      $('geoError').textContent = `أدخل درجة بين ${ltr('−' + limit)} و${limit}. أُعيدت آخر قيمة صالحة.`;
      $('geoError').hidden = false;
    };
  }
  $('geoReset').onclick = () => setPoint(origin.lat, origin.lng);
  $('geoEquator').onclick = () => setPoint(0, point.lng);
  $('geoNorth').onclick = () => setPoint(round(point.lat + 10), point.lng);
  $('geoSouth').onclick = () => setPoint(round(point.lat - 10), point.lng);
  $('geoEast').onclick = () => setPoint(point.lat, round(point.lng > 179 ? point.lng - 359 : point.lng + 1));
  $('geoWest').onclick = () => setPoint(point.lat, round(point.lng < -179 ? point.lng + 359 : point.lng - 1));
  return { draw, redraw, selectPrayer };
})();
