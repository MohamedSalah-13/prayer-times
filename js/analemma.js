// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerAnalemma = (() => {
  const E = PrayerEngine;
  const { PRAYERS, MONTHS } = PrayerCatalog;
  const { $, h, s, dayName, clock, ltr, deg, seconds, change, span } = PrayerUI;
  const { state } = PrayerState;
  const { params } = PrayerCalculations;
  const { create, names, shifted } = PrayerYearPreview;
  const host = $('anaPlot'), table = $('anaTable');
  let days, points, events, colors, index, move;
  const date = i => dayName(days[i].m, days[i].d);
  const signed = value => (value < 0 ? '−' : value > 0 ? '+' : '') + Math.abs(value);
  function delta(seconds) {
    const t = Math.round(Math.abs(seconds));
    return ltr((t ? seconds < 0 ? '−' : '+' : '') + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
  }

  // منحنى مغلق بإحداثيين فلكيين. نختار أقرب عيّنة في البعدين حتى قرب تقاطع الحلقتين.
  function plot() {
    const W = host.clientWidth || 440, H = Math.max(366, Math.min(470, W));
    const left = 42, right = W - 16, top = 62, bottom = H - 62;
    const x = v => left + (v + 18) / 36 * (right - left);
    const y = v => top + (26 - v) / 52 * (bottom - top);
    const xy = points.map(p => [x(p.minutes), y(p.decl)]);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const label = (px, py, str, anchor = 'middle') => s('text', { x: px, y: py, 'text-anchor': anchor }, str);
    const line = (x1, y1, x2, y2, bold) => s('line', { x1, y1, x2, y2, stroke: bold ? '#b9ccee80' : '#c8dcff26' });
    for (let v = -15; v <= 15; v += 5) {
      svg.append(line(x(v), top, x(v), bottom, !v), label(x(v), H - 32, signed(v)));
    }
    for (let v = -20; v <= 20; v += 10) {
      svg.append(line(left, y(v), right, y(v), !v), label(left - 6, y(v) + 4, signed(v) + '°', 'end'));
    }
    svg.append(label(W / 2, H - 10, 'معادلة الزمن بالدقائق'));
    const heading = label(W / 2, 21, ''), reading = label(W / 2, 40, '');
    heading.setAttribute('class', 'readout');
    heading.style.direction = reading.style.direction = 'rtl';
    svg.append(heading, reading);
    events.forEach(({ index: start }, j) => {
      const end = events[(j + 1) % 4].index;
      const arc = start < end ? xy.slice(start, end + 1) : xy.slice(start).concat(xy.slice(0, end + 1));
      const d = arc.map(([a, b], k) => (k ? 'L' : 'M') + a.toFixed(2) + ' ' + b.toFixed(2)).join('');
      svg.append(s('path', { d, stroke: colors[j], fill: 'none', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    });
    const marker = s('g', { 'pointer-events': 'none' });
    const horizontal = line(left, 0, right, 0, true), vertical = line(0, top, 0, bottom, true);
    for (const guide of [horizontal, vertical]) guide.setAttribute('stroke-dasharray', '3 5');
    svg.append(horizontal, vertical);
    events.forEach(({ index: at }, j) => {
      const [a, b] = xy[at], month = MONTHS[days[at].m - 1];
      svg.append(s('circle', { cx: a, cy: b, r: 4.5, fill: colors[j], stroke: '#fff', 'stroke-width': 1.5 }),
        j % 2 ? label(a, b + (j === 1 ? -12 : 19), month)
          : label(a + (j === 0 ? -12 : 12), b - 8, month, j === 0 ? 'end' : 'start'));
    });
    marker.append(s('circle', { r: 14, fill: '#ffcb5240' }),
      s('circle', { r: 7, fill: '#ffd266', stroke: '#fff', 'stroke-width': 2 }));
    svg.append(marker);
    const tip = h('div', { class: 'tip', hidden: true });
    host.replaceChildren(svg, tip);
    function nearest(e) {
      const box = svg.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
      let best = 0, distance = Infinity;
      xy.forEach(([a, b], i) => {
        const d = (a - px) ** 2 + (b - py) ** 2;
        if (d < distance) { distance = d; best = i }
      });
      return best;
    }
    svg.onpointermove = e => {
      if (e.pointerType === 'touch') return;
      const i = nearest(e), [a, b] = xy[i];
      tip.replaceChildren(h('b', null, date(i)), delta(points[i].minutes * 60) + ' · ' + ltr(deg(points[i].decl)));
      tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, a < W / 2 ? a + 15 : a - 15 - tip.offsetWidth)) + 'px';
      tip.style.top = Math.min(H - tip.offsetHeight, b - 20) + 'px';
    };
    svg.onpointerleave = () => { tip.hidden = true };
    svg.onclick = e => { tip.hidden = true; preview(nearest(e)) };
    move = i => {
      const [a, b] = xy[i], p = points[i];
      marker.setAttribute('transform', `translate(${a} ${b})`);
      horizontal.setAttribute('transform', `translate(0 ${b})`);
      vertical.setAttribute('transform', `translate(${a} 0)`);
      const quarter = events.reduce((q, event) => i >= event.index ? event.quarter : q, 3);
      heading.textContent = `${date(i)} · ${names[shifted(quarter)]}`;
      reading.textContent = `ميل الشمس ${ltr(deg(p.decl))}   ·   المعادلة ${delta(p.minutes * 60)}`;
      host.setAttribute('aria-label', `الأنالِمّا في ${heading.textContent}. ${reading.textContent}`);
    };
  }

  function setup(calendar, transitions, palette) {
    days = calendar;
    events = transitions;
    colors = palette;
    points = days.map(d => E.analemmaPoint(state.y, d.m, d.d, state.lng));
    $('anaIntro').textContent = `${state.place} · ${state.y}. كل نقطة عند الظهر الشمسي المتوسط ليوم واحد. ميل الشمس رأسيًا وفرق الوقت أفقيًا. الألوان لفصول النصف ${state.lat < 0 ? 'الجنوبي' : 'الشمالي'}.`;
    $('anaExtremes').replaceChildren(...[1, -1].map(sign => {
      const i = points.reduce((best, p, j) => sign * (p.minutes - points[best].minutes) > 0 ? j : best, 0);
      return h('button', { type: 'button', onclick: () => preview(i) }, sign > 0 ? 'أكبر تقدّم للمزولة' : 'أكبر تأخّر للمزولة',
        h('small', null, date(i) + ' · ' + delta(points[i].minutes * 60)));
    }));
    plot();
  }

  function show(i) {
    index = i;
    move(i);
    const { m, d, tz, effects } = days[i], point = points[i];
    const times = E.compute({ y: state.y, m, d, tz, lat: state.lat, lng: state.lng, asr: state.asr, ...params() });
    $('anaApparent').textContent = span(point.apparent);
    const diff = point.minutes * 60;
    $('anaReading').textContent = Math.abs(diff) < .5 ? 'يتطابق الوقتان لأقرب ثانية.'
      : `المزولة ${diff > 0 ? 'تسبق' : 'تتأخر عن'} الوقت المتوسط بـ ${seconds(diff).replaceAll(' ', '\u00a0')}.`;
    PRAYERS.forEach(([key], j) => {
      const cells = table.tBodies[0].rows[j].cells, event = times[key], impact = E.equationImpact(event);
      cells[1].textContent = impact ? clock(impact.baseline, 1) : '—';
      cells[2].textContent = clock(event.time, 1);
      cells[3].textContent = impact ? delta(impact.shift) : '—';
      cells[3].className = !impact ? '' : impact.shift > 0 ? 'late' : 'early';
    });
    const noon = E.equationImpact(times.dhuhr);
    const since = effects.dhuhr.eqt;
    const detail = Math.abs(since) < .5 ? 'أثر تغيّر المعادلة عن أمس أقل من نصف ثانية.'
      : `مقارنة بأمس، ${change(since)} بفعل معادلة الزمن وحدها.`;
    $('anaStory').textContent = `بتوقيت ${state.place}، يوافق الظهر الشمسي المتوسط ${clock(noon.baseline, 1)}، ويحلّ الظهر الفعلي عند ${clock(times.dhuhr.time, 1)}. ${detail}`;
  }

  const { preview, draw } = create('analemma', 'ana', setup, show);
  table.tBodies[0].append(...PRAYERS.map(([, name]) => h('tr', null, h('th', { scope: 'row' }, name), h('td'), h('td'), h('td'))));
  host.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    preview(Math.max(0, Math.min(days.length - 1, index + (e.key === 'ArrowLeft' ? -1 : 1))));
  };
  return { draw, redraw() { plot(); move(index) } };
})();
