// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerSolar = (() => {
  const E = PrayerEngine;
  const { PRAYERS, WINDS } = PrayerCatalog;
  const { $, h, s, ltr, clock, dayName, deg, hm } = PrayerUI;
  const { state } = PrayerState;
  const { params, offset, at, timeOf } = PrayerCalculations;
  const { chartWidth, ticks, text, path, hover } = PrayerCharts;

  // ---------- مسار الشمس ومحاكي الظل ----------
  // ساعة المحاكي تعود إلى وقت العصر كلما تغيّر المكان أو اليوم أو المذهب
  let sim = { key: '', time: NaN };
  function simDay() {
    const tz = offset(state.y, state.m, state.d), o = { y: state.y, m: state.m, d: state.d, lat: state.lat, lng: state.lng, tz };
    const t = at(state.y, state.m, state.d, tz), key = [state.lat, state.lng, state.y, state.m, state.d, tz, state.asr, state.elevation].join();
    if (sim.key !== key) sim = { key, time: t.asr.time };
    return { tz, o, t };
  }
  const toward = az => WINDS[Math.round(az / 45) % 8];
  const wait = hours => { const m = Math.round(Math.abs(hours) * 60); return m < 60 ? `${m} د` : hm(Math.abs(hours)) };
  // طول ظل شاخص طوله 1 حين تكون الشمس على ارتفاع alt
  const shadowOf = alt => alt > .2 ? 1 / Math.tan(alt * Math.PI / 180) : Infinity;
  let moveSunMarker;
  function moveSim(hours) {
    const { t } = simDay();
    sim.time = Math.max(t.sunrise.time, Math.min(t.maghrib.time, hours));
    moveSunMarker(sim.time);
    drawShadow();
  }

  function drawSun() {
    const { o, t } = simDay(), p = params();
    // يمتد المنحنى بعد منتصف الليل إذا تأخّر العشاء، حتى تظل العلامات بترتيبها الزمني.
    const times = PRAYERS.map(([k]) => t[k].time).filter(Number.isFinite);
    const start = Math.floor(Math.min(0, ...times)), end = Math.ceil(Math.max(24, ...times));
    const n = (end - start) * 12 + 1, hour = j => start + j / 12;
    const v = Array.from({ length: n }, (_, j) => E.sunAt(o, hour(j)).alt);
    const host = $('sunChart'), W = chartWidth(), L = 12, R = 56, top = 16, ph = 210, H = top + ph + 30;
    // عمق الليل لا حدث فيه، فيُقطع الرسم تحت أعمق زاوية شفق بقليل
    const deepest = Math.min(...v), floor = -(Math.max(p.fajr || 0, p.isha || 0, 18) + 6), lo = Math.max(deepest, floor) - 3, hi = Math.max(...v) + 6;
    const x = j => L + j / (n - 1) * (W - L - R), xt = hours => x((hours - start) * 12), y = a => top + ph - (a - lo) / (hi - lo) * ph;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const clip = s('clipPath', { id: 'sunClip' }); clip.append(s('rect', { x: L, y: top, width: W - L - R, height: ph })); svg.append(clip);
    if (lo < 0 && hi > 0) svg.append(s('rect', { x: L, y: y(0), width: W - L - R, height: top + ph - y(0), fill: 'var(--ink)', opacity: .06 }));
    const step = W < 620 ? 6 : 3;
    for (let hr = 0; hr <= 24; hr += step) {
      if (hr <= start || hr >= end) continue;
      svg.append(s('line', { class: 'grid', x1: xt(hr), x2: xt(hr), y1: top, y2: top + ph }), text(xt(hr), top + ph + 18, `${hr % 12 || 12} ${hr % 24 < 12 ? 'ص' : 'م'}`));
    }
    for (const a of ticks(lo, hi, [5, 10, 15, 30], 7)) {
      svg.append(s('line', { class: a ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(a), y2: y(a) }), text(W - R + 8, y(a) + 4, a ? ltr(deg(a, 0)) : 'الأفق', 'left'));
    }
    svg.append(s('path', { class: 'ln', d: path(v, x, y, Infinity), stroke: 'var(--bar)', 'clip-path': 'url(#sunClip)' }));
    const marker = s('line', { class: 'ref', y1: top, y2: top + ph });
    moveSunMarker = hours => {
      if (!Number.isFinite(hours)) return;
      marker.setAttribute('x1', xt(hours));
      marker.setAttribute('x2', xt(hours));
    };
    moveSunMarker(sim.time);
    if (isFinite(sim.time)) svg.append(marker);

    const marks = PRAYERS.map(([k, name]) => ({ k, name, time: t[k].time, alt: isFinite(t[k].time) ? E.sunAt(o, t[k].time).alt : NaN }));
    for (const { k, name, time, alt } of marks) {
      if (!isFinite(time)) continue;
      const px = xt(time), py = y(alt), lift = k === 'sunrise' || k === 'maghrib' ? 8 : 0;
      svg.append(s('circle', { class: 'dot', cx: px, cy: py, r: 5.5, fill: `var(--${k})` }));
      if (W < 620) continue;
      // الاسم في الجهة التي لا يمر بها الخط: يسار النقطة صباحًا، ويمينها مساءً
      svg.append(k === 'dhuhr' ? text(px, py - 12, name, 'middle', 'strong')
        : k === 'fajr' || k === 'sunrise' ? (px < L + 70 ? text(px, py + 20, name, 'middle', 'strong') : text(px - 9, py + 4 - lift, name, 'right', 'strong'))
        : px > W - R - 70 ? text(px, py + 20, name, 'middle', 'strong')
        : k === 'asr' ? text(px + 7, py - 9, name, 'left', 'strong') : text(px + 9, py + 4 - lift, name, 'left', 'strong'));
    }
    host.replaceChildren(svg);
    hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => {
      const a = E.sunAt(o, hour(j));
      return [
        h('b', null, clock(hour(j))),
        h('div', { style: '--c:var(--bar)' }, h('i'), h('strong', { class: 'num' }, ltr(deg(a.alt, 1))), h('span', null, a.alt > 0 ? 'ارتفاع الشمس عن الأفق' : 'الشمس تحت الأفق')),
        h('span', null, `جهة ${toward(a.az)}` + (a.alt > 1 ? ` · الظل ${shadowOf(a.alt).toFixed(2)} من طول الشاخص` : '')),
      ];
    }, j => moveSim(hour(j)));
    host.setAttribute('aria-label', `ارتفاع الشمس عن الأفق في ${state.place} لكل ساعة من يوم ${dayName(state.m, state.d)}، وعليه مواقيت الصلاة.`);

    $('sunTitle').textContent = `مسار الشمس يوم ${dayName(state.m, state.d)} في ${state.place}`;
    $('sunKeys').replaceChildren(...marks.map(({ k, name, time, alt }) => h('li', { style: `--c:var(--${k})` }, h('i'), h('b', null, name), ' ',
      h('span', { class: 'num' }, isFinite(time) ? `${timeOf(k, time)} · ${ltr(deg(alt, 1))}` : 'لا تتحقق العلامة'))));
    const noon = marks[2], isha = marks[5], up = t.maghrib.time - t.sunrise.time;
    $('sunFacts').replaceChildren(...[
      h('li', null, `أعلى ارتفاع للشمس ${ltr(deg(noon.alt, 1))} وقت الظهر، وهي حينها جهة ${toward(E.sunAt(o, noon.time).az)}:`,
        h('code', { class: 'formula' }, `90° − |φ − δ| = 90° − |${deg(state.lat)} − ${t.dhuhr.decl < 0 ? '(' + deg(t.dhuhr.decl) + ')' : deg(t.dhuhr.decl)}| = ${deg(noon.alt)}`)),
      isFinite(up) ? h('li', null, `الشمس فوق الأفق ${hm(up)}، من الشروق إلى المغرب.`) : null,
      h('li', null, `الفجر حين تكون الشمس تحت الأفق بـ ${ltr(p.fajr + '°')}: ضوؤها يبلغ الأفق قبل أن تطلع. ` + (t.isha.fixed
        ? `والعشاء في هذه الطريقة بعد المغرب بـ ${t.isha.fixed} دقيقة${isFinite(isha.alt) ? `، والشمس حينها تحت الأفق بـ ${ltr(Math.abs(isha.alt).toFixed(1) + '°')}` : ''}.`
        : `والعشاء حين تنزل تحته بـ ${ltr(p.isha + '°')}: يغيب آخر ضوئها.`)),
      deepest < lo ? h('li', null, `الخط يخرج من أسفل الرسم في عمق الليل، وأدنى ما تنزل إليه الشمس ${ltr(Math.abs(deepest).toFixed(0) + '°')} تحت الأفق.`) : null,
    ].filter(Boolean));
  }

  function drawShadow() {
    const { o, t } = simDay(), rise = t.sunrise.time, set = t.maghrib.time, ok = isFinite(rise) && isFinite(set) && isFinite(t.asr.time) && isFinite(sim.time);
    $('shadowTitle').textContent = `محاكي الظل: متى يدخل العصر في ${state.place}؟`;
    $('shadowBox').hidden = !ok;
    if (!ok) { $('shadowSub').textContent = 'لا يتحقق وقت العصر أو الشروق أو الغروب هنا في هذا اليوم، فلا يُرسم الظل.'; return }
    const factor = state.asr, rad = Math.PI / 180, s0 = Math.tan(Math.abs(state.lat - t.asr.decl) * rad);
    const other = E.compute({ ...o, asr: 3 - factor, ...params() }).asr.time, asrAt = { [factor]: t.asr.time, [3 - factor]: other };
    const now = E.sunAt(o, sim.time), len = shadowOf(now.alt), extra = Math.max(0, len - s0);
    $('shadowSub').textContent = `شاخص قائم طوله 1. وقت العصر حين يزيد ظله على ظل الزوال بمقدار ${factor === 2 ? 'مثلَي طوله (المذهب الحنفي)' : 'طوله (الجمهور)'}. حرّك الساعة وراقب الظل.`;

    const slider = $('simTime');
    slider.min = Math.ceil(rise * 60); slider.max = Math.floor(set * 60); slider.value = Math.round(sim.time * 60);
    $('simClock').textContent = clock(sim.time);
    slider.setAttribute('aria-valuetext', clock(sim.time));
    $('simNoon').onclick = () => moveSim(t.dhuhr.time);
    for (const f of [1, 2]) {
      $('simAsr' + f).onclick = () => moveSim(asrAt[f]);
      $('simAsr' + f).hidden = !isFinite(asrAt[f]);
    }

    // من الجانب: الشاخص يمينًا والشمس فوقه، والظل يمتد يسارًا على الأرض
    const host = $('shadowScene'), W = host.clientWidth || 640, far = s0 + 2.6, u = Math.max(24, Math.min(110, (W - 48) / (far + .9))), D = .9 * u + 24;
    const x0 = W - Math.max(0, (W - (u * far + D + 40)) / 2) - D - 16, gy = 24 + u + D * Math.sin(E.sunAt(o, t.dhuhr.time).alt * rad), H = gy + 50, edge = 8, svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const tip = x0 - len * u, slope = Math.tan(now.alt * rad), sx = x0 + D * Math.cos(now.alt * rad), sy = gy - u - D * Math.sin(now.alt * rad);
    svg.append(s('line', { class: 'axis', x1: edge, x2: W - edge, y1: gy, y2: gy }));
    for (const [at, word, row] of [[s0, 'الزوال', 0], [s0 + 1, 'المثل', u < 70 ? 1 : 0], [s0 + 2, 'المثلان', 0]]) {
      const px = x0 - at * u, on = at === s0 + factor;
      svg.append(s('line', { x1: px, x2: px, y1: gy, y2: gy + 9, stroke: on ? 'var(--asr)' : 'var(--axis)', 'stroke-width': on ? 3 : 1.5 }), text(px, gy + 26 + row * 16, word, 'middle', on ? 'strong' : ''));
    }
    svg.append(s('line', { x1: x0, x2: Math.max(x0 - Math.min(len, s0) * u, edge), y1: gy, y2: gy, stroke: 'var(--muted)', 'stroke-width': 7 }));
    if (len > s0) svg.append(s('line', { x1: x0 - s0 * u, x2: Math.max(tip, edge), y1: gy, y2: gy, stroke: 'var(--asr)', 'stroke-width': 7 }));
    svg.append(s('line', { x1: sx, y1: sy, x2: Math.max(tip, edge), y2: tip >= edge ? gy : gy - u + (x0 - edge) * slope, stroke: 'var(--gold)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
    svg.append(s('line', { x1: x0, x2: x0, y1: gy, y2: gy - u, stroke: 'var(--ink)', 'stroke-width': 5, 'stroke-linecap': 'round' }), text(x0 + 10, gy - u / 2 + 4, 'الشاخص', 'left'));
    svg.append(s('circle', { cx: sx, cy: sy, r: 10, fill: 'var(--gold)', stroke: 'var(--surface)', 'stroke-width': 2 }));
    host.replaceChildren(svg);
    host.setAttribute('aria-label', `شاخص قائم والشمس على ارتفاع ${now.alt.toFixed(1)} درجة، وظله ${isFinite(len) ? len.toFixed(2) : 'ممتد بلا حد'} من طوله.`);

    // من أعلى: الشمال إلى الأعلى، والظل في عكس جهة الشمس
    const c = 120, r = 92, k = r / (s0 + 2.5), plan = s('svg', { viewBox: '0 0 240 240', 'aria-hidden': 'true' });
    const tipAt = hours => { const a = E.sunAt(o, hours), l = Math.min(shadowOf(a.alt), 40) * k; return [c - l * Math.sin(a.az * rad), c + l * Math.cos(a.az * rad)] };
    const round = s('clipPath', { id: 'planClip' }); round.append(s('circle', { cx: c, cy: c, r })); plan.append(round, s('circle', { class: 'ring', cx: c, cy: c, r }));
    for (const [word, px, py] of [['شمال', c, 18], ['جنوب', c, 234], ['شرق', 224, c + 5], ['غرب', 16, c + 5]]) plan.append(s('text', { x: px, y: py, 'text-anchor': 'middle' }, word));
    for (const f of [3 - factor, factor]) {
      plan.append(s('circle', { cx: c, cy: c, r: (s0 + f) * k, fill: 'none', ...(f === factor ? { stroke: 'var(--asr)', 'stroke-width': 2 } : { stroke: 'var(--axis)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }) }));
    }
    let d = '';
    for (let m = Math.ceil(rise * 60) + 2; m <= set * 60 - 2; m += 2) d += (d ? 'L' : 'M') + tipAt(m / 60).map(q => q.toFixed(1)).join(' ');
    const [tx, ty] = tipAt(sim.time), [ax, ay] = tipAt(t.asr.time);
    plan.append(s('path', { d, fill: 'none', stroke: 'var(--bar)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'clip-path': 'url(#planClip)' }));
    plan.append(s('line', { x1: c, y1: c, x2: tx, y2: ty, stroke: 'var(--ink)', 'stroke-width': 4, 'stroke-linecap': 'round', 'clip-path': 'url(#planClip)' }));
    plan.append(s('circle', { cx: ax, cy: ay, r: 5, fill: 'var(--asr)', stroke: 'var(--surface)', 'stroke-width': 2 }), s('circle', { cx: c, cy: c, r: 4.5, fill: 'var(--ink)' }));
    $('shadowPlan').replaceChildren(plan);
    $('shadowPlan').setAttribute('aria-label', `منظر من أعلى: الظل يتجه نحو ${toward(now.az + 180)}، ودائرة حد العصر نصف قطرها ${(s0 + factor).toFixed(2)} من طول الشاخص.`);

    const gap = t.asr.time - sim.time, school = factor === 2 ? 'بالمثلين' : 'بالمثل';
    $('shadowRead').replaceChildren(
      h('li', null, `الساعة ${clock(sim.time)}: الشمس على ارتفاع ${ltr(deg(now.alt, 1))} جهة ${toward(now.az)}، ` + (isFinite(len)
        ? `وطول الظل ${len.toFixed(2)} من طول الشاخص، ويتجه نحو ${toward(now.az + 180)}.` : 'وهي عند الأفق، فالظل ممتد بلا حد تقريبًا.')),
      h('li', null, `ظل الزوال اليوم ${s0.toFixed(2)} من طول الشاخص` + (isFinite(len) ? `، والزيادة عليه الآن ${extra.toFixed(2)}.` : '.'),
        h('code', { class: 'formula' }, `tan|φ − δ| = tan ${Math.abs(state.lat - t.asr.decl).toFixed(2)}° = ${s0.toFixed(2)}`)),
      h('li', null, `حد العصر ${school}: حين يبلغ الظل ${(s0 + factor).toFixed(2)} من طول الشاخص.`,
        h('code', { class: 'formula' }, `${s0.toFixed(2)} + ${factor} = ${(s0 + factor).toFixed(2)}`)));
    $('shadowResult').textContent = Math.abs(gap) * 60 < .5 ? `هذه لحظة دخول العصر ${school}: ${timeOf('asr', t.asr.time)}. بلغت الزيادة على ظل الزوال ${factor === 2 ? 'مثلَي طول الشاخص' : 'طول الشاخص'}.`
      : gap > 0 ? `لم يدخل العصر ${school} بعد: يدخل الساعة ${timeOf('asr', t.asr.time)}، بعد ${wait(gap)}.`
      : `دخل العصر ${school} الساعة ${timeOf('asr', t.asr.time)}، منذ ${wait(gap)}.`;
  }

  return { drawSun, drawShadow, moveSim };
})();
