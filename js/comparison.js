// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerComparison = (() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME, MONTHS, CITIES, METHODS, methodRule } = PrayerCatalog;
  const { $, h, s, ltr, seconds, dayName } = PrayerUI;
  const { state, useCity, placeChanged } = PrayerState;
  const { params, timeOf, minuteOf, year, seriesOf, methodTime, refCity, dayIndex, offsetOf } = PrayerCalculations;
  const { chartWidth, dayMarker, ticks, range, path, area, text, months, hover, tipRow, pickDay } = PrayerCharts;

  // ---------- المقارنة بالدقائق ----------
  const MINUTES = [.5, 1, 2, 5, 10, 15, 30, 60, 120, 240];
  const plus = v => !isFinite(v) ? '—' : v === 0 ? '0' : ltr((v > 0 ? '+' : '−') + Math.abs(v));
  const gapLabel = v => Number.isFinite(v) ? plus(Number(v.toFixed(1))) + ' د' : '—';
  let methodPrayer = state.prayer === 'isha' ? 'isha' : 'fajr', isolatedRule = '';

  function selectMethodPrayer(key) {
    if (methodPrayer === key) return;
    methodPrayer = key;
    isolatedRule = '';
    drawMethods();
  }

  let updateMethodDay;
  function drawMethods(dateOnly = false) {
    if (dateOnly) return updateMethodDay(dayIndex());
    const { days } = year(), i = dayIndex(), key = methodPrayer;
    const ids = Object.keys(METHODS);
    if (state.method === 'custom') ids.push('custom');
    const baseId = $('methodBase').value || state.method;
    const rows = ids.map(id => {
      const method = params(id);
      const time = k => id === state.method ? j => days[j].t[k] : methodTime(method, k);
      const times = { fajr: time('fajr'), isha: time('isha') };
      return { id, method, times, rule: methodRule(method, key) };
    });
    const base = rows.find(row => row.id === baseId);
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.rule)) {
        const gaps = days.map((_, j) => E.minuteGap(row.times[key](j), base.times[key](j)));
        groups.set(row.rule, { rule: row.rule, color: 'm' + groups.size, gaps, names: [] });
      }
      groups.get(row.rule).names.push(row.method.name);
    }
    if (!groups.has(isolatedRule)) isolatedRule = '';
    $('compareTitle').textContent = `مقارنة طرق حساب الصلاة في ${state.place}`;
    $('compareFajr').setAttribute('aria-pressed', key === 'fajr');
    $('compareIsha').setAttribute('aria-pressed', key === 'isha');
    $('methodChartTitle').textContent = `فرق ${NAME[key]} بالدقائق عن ${base.method.name} خلال ${state.y}`;
    const legend = $('methodKeys'), active = document.activeElement;
    const restore = legend.contains(active) ? active.value : null;
    const keys = [...groups.values()];
    legend.replaceChildren(...[{ rule: '' }, ...keys].map(({ rule, color, names }) => h('button', {
      type: 'button', value: rule, 'aria-pressed': String(isolatedRule === rule),
      title: names ? names.join('، ') : 'عرض جميع الخطوط',
      onclick: () => { isolatedRule = isolatedRule === rule ? '' : rule; drawMethods() },
    }, color ? h('i', { style: `--c:var(--${color})` }) : null, rule || 'الكل')));
    if (restore !== null) [...legend.children].find(b => b.value === restore)?.focus({ preventScroll: true });
    const visible = isolatedRule ? [groups.get(isolatedRule)] : keys;
    const move = drawMethodChart(days, visible);
    updateMethodDay = j => {
      move(j);
      drawMethodTable(days, rows, base, groups, j);
    };
    drawMethodTable(days, rows, base, groups, i);
  }

  function drawMethodTable(days, rows, base, groups, i) {
    const key = methodPrayer;
    $('methodDay').textContent = `مواقيت ${dayName(state.m, state.d)} ${state.y} · المرجع ${base.method.name}`;
    const note = ['الفروق بالدقائق قبل تقريب المواقيت. تعني الشرطة أن الموعد أو المقارنة غير متاح.'];
    if (!Number.isFinite(base.times[key](i))) note.push(`لا يتحقق وقت ${NAME[key]} للمرجع اليوم، فينقطع الرسم.`);
    if (isolatedRule) {
      const line = groups.get(isolatedRule), known = line.gaps.filter(Number.isFinite);
      note.push('الخط المختار يمثّل ' + line.names.join('، ') + '.');
      if (known.length) {
        const min = gapLabel(Math.min(...known)), max = gapLabel(Math.max(...known));
        note.push(min === max ? `الفرق ثابت عند ${min}.` : `يتراوح الفرق من ${min} إلى ${max}.`);
      }
      if (known.length < days.length) note.push(`تتعذّر المقارنة في ${days.length - known.length} يومًا.`);
    }
    if (!E.hasHijri) note.push('تعذّر تحديد ليالي رمضان، فاستُخدم فاصل 90 دقيقة لأم القرى.');
    $('methodNote').textContent = note.join(' ');
    const table = $('methods');
    table.tBodies[0].replaceChildren(...rows.map(({ id, method, times, rule }) => {
      const ref = id === base.id, color = groups.get(rule).color;
      const cell = k => {
        const value = times[k](i), diff = E.minuteGap(value, base.times[k](i));
        return h('td', null, h('strong', null, timeOf(k, value)), ref ? null : gapLabel(diff),
          h('small', null, k === key ? h('i', { style: `--c:var(--${color})` }) : null, methodRule(method, k)));
      };
      return h('tr', { class: [ref ? 'on' : '', isolatedRule === rule ? 'marked' : ''].join(' ').trim(), style: `--c:var(--${color})` },
        h('th', { scope: 'row' }, method.name, ref ? h('small', null, 'المرجع') : null), cell('fajr'), cell('isha'));
    }));
    const common = ['sunrise', 'dhuhr', 'asr', 'maghrib'].map(k => NAME[k] + ' ' + timeOf(k, days[i].t[k]));
    table.tFoot.replaceChildren(h('tr', null, h('td', { colSpan: 3 }, 'تتفق الطرق عند تثبيت مذهب العصر على هذه المواقيت. ' + common.join(' · '))));
  }

  function drawMethodChart(days, lines) {
    const host = $('methodChart'), n = days.length, W = chartWidth();
    const L = 12, R = 66, top = 12, ph = 230, H = top + ph + 30;
    const [lo, hi] = range([0, ...lines.flatMap(line => line.gaps)], 2);
    const x = j => L + j / (n - 1) * (W - L - R), y = v => top + (hi - v) / (hi - lo) * ph;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [top + ph + 18], top, top + ph, W);
    for (const v of ticks(lo, hi, MINUTES, 6)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(v), y2: y(v) }),
        text(W - R + 8, y(v) + 4, plus(v) + ' د', 'left'));
    }
    for (const { gaps, color } of lines) {
      svg.append(s('path', { class: 'ln', d: path(gaps, x, y, Infinity), stroke: `var(--${color})` }));
    }
    const move = dayMarker(svg, x, top, top + ph, i => lines.map(line => [y(line.gaps[i]), `var(--${line.color})`]), 4);
    host.replaceChildren(svg);
    host.setAttribute('aria-label', $('methodChartTitle').textContent + '. ' + lines.map(line => line.rule).join('، '));
    hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => [
      h('b', null, dayName(days[j].m, days[j].d)),
      ...lines.map(line => tipRow(line.color, line.rule, gapLabel(line.gaps[j]))),
    ], j => pickDay(days, j));
    return move;
  }

  // ---------- الفرق عن العاصمة ----------
  function drawRef(skipPoster = false) {
    const ref = refCity(), { days } = year(), n = days.length, i = dayIndex(), key = state.prayer;
    const same = Math.abs(ref.lat - state.lat) < .005 && Math.abs(ref.lng - state.lng) < .005;
    if (same && skipPoster) return;
    const month = days.map((d, j) => d.m === state.m ? j : -1).filter(j => j >= 0);
    const mine = days.map(d => d.t), base = ref.id === state.city ? mine : seriesOf(ref, same ? month : undefined);
    // الفرق بالدقائق لكل يوم: موجب يعني بعد مدينة المقارنة
    const gap = (series, k) => series.map((t, j) => (t[k] - base[j][k]) * 60);
    const whole = v => Math.round(v) || 0;
    const monthMean = (series, k) => {
      const a = month.map(j => E.minuteGap(series[j][k], base[j][k])).filter(Number.isFinite);
      return a.length ? whole(a.reduce((x, y) => x + y, 0) / a.length) : NaN;
    };
    const head = first => h('tr', null, h('th', null, first), ...PRAYERS.map(([k, name]) => h('th', null, h('i', { class: 'key', style: `--c:var(--${k})` }), name)));

    $('ref').value = state.ref;
    $('refTitle').textContent = `الفرق عن ${ref.name} بالدقائق`;
    $('refSub').textContent = same ? `${state.place} هي مدينة المقارنة نفسها. اختر مدينة من الجدول أسفله، أو ابحث عن أي مكان، لترى فرقه عنها.`
      : `كم دقيقة تُضاف إلى مواقيت ${ref.name} أو تُطرح منها للحصول على مواقيت ${state.place}. الموجب يعني بعد ${ref.name}، والسالب قبلها.`;
    $('gapBox').hidden = same;

    if (!same) {
      const all = Object.fromEntries(PRAYERS.map(([k]) => [k, gap(mine, k)]));
      const span = v => { const a = v.filter(isFinite); if (!a.length) return '—'; const lo = whole(Math.min(...a)), hi = whole(Math.max(...a)); return lo === hi ? plus(lo) : `${plus(lo)} إلى ${plus(hi)}` };
      $('diff').tHead.replaceChildren(head(''));
      $('diff').tBodies[0].replaceChildren(
        h('tr', { class: 'on' }, h('td', null, dayName(state.m, state.d)), ...PRAYERS.map(([k]) => h('td', null, plus(minuteOf(k, days[i].t[k]) - minuteOf(k, base[i][k]))))),
        h('tr', null, h('td', null, `متوسط ${MONTHS[state.m - 1]}`), ...PRAYERS.map(([k]) => h('td', null, plus(monthMean(mine, k))))),
        h('tr', null, h('td', null, `المدى في ${state.y}`), ...PRAYERS.map(([k]) => h('td', null, span(all[k])))));

      // منحنى الفرق للصلاة المختارة على مدار السنة
      const host = $('gapChart'), v = all[key], W = chartWidth(), L = 12, R = 76, top = 12, ph = 150, H = top + ph + 30;
      const x = j => L + j / (n - 1) * (W - L - R);
      let [lo, hi] = range(v, 2); lo = Math.min(lo, 0); hi = Math.max(hi, 0);
      const y = m => top + ph - (m - lo) / (hi - lo) * ph, color = `var(--${key})`;
      const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      months(svg, days, x, [top + ph + 18], top, top + ph, W);
      for (const m of ticks(lo, hi, MINUTES, 5)) svg.append(s('line', { class: m ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(m), y2: y(m) }), text(W - R + 8, y(m) + 4, m ? `${plus(m)} د` : '0', 'left'));
      svg.append(s('path', { d: area(v, x, y, y(0).toFixed(1)), fill: color, opacity: .1 }), s('path', { class: 'ln', d: path(v, x, y, 30), stroke: color }));
      svg.append(s('line', { class: 'ref', x1: x(i), x2: x(i), y1: top, y2: top + ph }));
      if (isFinite(v[i])) svg.append(s('circle', { class: 'dot', cx: x(i), cy: y(v[i]), r: 5, fill: 'var(--ink)' }));
      host.replaceChildren(svg);
      hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => [
        h('b', null, dayName(days[j].m, days[j].d)),
        tipRow(key, `${NAME[key]}: ${state.place} ${timeOf(key, mine[j][key])}، ${ref.name} ${timeOf(key, base[j][key])}`, isFinite(v[j]) ? (Math.abs(v[j]) < 1 / 120 ? 'لا فرق' : (v[j] > 0 ? 'بعدها بـ ' : 'قبلها بـ ') + seconds(v[j] * 60)) : '—'),
      ], j => pickDay(days, j));
      host.setAttribute('aria-label', `فرق وقت ${NAME[key]} بين ${state.place} و${ref.name} لكل يوم من ${state.y}.`);
      $('gapTitle').textContent = `فرق ${NAME[key]} على مدار ${state.y}`;
      const east = state.lng - ref.lng, sameClock = offsetOf(state.zone, state.y, state.m, state.d) === offsetOf(ref.zone, state.y, state.m, state.d);
      $('gapWhy').textContent = (sameClock && Math.abs(east) >= .01
        ? `فرق الظهر ثابت تقريبًا طوال السنة لأنه يأتي من خط الطول وحده، وكل درجة بأربع دقائق: ${state.place} ${east > 0 ? 'شرق' : 'غرب'} ${ref.name} بـ ${Math.abs(east).toFixed(2)}°، أي ${(Math.abs(east) * 4).toFixed(1)} دقيقة ${east > 0 ? 'قبلها' : 'بعدها'}. `
        : '') + 'بقية الأوقات يدخل فيها خط العرض، فيتغير فرقها مع الفصول. لذلك الرقم الواحد المكتوب في الجداول المعلّقة تقريب يصح لشهره، لا للسنة كلها.';
    }

    if (skipPoster) return;
    // جدول المدن كما في الجداول المعلّقة: متوسط الشهر لكل مدينة من البلد نفسه
    const extra = state.city === 'other' && state.cc && state.cc === ref.cc && !same ? [{ id: '', name: state.place, lat: state.lat, lng: state.lng, zone: state.zone }] : [];
    const rows = [...extra, ...CITIES.filter(c => c.cc === ref.cc && c.id !== ref.id)];
    $('posterBox').hidden = !rows.length;
    if (!rows.length) return;
    $('posterTitle').textContent = `مدن ${ref.country} بالنسبة إلى ${ref.name} في ${MONTHS[state.m - 1]} ${state.y}`;
    $('posterSub').textContent = `كما في الجداول المعلّقة: تؤخذ مواقيت ${ref.name} ويُضاف الرقم أو يُطرح. الرقم متوسط الشهر مقرّبًا لأقرب دقيقة، وقد يختلف دقيقة في بعض أيامه. اضغط أي مدينة لاختيارها.`;
    $('poster').tHead.replaceChildren(head('المدينة'));
    $('poster').tBodies[0].replaceChildren(...rows.map(c => {
      const chosen = !c.id || c.id === state.city, series = chosen ? mine : seriesOf(c, month);
      return h('tr', { class: chosen ? 'on' : '', onclick: () => { if (c.id) { useCity(c.id); placeChanged() } } },
        h('td', null, c.name), ...PRAYERS.map(([k]) => h('td', null, plus(monthMean(series, k)))));
    }));
  }

  return { drawMethods, selectMethodPrayer, drawRef };
})();
