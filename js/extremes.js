// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerExtremes = (() => {
  const E = PrayerEngine;
  const { MONTHS } = PrayerCatalog;
  const { $, h, s, dayName, ltr, deg, hm } = PrayerUI;
  const { state } = PrayerState;
  const { year, dayIndex, timeOf } = PrayerCalculations;
  const { chartWidth, ticks, range, path, text, hover, tipRow, pickDay } = PrayerCharts;
  const { labels } = PrayerYearPreview;

  // ---------- أبكر شروق وآخر غروب ----------
  // شرح فلكي: تُعرض المواقيت بلا دقائق الاحتياط. الغروب هو موعد المغرب في الصفحة.
  const EDGES = [['earlyRise', 'sunrise', 'أبكر شروق'], ['lateRise', 'sunrise', 'آخر شروق'],
    ['earlySet', 'maghrib', 'أبكر غروب'], ['lateSet', 'maghrib', 'آخر غروب']];
  const SPANS = [['longest', 'أطول نهار'], ['shortest', 'أقصر نهار']];
  const LINES = [['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['maghrib', 'الغروب']];
  const NOUN = { sunrise: 'الشروق', maghrib: 'الغروب' };
  const REFERENCE = [10, 20, 30, 40, 50, 60];
  const solstice = kind => labels[kind ? 3 : 1];
  let days, std, flat, length, at, found, entries, rows, runs, kind = null, move = () => {};

  const date = i => dayName(days[i].m, days[i].d);
  const dayCount = n => n === 1 ? 'يومًا واحدًا' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يومًا`;
  const byDays = n => n === 1 ? 'بيوم واحد' : n === 2 ? 'بيومين' : 'بـ ' + dayCount(n);
  const relation = (gap, long) => !gap ? 'يوم الانقلاب' : `${gap < 0 ? 'قبل' : 'بعد'}${long ? ' الانقلاب' : 'ه'} ${byDays(Math.abs(gap))}`;
  const seconds = value => `${Math.abs(value).toFixed(1)} ثانية`;
  function minutes(value) {
    const n = Math.round(value);
    return n <= 1 ? 'نحو دقيقة' : n === 2 ? 'نحو دقيقتين' : n <= 10 ? `نحو ${n} دقائق` : `نحو ${n} دقيقة`;
  }
  const signed = (value, digits = 0) => {
    const size = Math.abs(value).toFixed(digits);
    return ltr((+size ? value < 0 ? '−' : '+' : '') + size);
  };
  // السنة حلقة: بُعد اليوم j عن اليوم center بأقصر الطريقين.
  function around(j, center) {
    const n = days.length, k = ((j - center) % n + n) % n;
    return k > n / 2 ? k - n : k;
  }

  // أطراف خط عرض آخر على خط الطول والمنطقة الزمنية نفسيهما، ومن الارتفاع نفسه.
  function latitude(lat, solstices) {
    const rise = [], set = [];
    for (const { m, d, tz } of days) {
      const { sunrise, maghrib } = E.elevationEdges({ y: state.y, m, d, tz, lat, lng: state.lng }, state.elevation);
      rise.push(sunrise.time - (tz - std));
      set.push(maghrib.time - (tz - std));
    }
    return E.edgeExtremes(rise, set, solstices);
  }

  function analyse(data) {
    ({ days, std } = data);
    // نقارن الأيام بتوقيت ثابت، وإلا وقع الطرف يوم تغيّر الساعة.
    const series = key => days.map(day => day.t[key] - (day.tz - std));
    flat = { sunrise: series('sunrise'), dhuhr: series('dhuhr'), maghrib: series('maghrib') };
    length = days.map(day => day.t.maghrib - day.t.sunrise);
    const solstices = E.solsticeDays(state.y, state.zone), n = days.length, north = state.lat >= 0;
    at = [solstices[1].index, solstices[2].index];
    found = E.edgeExtremes(flat.sunrise, flat.maghrib, solstices);
    entries = [...EDGES.map(([name, key, title]) => ({ name, key, title })), ...SPANS.map(([name, title]) => ({ name, title }))]
      .filter(entry => found[entry.name]).map(entry => ({ ...entry, ...found[entry.name] }));

    // فترات يغيب فيها الشروق أو الغروب، وقد تعبر آخر السنة إلى أولها.
    runs = [];
    for (let from = 0; from < n; from++) {
      if (Number.isFinite(length[from]) || !Number.isFinite(length[(from + n - 1) % n])) continue;
      let to = from, count = 1;
      while (count < n && !Number.isFinite(length[(to + 1) % n])) { to = (to + 1) % n; count++ }
      const middle = days[(from + (count >> 1)) % n];
      const { alt } = E.sunAt({ y: state.y, m: middle.m, d: middle.d, tz: middle.tz, lat: state.lat, lng: state.lng }, middle.t.dhuhr);
      runs.push({ from, to, count, up: alt > 0, kind: Math.abs(around(from, at[0])) <= Math.abs(around(from, at[1])) ? 0 : 1 });
    }

    rows = REFERENCE.filter(lat => Math.abs(lat - Math.abs(state.lat)) >= 2)
      .map(lat => ({ lat, found: latitude(north ? lat : -lat, solstices) }));
    rows.push({ lat: Math.abs(state.lat), found, own: true });
    rows.sort((a, b) => a.lat - b.lat);
  }

  function gapNote() {
    const lost = [...EDGES.map(([name, , title]) => [name, title]), ...SPANS].filter(([name]) => !found[name]).map(([, title]) => title);
    return runs.map(run => `حول ${solstice(run.kind)} تبقى الشمس ${run.up ? 'فوق' : 'تحت'} الأفق، فيغيب الشروق أو الغروب ${dayCount(run.count)}`
      + (run.count > 1 ? `، من ${date(run.from)} إلى ${date(run.to)}.` : ` (${date(run.from)}).`)).join(' ')
      + (lost.length ? ` لذلك لا يتحقق في هذا المكان ${lost.join(' ولا ')}.` : '');
  }

  function list() {
    const today = dayIndex();
    [$('edgeJuneRows'), $('edgeDecemberRows')].forEach((body, k) => {
      const near = entries.filter(entry => entry.kind === k).sort((a, b) => a.gap - b.gap);
      body.replaceChildren(h('tr', null, h('th', { scope: 'rowgroup', colSpan: 4 }, `${solstice(k)} · ${date(at[k])}`)),
        ...near.map(entry => h('tr', {
          'data-day': entry.i, class: entry.i === today ? 'on' : '',
          onclick: () => { kind = k; show(); pickDay(days, entry.i) },
        }, h('th', { scope: 'row' }, entry.title), h('td', null, date(entry.i)),
          h('td', null, entry.key ? timeOf(entry.key, days[entry.i].t[entry.key]) : hm(length[entry.i])),
          h('td', null, relation(entry.gap)))),
        ...(near.length ? [] : [h('tr', null, h('td', { colSpan: 4 }, 'لا يتحقق طرف حول هذا الانقلاب، والسبب تحت الجدول.'))]));
    });
    $('edgeTitle').textContent = `أبكر شروق وآخر غروب في ${state.place} خلال ${state.y}`;
    $('edgeNote').textContent = [runs.length ? gapNote() : '',
      year().changes ? 'قورنت الأيام بعد استبعاد تغيّر الساعة، والوقت المعروض هو ساعة ذلك اليوم.' : ''].filter(Boolean).join(' ');
    $('edgeNote').hidden = !$('edgeNote').textContent;
    // الجدولان يخصّان السنة كلها، فيُعنون ملفاهما بها بدل يوم الصفحة.
    for (const id of ['edgeTable', 'edgeLatTable']) Object.assign($(id).dataset, { period: state.y, file: state.y });
  }

  function latitudes() {
    const north = state.lat >= 0, table = $('edgeLatTable');
    // في العروض المتوسطة يقترن أبكر شروق وآخر غروب بانقلاب الصيف، وأبكر غروب وآخر شروق بانقلاب الشتاء.
    const columns = (north ? [0, 3, 2, 1] : [2, 1, 0, 3]).map(j => EDGES[j]);
    let other = false, dash = false;
    table.tHead.replaceChildren(
      h('tr', null, h('th', { scope: 'col', rowSpan: 2 }, 'خط العرض'),
        ...[0, 1].map(k => h('th', { scope: 'colgroup', colSpan: 2 }, 'حول ' + solstice(k)))),
      h('tr', null, ...columns.map(([, , title]) => h('th', { scope: 'col' }, title))));
    table.tBodies[0].replaceChildren(...rows.map(row => h('tr', { class: row.own ? 'on' : '' },
      h('th', { scope: 'row' }, row.own ? state.place : `${ltr(row.lat + '°')} ${north ? 'شمالًا' : 'جنوبًا'}`,
        row.own ? h('small', { 'data-coords': '' }, `${ltr(deg(Math.abs(state.lat)))} ${north ? 'شمالًا' : 'جنوبًا'}`) : null),
      ...columns.map(([name], c) => {
        const edge = row.found[name];
        if (!edge) { dash = true; return h('td', null, '—') }
        const usual = edge.kind === (c < 2 ? 0 : 1);
        if (!usual) other = true;
        return h('td', null, signed(edge.gap) + (usual ? '' : ' ' + MONTHS[edge.kind ? 11 : 5]));
      }))));
    $('edgeLatGuide').textContent = 'عدد الأيام بين كل طرف وأقرب انقلاب إليه عند خطوط عرض أخرى، على خط الطول والمنطقة الزمنية نفسيهما. السالب قبل الانقلاب والموجب بعده.'
      + (other ? ' اسم الشهر بجوار الرقم يعني أن الطرف أقرب إلى الانقلاب الآخر.' : '')
      + (dash ? ' الشرطة تعني أن الطرف لا يتحقق لغياب الشروق أو الغروب.' : '');
  }

  function story() {
    const i = at[kind], name = solstice(kind), { sunrise, maghrib, dhuhr } = days[i].effects, noon = dhuhr.eqt;
    const near = entries.filter(entry => entry.key && entry.kind === kind).sort((a, b) => a.gap - b.gap), parts = [];
    const known = length.filter(Number.isFinite), swing = Math.max(...known) - Math.min(...known);
    const noonSwing = Math.max(...flat.dhuhr) - Math.min(...flat.dhuhr);
    // قرب خط الاستواء يتغيّر نصف طول النهار في السنة أقل مما تحرّك معادلة الزمن الظهر، فتغلب المعادلة.
    const tropical = !found.missing && swing / 2 < noonSwing;
    if (sunrise && maghrib) {
      const change = maghrib.solar - sunrise.solar;
      parts.push(`يوم ${name} (${date(i)}) ` + (Math.abs(change) < .05 ? 'لا يتغيّر طول النهار عن اليوم السابق.'
        : `${change > 0 ? 'يطول' : 'يقصر'} النهار ${seconds(change)}${Math.abs(change) < Math.abs(noon) / 2 ? ' فقط' : ''} عن اليوم السابق.`));
    }
    const drift = `${noon > 0 ? 'تؤخر' : 'تقدّم'} الظهر ${seconds(noon)} في اليوم، ف${noon > 0 ? 'يتأخر' : 'يتقدّم'} بها الشروق والغروب معًا.`;
    parts.push(parts.length ? `أما معادلة الزمن ف${drift}` : `يوم ${name} (${date(i)}) معادلة الزمن ${drift}`);
    if (tropical) parts.push(`طول النهار هنا لا يتغيّر في السنة كلها إلا ${minutes(swing * 60)}، بينما تحرّك معادلة الزمن الظهر ${minutes(noonSwing * 60)}، فأثرها هو الغالب وتبتعد الأطراف عن الانقلابين.`);
    const lost = runs.some(run => run.kind === kind);
    if (lost) parts.push(gapNote());
    if (near.length) parts.push(`${tropical ? 'يقع' : 'لذلك يقع'} ${near.map(entry => `${entry.title} يوم ${date(entry.i)} (${relation(entry.gap, true)})`).join('، و')}.`);
    else if (!lost) parts.push(`أطراف الشروق والغروب في هذا المكان أقرب إلى ${solstice(1 - kind)}، فلا يقع منها شيء هنا.`);
    const first = near[0], effect = first && days[first.i].effects[first.key];
    if (effect && effect.decl * effect.eqt < 0 && Math.abs(effect.solar) < Math.abs(effect.eqt) / 4) {
      parts.push(`في يوم ${first.title} يتعادل الأثران تقريبًا: ميل الشمس ${effect.decl < 0 ? 'يقدّم' : 'يؤخر'} ${NOUN[first.key]} ${seconds(effect.decl)}، ومعادلة الزمن ${effect.eqt < 0 ? 'تقدّمه' : 'تؤخره'} ${seconds(effect.eqt)}.`);
    }
    $('edgeStory').textContent = parts.join(' ');
  }

  function show() {
    const i = at[kind], name = solstice(kind), n = days.length, host = $('edgeChart');
    $('edgeJune').setAttribute('aria-pressed', kind === 0);
    $('edgeDecember').setAttribute('aria-pressed', kind === 1);
    $('edgeChartTitle').textContent = `الشروق والظهر والغروب حول ${name}`;
    const near = entries.filter(entry => entry.key && entry.kind === kind);
    // تتسع النافذة حتى تضم الأطراف المقترنة بهذا الانقلاب، ولا تتجاوز ربع سنة قبله وبعده.
    const half = near.length ? Math.min(91, Math.max(21, Math.max(...near.map(entry => Math.abs(entry.gap))) * 2 + 10)) : 45;
    const index = Array.from({ length: 2 * half + 1 }, (_, p) => ((i + p - half) % n + n) % n);
    $('edgeBase').hidden = Number.isFinite(length[i]);
    const lines = LINES.map(([key, label]) => {
      // إن غاب الموعد يوم الانقلاب قيس الخط من أقرب يوم يتحقق فيه.
      let base = NaN;
      for (let k = 0; k <= half && !Number.isFinite(base); k++) {
        base = [flat[key][index[half + k]], flat[key][index[half - k]]].find(Number.isFinite) ?? NaN;
      }
      return { key, label, values: index.map(j => (flat[key][j] - base) * 60) };
    });

    const W = chartWidth(), L = 12, R = 62, top = 34, bottom = top + 210, H = bottom + 30;
    const x = p => L + p / (2 * half) * (W - L - R);
    const [lo, hi] = range([0, ...lines.flatMap(line => line.values)], 4), y = v => top + (hi - v) / (hi - lo) * (bottom - top);
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const starts = index.map((j, p) => p && days[j].d === 1 ? p : 0).filter(Boolean);
    [0, ...starts].forEach((from, k, all) => {
      const to = all[k + 1] ?? index.length - 1;
      if (k) svg.append(s('line', { class: 'grid', x1: x(from), x2: x(from), y1: top, y2: bottom }));
      if (x(to) - x(from) >= 54) svg.append(text((x(from) + x(to)) / 2, bottom + 18, MONTHS[days[index[from]].m - 1]));
    });
    for (const v of ticks(lo, hi, [1, 2, 5, 10, 20, 30, 60, 120, 240, 480], 6)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(v), y2: y(v) }),
        text(W - R + 8, y(v) + 4, signed(v) + ' د', 'left'));
    }
    svg.append(s('line', { class: 'axis', x1: x(half), x2: x(half), y1: top - 6, y2: bottom }),
      text(x(half), top - 14, `${name} · ${date(i)}`, 'middle', 'strong'));
    for (const { key, values } of lines) {
      svg.append(s('path', { class: 'ln', d: path(values, x, y, Infinity), stroke: `var(--${key})`,
        'stroke-dasharray': key === 'dhuhr' ? '6 5' : 'none' }));
    }

    // مؤشر يوم الصفحة يظهر ما دام اليوم داخل النافذة.
    const marker = s('g');
    svg.append(marker);
    move = j => {
      const p = around(j, i) + half;
      marker.replaceChildren();
      if (p < 0 || p > 2 * half) return;
      marker.append(s('line', { class: 'ref', x1: x(p), x2: x(p), y1: top, y2: bottom }));
      for (const { key, values } of lines) {
        if (Number.isFinite(values[p])) marker.append(s('circle', { class: 'dot', cx: x(p), cy: y(values[p]), r: 4.5, fill: `var(--${key})` }));
      }
    };
    move(dayIndex());

    const placed = [];
    for (const entry of near) {
      const p = around(entry.i, i) + half, value = lines.find(line => line.key === entry.key).values[p];
      if (p < 0 || p > 2 * half || !Number.isFinite(value)) continue;
      // التاريخ في الجهة الخالية: فوق الخط الأعلى وتحت الأدنى، والظهر بينهما.
      const px = x(p), py = y(value), up = value >= lines[1].values[p];
      const side = px < L + 46 ? 'left' : px > W - R - 46 ? 'right' : 'middle';
      let ty = Math.max(top + 12, Math.min(bottom - 4, up ? py - 11 : py + 21));
      // طرفان متقاربان: نُبعد تاريخ الثاني حتى لا يتراكبا.
      while (ty > top + 28 && ty < bottom - 20 && placed.some(([a, b]) => Math.abs(a - px) < 84 && Math.abs(b - ty) < 15)) ty += up ? -16 : 16;
      placed.push([px, ty]);
      svg.append(s('circle', { class: 'dot', cx: px, cy: py, r: 5.5, fill: `var(--${entry.key})` }),
        text(side === 'left' ? Math.max(px - 6, L) : side === 'right' ? px + 6 : px, ty, date(entry.i), side, 'strong'));
    }
    host.replaceChildren(svg);
    host.setAttribute('aria-label', `فرق الشروق والظهر والغروب بالدقائق عن يوم ${name} في ${state.place}، من ${date(index[0])} إلى ${date(index.at(-1))}. الأيام والمواقيت في الجدول أعلى الرسم.`);
    hover(host, svg, { n: index.length, L, R, W, x, top, bottom }, p => {
      const j = index[p];
      return [h('b', null, date(j)),
        ...lines.map(({ key, label, values }) => tipRow(key, label + (Number.isFinite(values[p]) ? ` ${signed(values[p], 1)} د` : ''), timeOf(key, days[j].t[key]))),
        h('span', null, Number.isFinite(length[j]) ? `طول النهار ${hm(length[j])}` : 'يغيب الشروق أو الغروب')];
    }, p => pickDay(days, index[p]));
    story();
  }

  function draw(dateOnly = false) {
    const data = year(), fresh = data.days !== days, today = dayIndex();
    if (fresh) analyse(data);
    // يبدأ الرسم بالانقلاب الأقرب إلى يوم الصفحة، ثم يتبع اختيار المستخدم.
    if (kind === null) kind = Math.abs(around(today, at[0])) <= Math.abs(around(today, at[1])) ? 0 : 1;
    if (dateOnly && !fresh) {
      move(today);
      for (const row of $('edgeTable').querySelectorAll('tr[data-day]')) row.classList.toggle('on', +row.dataset.day === today);
      return;
    }
    list(); latitudes(); show();
  }

  $('edgeJune').textContent = solstice(0);
  $('edgeDecember').textContent = solstice(1);
  $('edgeJune').onclick = () => { kind = 0; show() };
  $('edgeDecember').onclick = () => { kind = 1; show() };
  return { draw, redraw() { if (days) show() } };
})();
