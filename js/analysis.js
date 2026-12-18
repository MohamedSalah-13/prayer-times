// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerAnalysis = (() => {
  const { NAME } = PrayerCatalog;
  const { $, h, s, dayName, ltr } = PrayerUI;
  const { state } = PrayerState;
  const { year, dayIndex, params } = PrayerCalculations;
  const { ticks, SECONDS, range, path, text, months, hover, tipRow, pickDay } = PrayerCharts;

  // ---------- أسباب تغيّر الموعد عن أمس ----------
  const factors = [['decl', 'ميل الشمس'], ['eqt', 'معادلة الزمن'], ['solar', 'المحصّلة الفلكية']];
  const effectSeconds = value => {
    if (!Number.isFinite(value)) return '—';
    const sign = Math.abs(value) < .05 ? '' : value < 0 ? '−' : '+';
    return ltr(sign + Math.abs(value).toFixed(1)) + ' ث';
  };
  function explainChange(day, key) {
    const effect = day.effects[key];
    if (!effect) return isFinite(day.t[key])
      ? 'لم تتحقق العلامة أمس، فلا يمكن حساب الفرق.'
      : 'لا تتحقق العلامة في هذا اليوم. ينقطع الرسم حيث لا تتوفر قيمتان متتاليتان.';

    const { decl, eqt, solar, interval, total } = effect;
    const direction = solar < 0 ? 'تقدّم' : 'تأخّر';
    const result = Math.abs(solar) < .05 ? 'بقي الموعد ثابتًا تقريبًا' : `${direction} ${NAME[key]} فلكيًا بمقدار ${Math.abs(solar).toFixed(1)} ثانية`;
    let why;
    if (key === 'dhuhr') why = 'الظهر عند الزوال، لذلك يتطابق خط معادلة الزمن مع المحصّلة ولا يؤثر الميل في موعده.';
    else if (Math.abs(decl) < .05) why = 'أثر الميل أقل من عُشر ثانية.';
    else if (Math.abs(eqt) < .05) why = 'أثر معادلة الزمن أقل من عُشر ثانية.';
    else if (decl * eqt > 0) why = 'اجتمع التأثيران في الاتجاه نفسه.';
    else if (Math.abs(solar) < .5) why = 'عادل أثرُ ميل الشمس أثرَ معادلة الزمن تقريبًا.';
    else why = Math.abs(decl) > Math.abs(eqt) ? 'خفّفت معادلة الزمن أثر ميل الشمس.' : 'خفّف ميل الشمس أثر معادلة الزمن.';
    const notes = [why, result + '.'];
    if (key === 'isha' && params().ishaMin) notes.push('يتبع التغيّر الفلكي للعشاء تغيّر المغرب.');
    if (interval) notes.push(`تغيّر فاصل العشاء بمقدار ${effectSeconds(interval)}، فأصبح الفرق في بطاقة العشاء ${effectSeconds(total)}.`);
    if (day.clockShift) notes.push(`تغيّرت الساعة بمقدار ${effectSeconds(day.clockShift)}، فأصبح الفرق على الساعة ${effectSeconds(total + day.clockShift)}.`);
    return notes.join(' ');
  }

  function drawEffects() {
    const { days } = year(), key = state.prayer, n = days.length, i = dayIndex();
    const host = $('effectChart'), selected = days[i].effects[key];
    $('effectTitle').textContent = `لماذا يتغيّر وقت ${NAME[key]} في ${state.place}؟`;
    $('effectDate').textContent = `أثر كل عامل في ${dayName(state.m, state.d)} ${state.y} مقارنة بأمس. الموجب تأخير والسالب تقديم.`;
    $('effectSummary').textContent = explainChange(days[i], key);
    for (const [id] of factors) $(id + 'Value').textContent = effectSeconds(selected?.[id]);

    const visible = factors.filter(([id]) => $(id + 'Key').getAttribute('aria-pressed') === 'true');
    const series = visible.map(([id]) => ({ id, values: days.map(d => d.effects[key]?.[id] ?? NaN) }));
    const W = host.clientWidth || 900, L = 12, R = 70, top = 12, ph = 215, H = top + ph + 30;
    const [lo, hi] = range([0, ...series.flatMap(line => line.values)], 4);
    const x = j => L + j / (n - 1) * (W - L - R), y = v => top + (hi - v) / (hi - lo) * ph;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    months(svg, days, x, [top + ph + 18], top, top + ph, W);
    for (const v of ticks(lo, hi, SECONDS, 6)) {
      svg.append(s('line', { class: v ? 'grid' : 'axis', x1: L, x2: W - R, y1: y(v), y2: y(v) }),
        text(W - R + 8, y(v) + 4, ltr((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v)) + ' ث', 'left'));
    }
    // الخط المتقطع فوق المحصّلة حتى يظهر كلاهما عند التطابق وقت الظهر.
    for (const { id, values } of series.reverse()) {
      svg.append(s('path', { class: 'ln', d: path(values, x, y, Infinity), stroke: `var(--${id})`,
        'stroke-dasharray': id === 'eqt' ? '6 5' : 'none' }));
    }
    svg.append(s('line', { class: 'ref', x1: x(i), x2: x(i), y1: top, y2: top + ph }));
    if (selected) for (const { id } of series) {
      svg.append(s('circle', { class: 'dot', cx: x(i), cy: y(selected[id]), r: 5, fill: `var(--${id})` }));
    }
    host.replaceChildren(svg);
    host.setAttribute('aria-label', `التغيّر اليومي لوقت ${NAME[key]} بالثواني خلال ${state.y}. ${visible.map(([, label]) => label).join('، ')}.`);
    hover(host, svg, { n, L, R, W, x, top, bottom: top + ph }, j => {
      const effect = days[j].effects[key];
      const rows = [h('b', null, dayName(days[j].m, days[j].d))];
      if (!effect) return [...rows, h('span', null, 'لا تتوفر مقارنة مع أمس')];
      for (const [id, label] of factors) rows.push(tipRow(id, label, effectSeconds(effect[id])));
      if (effect.interval) rows.push(tipRow('isha', 'فاصل العشاء', effectSeconds(effect.interval)));
      if (days[j].clockShift) rows.push(tipRow('muted', 'تغيّر الساعة', effectSeconds(days[j].clockShift)));
      return rows;
    }, j => pickDay(days, j));
  }

  return { drawEffects, factors };
})();
