// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerCharts = (() => {
  const { PRAYERS, NAME, MONTHS } = PrayerCatalog;
  const { $, h, s, clock, dayName, change } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { year, dayIndex, params, turningPoints, timeOf } = PrayerCalculations;

  // ---------- الرسم ----------
  // تشترك الرسوم بعرض القسم. نقيسه عند تغيّر العرض فقط، قبل رسم الأقسام.
  let width = $('cards').clientWidth || 900;
  const chartWidth = () => width;
  function observeWidth(redraw) {
    const observer = new ResizeObserver(entries => {
      const next = Math.round(entries.find(entry => entry.contentRect.width)?.contentRect.width || 0);
      if (!next || next === width) return;
      width = next;
      redraw();
    });
    // قد تكون مجموعة المنحنى السنوي مطويّة. نأخذ العرض من أول قسم ظاهر.
    for (const section of document.querySelectorAll('.sectionGroup > section:first-of-type')) observer.observe(section);
  }

  // نحرك مؤشر اليوم ونقاطه وحدها ما دام المنحنى السنوي نفسه صالحًا.
  function dayMarker(svg, x, top, bottom, dots, radius = 5) {
    const group = s('g');
    svg.append(group);
    function move(i) {
      group.replaceChildren(s('line', { class: 'ref', x1: x(i), x2: x(i), y1: top, y2: bottom }));
      for (const [cy, fill] of dots(i)) {
        if (Number.isFinite(cy)) group.append(s('circle', { class: 'dot', cx: x(i), cy, r: radius, fill }));
      }
    }
    move(dayIndex());
    return move;
  }
  function ticks(min, max, steps, most) {
    const step = steps.find(x => (max - min) / x <= most) || steps[steps.length - 1], out = [];
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  const HOURS = [1 / 60, 2 / 60, 5 / 60, 10 / 60, 15 / 60, .5, 1, 2, 3, 6], SECONDS = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600];
  function range(values, least) {
    let lo = Infinity, hi = -Infinity;
    for (const v of values) if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
    if (lo > hi) { lo = 0; hi = 1 }
    const grow = Math.max(least - (hi - lo), 0) / 2 + (hi - lo) * .06;
    return [lo - grow, hi + grow];
  }
  // الخط ينقطع حيث لا قيمة، وحيث تقفز الساعة قفزة التوقيت الصيفي
  function path(values, x, y, jump) {
    let d = '', pen = false, prev = 0;
    values.forEach((v, i) => {
      if (!isFinite(v)) { pen = false; return }
      if (pen && Math.abs(v - prev) > jump) pen = false;
      d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1);
      pen = true; prev = v;
    });
    return d;
  }
  // المساحة بين الخط وخط الصفر، قطعة لكل امتداد متصل من القيم
  function area(values, x, y, zero) {
    let d = '', from = -1;
    for (let i = 0; i <= values.length; i++) {
      const on = i < values.length && isFinite(values[i]);
      if (on && from < 0) { from = i; d += `M${x(i).toFixed(1)} ${zero}` }
      if (on) d += `L${x(i).toFixed(1)} ${y(values[i]).toFixed(1)}`;
      if (!on && from >= 0) { d += `L${x(i - 1).toFixed(1)} ${zero}Z`; from = -1 }
    }
    return d;
  }
  // النص في الصفحة من اليمين لليسار: side هو الطرف الذي يقع عند x
  const text = (x, y, str, side = 'middle', cls) => s('text', { x, y, 'text-anchor': side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle', ...(cls ? { class: cls } : {}) }, str);
  function months(svg, days, x, rows, top, bottom, W) {
    const every = x(days.length - 1) - x(0) < 270 ? 3 : W < 620 ? 2 : 1;
    days.forEach((day, i) => {
      if (day.d !== 1) return;
      if (i) svg.append(s('line', { class: 'grid', x1: x(i), x2: x(i), y1: top, y2: bottom }));
      if ((day.m - 1) % every) return;
      const mid = x(i + 14);
      for (const y of rows) svg.append(text(mid, y, MONTHS[day.m - 1]));
    });
  }
  function hover(host, svg, g, build, pick) {
    const cross = s('line', { class: 'cross', y1: g.top, y2: g.bottom, visibility: 'hidden' }), tip = h('div', { class: 'tip', hidden: true });
    svg.append(cross); host.append(tip);
    const index = e => Math.max(0, Math.min(g.n - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - g.L) / (g.W - g.L - g.R) * (g.n - 1))));
    let last = -1;
    svg.addEventListener('pointermove', e => {
      const i = index(e), px = g.x(i);
      if (i === last && !tip.hidden) return;
      last = i;
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
      tip.replaceChildren(...build(i)); tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(g.W - w, px < g.W / 2 ? px + 14 : px - w - 14)) + 'px';
      tip.style.top = g.top + 'px';
    });
    svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true });
    svg.addEventListener('click', e => {
      cross.setAttribute('visibility', 'hidden');
      tip.hidden = true;
      pick(index(e));
    });
  }
  const tipRow = (key, label, value) => h('div', { style: `--c:var(--${key})` }, h('i'), h('strong', { class: 'num' }, value), h('span', null, label));
  const pickDay = (days, i) => selectDate({ y: state.y, m: days[i].m, d: days[i].d });

  // الشروق والغروب في تجربتي الارتفاع والانكسار. تختلف وحدة المحور والتلميح.
  function edgeChart(host, days, lines, difference) {
    const W = chartWidth(), n = days.length;
    const L = 10, R = 56, top = 10, bottom = 192, H = bottom + 32;
    const x = i => L + i / (n - 1) * (W - L - R);
    const [lo, hi] = range([0, ...lines.flatMap(line => line.values)], 1);
    const y = v => top + (hi - v) / (hi - lo) * (bottom - top);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [bottom + 20], top, bottom, W);
    for (const v of ticks(lo, hi, [.2, .5, ...SECONDS, 1200, 2400], 6)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(v), y2: y(v) }),
        text(W - R + 6, y(v) + 4, PrayerUI.ltr((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v)), 'left'));
    }
    for (const { values, color } of lines) {
      svg.append(s('path', { class: 'ln', stroke: `var(--${color})`, d: path(values, x, y, Infinity),
        'stroke-dasharray': color === 'eqt' ? '6 4' : 'none' }));
    }
    const move = dayMarker(svg, x, top, bottom, i => lines.map(l => [y(l.values[i]), `var(--${l.color})`]));
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom }, i => [
      h('b', null, dayName(days[i].m, days[i].d)),
      ...lines.map(l => tipRow(l.color, l.name || NAME[l.key], difference(l.values[i]))),
    ], i => pickDay(days, i));
    return move;
  }

  let moveYear, moveAll;
  function drawYear(dateOnly = false) {
    const host = $('yearChart'), { days, std, changes } = year(), key = state.prayer, n = days.length;
    $('yearSub').textContent = `الخط المتقطع هو ${dayName(state.m, state.d)}، والأعمدة المظللة هي الأيام التي لا يبعد فيها الوقت عن القمة أو القاع أكثر من دقيقة واحدة. الأسهم ← → على الرسم تنقل اليوم.`;
    if (key === 'isha' && params().ramadanMin) $('yearSub').textContent += ' يتغير الفاصل بعد المغرب نصف ساعة عند بداية ليالي رمضان ونهايتها.';
    if (changes && !state.dst) $('yearSub').textContent += ' الرسم وحده بتوقيت ثابت طوال السنة، وتبقى المواقيت والجداول بتوقيت المكان الفعلي.';
    if (dateOnly) return moveYear(dayIndex());
    const W = chartWidth(), L = 12, R = 76, A = { top: 30, h: 250 }, H = A.top + A.h + 30;
    const flat = days.map(d => d.t[key] - (d.tz - std));
    const shown = state.dst ? days.map(d => d.t[key]) : flat;
    $('dstBox').hidden = !changes;
    $('dst').checked = state.dst;
    const x = i => L + i / (n - 1) * (W - L - R);
    const [lo, hi] = range(shown, 4 / 60), ya = v => A.top + A.h - (v - lo) / (hi - lo) * A.h;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }), color = `var(--${key})`;

    months(svg, days, x, [A.top + A.h + 18], A.top, A.top + A.h, W);
    for (const v of ticks(lo, hi, HOURS, 6)) {
      svg.append(s('line', { class: 'grid', x1: L, x2: W - R, y1: ya(v), y2: ya(v) }), text(W - R + 8, ya(v) + 4, clock(v, 60, true), 'left'));
    }

    // الأيام التي لا تبعد عن نقطة الانقلاب أكثر من دقيقة
    const turns = turningPoints(flat);
    for (const t of turns) {
      for (const [a, b] of t.from <= t.to ? [[t.from, t.to]] : [[t.from, n - 1], [0, t.to]]) {
        svg.append(s('rect', { x: x(a), y: A.top, width: Math.max(x(b) - x(a), 2), height: A.h, fill: color, opacity: .12 }));
      }
    }
    svg.append(s('path', { class: 'ln', d: path(shown, x, ya, .4), stroke: color }));

    for (const t of turns) {
      const px = x(t.i), py = ya(shown[t.i]), up = t.kind === 'max';
      svg.append(s('circle', { class: 'dot', cx: px, cy: py, r: 5, fill: color }));
      svg.append(text(px < L + 130 ? Math.max(px - 6, L) : px > W - R - 130 ? px + 6 : px, up ? Math.max(py - 12, 14) : Math.min(py + 22, A.top + A.h - 4),
        `${up ? 'قمة' : 'قاع'}: ${timeOf(key, shown[t.i])} · ${dayName(days[t.i].m, days[t.i].d)}`, px < L + 130 ? 'left' : px > W - R - 130 ? 'right' : 'middle', 'strong'));
    }
    moveYear = dayMarker(svg, x, A.top, A.top + A.h, i => [[ya(shown[i]), 'var(--ink)']], 5.5);
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top: A.top, bottom: A.top + A.h }, j => [
      h('b', null, dayName(days[j].m, days[j].d)),
      tipRow(key, NAME[key], clock(shown[j], 1)),
      h('span', null, days[j].effects[key] ? `${change(days[j].effects[key].total)} عن اليوم السابق` : isFinite(shown[j]) ? 'لم تتحقق العلامة أمس' : 'لا تتحقق العلامة في هذا اليوم'),
    ], j => pickDay(days, j));

    const where = state.place, missing = shown.filter(v => !isFinite(v)).length;
    $('yearTitle').textContent = `${NAME[key]} في ${where} على مدار ${state.y}`;
    host.setAttribute('aria-label', `منحنى وقت ${NAME[key]} في ${where} لكل يوم من ${state.y}. الأرقام في الجدول أسفل الصفحة.`);
    $('turns').replaceChildren(...[...turns.map(t => h('li', null,
      `${t.kind === 'max' ? 'القمة' : 'القاع'} يوم ${dayName(days[t.i].m, days[t.i].d)} عند ${clock(shown[t.i], 1)}: يبقى الوقت في حدود دقيقة واحدة منها ${t.days} يومًا، من ${dayName(days[t.from].m, days[t.from].d)} إلى ${dayName(days[t.to].m, days[t.to].d)}.`)),
      missing ? h('li', null, `في ${missing} يومًا من السنة لا تبلغ الشمس الزاوية المطلوبة في هذا المكان، فينقطع الخط. التقاويم هناك تلجأ إلى قواعد تقديرية.`) : null].filter(Boolean));
  }

  function drawAll(dateOnly = false) {
    if (dateOnly) return moveAll(dayIndex());
    const host = $('allChart'), { days } = year(), n = days.length;
    const W = chartWidth(), L = 62, R = 76, top = 14, ph = 300, H = top + ph + 30;
    const x = i => L + i / (n - 1) * (W - L - R);
    const [lo, hi] = range(days.flatMap(d => PRAYERS.map(([k]) => d.t[k])), 1), y = v => top + ph - (v - lo) / (hi - lo) * ph;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [top + ph + 18], top, top + ph, W);
    for (const v of ticks(lo, hi, HOURS, 9)) svg.append(s('line', { class: 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), text(W - R + 8, y(v) + 4, clock(v, 60, true), 'left'));
    if (days.every(d => isFinite(d.t.sunrise) && isFinite(d.t.maghrib))) {
      const up = days.map((d, i) => `${x(i).toFixed(1)} ${y(d.t.maghrib).toFixed(1)}`), down = days.map((d, i) => `${x(i).toFixed(1)} ${y(d.t.sunrise).toFixed(1)}`).reverse();
      svg.append(s('path', { d: 'M' + up.concat(down).join('L') + 'Z', fill: 'var(--asr)', opacity: .1 }));
    }
    let lastLabel = Infinity;
    for (const [k, name] of PRAYERS) {
      const v = days.map(d => d.t[k]);
      svg.append(s('path', { class: 'ln', d: path(v, x, y, .4), stroke: `var(--${k})` }));
      const first = v.findIndex(isFinite);
      if (first < 0) continue;
      // الاسم عند بداية الخط. لو تزاحم اسمان تُرك الثاني للبطاقات والتلميح
      const ly = y(v[first]) + 4;
      if (first === 0 && lastLabel - ly >= 15) { svg.append(text(L - 8, ly, name, 'right', 'strong')); lastLabel = ly }
    }
    moveAll = dayMarker(svg, x, top, top + ph, i => PRAYERS.map(([k]) => [y(days[i].t[k]), `var(--${k})`]), 4.5);
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => [
      h('b', null, dayName(days[j].m, days[j].d)),
      ...PRAYERS.map(([k, name]) => tipRow(k, name, timeOf(k, days[j].t[k]))),
    ], j => pickDay(days, j));
    $('allTitle').textContent = `شكل اليوم في ${state.place} على مدار ${state.y}`;
    host.setAttribute('aria-label', `المواقيت الستة في ${state.place} لكل يوم من ${state.y}. الأرقام في الجدول أسفل الصفحة.`);
  }

  return { chartWidth, observeWidth, dayMarker, ticks, HOURS, SECONDS, range, path, area, text, months, hover, tipRow, pickDay, edgeChart, drawYear, drawAll };
})();
