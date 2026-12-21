// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerFasting = (() => {
  const E = PrayerEngine;
  const { HIJRI } = PrayerCatalog;
  const { $, h, s, dayName, seconds, hm } = PrayerUI;
  const { state } = PrayerState;
  const { tableDays, dayTime, estimateNote, hijriOn, hijriBasis, dayIndex, extra, extraNote } = PrayerCalculations;
  const { chartWidth, dayMarker, ticks, HOURS, range, path, text, months, hover, pickDay } = PrayerCharts;

  // ---------- ساعات الصيام ----------

  let updateFastDay;
  function drawFast(dateOnly = false) {
    if (dateOnly) return updateFastDay(dayIndex());
    // الصيام من فجر الجدول إلى مغربه، فتدخل دقائق الاحتياط في المدة كما تدخل في الموعدين.
    const added = extraNote({ fajr: 'الفجر', maghrib: 'المغرب' }), gap = (extra('maghrib') - extra('imsak')) / 60;
    const days = tableDays(), n = days.length, i = dayIndex(), v = days.map(d => d.t.maghrib - d.t.fajr + gap), hij = E.hasHijri ? days.map(({ m, d }) => hijriOn(state.y, m, d)) : null;
    // أيام رمضان الواقعة في هذه السنة الميلادية، وقد تكون قطعتين
    const runs = [];
    if (hij) hij.forEach((x, j) => { if (x.m !== 9) return; const last = runs[runs.length - 1]; last && last.to === j - 1 ? last.to = j : runs.push({ from: j, to: j, y: x.y }) });
    const on = d => dayName(days[d].m, days[d].d), hDate = j => hij ? `${hij[j].d} ${HIJRI[hij[j].m - 1]} ${hij[j].y}` : '';

    const host = $('fastChart'), W = chartWidth(), L = 12, R = 76, top = 26, ph = 190, H = top + ph + 30;
    const x = j => L + j / (n - 1) * (W - L - R), [lo, hi] = range(v, .5), y = t => top + ph - (t - lo) / (hi - lo) * ph;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [top + ph + 18], top, top + ph, W);
    for (const t of ticks(lo, hi, HOURS, 6)) svg.append(s('line', { class: 'grid', x1: L, x2: W - R, y1: y(t), y2: y(t) }), text(W - R + 8, y(t) + 4, hm(t), 'left'));
    for (const r of runs) {
      const a = x(r.from), b = Math.max(x(r.to), a + 2), mid = (a + b) / 2;
      svg.append(s('rect', { x: a, y: top, width: b - a, height: ph, fill: 'var(--asr)', opacity: .18 }));
      svg.append(text(mid < L + 60 ? L : mid > W - R - 60 ? W - R : mid, top - 8, `رمضان ${r.y}`, mid < L + 60 ? 'left' : mid > W - R - 60 ? 'right' : 'middle', 'strong'));
    }
    svg.append(s('path', { class: 'ln', d: path(v, x, y, Infinity), stroke: 'var(--bar)' }));
    const known = v.map((t, j) => [t, j]).filter(([t]) => isFinite(t));
    const longest = known.reduce((a, b) => b[0] > a[0] ? b : a, [-Infinity, -1])[1], shortest = known.reduce((a, b) => b[0] < a[0] ? b : a, [Infinity, -1])[1];
    for (const [j, up, word] of [[longest, true, 'الأطول'], [shortest, false, 'الأقصر']]) {
      if (j < 0) continue;
      const px = x(j), py = y(v[j]), side = px < L + 110 ? 'left' : px > W - R - 110 ? 'right' : 'middle';
      svg.append(s('circle', { class: 'dot', cx: px, cy: py, r: 5, fill: 'var(--bar)' }));
      svg.append(text(side === 'left' ? Math.max(px - 6, L) : side === 'right' ? px + 6 : px, up ? py + 22 : py - 12, `${word}: ${hm(v[j])} · ${on(j)}`, side, 'strong'));
    }
    const move = dayMarker(svg, x, top, top + ph, j => [[y(v[j]), 'var(--ink)']], 5.5);
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => [
      h('b', null, on(j) + (hij ? ` · ${hDate(j)}` : '')),
      h('div', { style: '--c:var(--bar)' }, h('i'), h('strong', { class: 'num' }, hm(v[j])), h('span', null, 'مدة الصيام')),
      h('span', null, `الفجر ${dayTime('fajr', days[j], false, 'imsak')} · المغرب ${dayTime('maghrib', days[j])}`),
    ], j => pickDay(days, j));
    host.setAttribute('aria-label', `مدة الصيام من الفجر إلى المغرب في ${state.place} لكل يوم من ${state.y}.`);

    $('fastTitle').textContent = `ساعات الصيام في ${state.place} على مدار ${state.y}`;
    function describeDay(j) {
      const step = (v[j] - v[j - 1]) * 3600;
      $('fastSub').textContent = `من الفجر إلى المغرب${added ? ` بعد دقائق الاحتياط (${added})` : ''}. يوم ${on(j)}${hij ? ` (${hDate(j)})` : ''}: ${isFinite(v[j]) ? hm(v[j]) : 'لا يتحقق الفجر أو المغرب، فلا تُحسب المدة'}`
        + (isFinite(step) && Math.abs(step) >= .5 ? `، ${step > 0 ? 'أطول' : 'أقصر'} من أمس بـ ${seconds(step)}.` : '.');
    }
    describeDay(i);
    updateFastDay = j => {
      move(j);
      describeDay(j);
      for (const row of $('ramadan').tBodies[0].rows) row.classList.toggle('on', +row.dataset.day === j);
    };
    const missing = v.filter(t => !isFinite(t)).length;
    $('fastFacts').replaceChildren(...[
      longest >= 0 ? h('li', null, `${missing ? 'أطول صيام يمكن حسابه في السنة' : 'أطول صيام في السنة'} يوم ${on(longest)}: ${hm(v[longest])}. وأقصره يوم ${on(shortest)}: ${hm(v[shortest])}.`) : null,
      ...runs.map(r => {
        const part = v.slice(r.from, r.to + 1).filter(isFinite), whole = hij[r.from].d === 1 && hij[r.to].d >= 29;
        return h('li', null, `رمضان ${r.y}هـ${whole ? '' : ` (الجزء الواقع في ${state.y})`}، من ${on(r.from)} إلى ${on(r.to)}: `
          + (part.length ? `الصيام بين ${hm(Math.min(...part))} و${hm(Math.max(...part))}.` : 'لا يتحقق الفجر أو المغرب في أيامه هنا.'));
      }),
      missing ? h('li', null, `في ${missing} يومًا من السنة لا يتحقق الفجر أو المغرب فلكيًا في هذا المكان، فينقطع الخط. يمكن تقديرهما من «تقدير المواعيد الغائبة» في قسم مواقيت اليوم.`) : null,
    ].filter(Boolean));

    // يُعرض الفجر هنا للإمساك، فيتقدّم في التقريب الاحتياطي بدل أن يتأخر.
    $('imsakNote').hidden = state.rounding !== 'safe';
    $('fastAdjust').hidden = !added;
    $('fastAdjust').textContent = added ? ` تتضمن دقائق الاحتياط: ${added}.` : '';
    const guessed = estimateNote(runs.flatMap(r => days.slice(r.from, r.to + 1)));
    $('fastGuess').hidden = !guessed;
    $('fastGuess').textContent = guessed ? ' ' + guessed : '';
    $('ramadanBasis').textContent = `بداية رمضان هنا بحساب ${hijriBasis()}، ${state.hijri ? 'كما اخترت في الإعدادات' : 'وقد تتقدم أو تتأخر يومًا بحسب رؤية الهلال في بلدك، ويمكن تصحيحها من الإعدادات'}.`;
    $('ramadanBox').hidden = !runs.length;
    if (!runs.length) return;
    $('ramadanTitle').textContent = `إمساكية رمضان في ${state.place}`;
    $('ramadan').tHead.replaceChildren(h('tr', null, ...['رمضان', 'التاريخ', 'الفجر (الإمساك)', 'المغرب (الإفطار)', 'مدة الصيام'].map(w => h('th', null, w))));
    $('ramadan').tBodies[0].replaceChildren(...runs.flatMap(r => Array.from({ length: r.to - r.from + 1 }, (_, k) => r.from + k)).map(j =>
      h('tr', { 'data-day': j, class: j === i ? 'on' : '', onclick: () => pickDay(days, j) },
        h('td', null, `${hij[j].d} رمضان ${hij[j].y}`), h('td', null, on(j)), h('td', null, dayTime('fajr', days[j], false, 'imsak')), h('td', null, dayTime('maghrib', days[j])), h('td', null, hm(v[j])))));
  }

  return { drawFast };
})();
