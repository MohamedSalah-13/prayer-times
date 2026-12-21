// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerVerify = (() => {
  const E = PrayerEngine, T = PrayerTimetable;
  const { PRAYERS, NAME, ESTIMATES } = PrayerCatalog;
  const { $, h, iso, dayName, ltr } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { params, extra, tableMinute, extraNote, timesOn } = PrayerCalculations;

  // ---------- مطابقة تقويم رسمي ----------
  const box = $('verifyText'), first = $('verifyStart');
  // ما يُلصق يبقى في هذه الصفحة وحدها: لا يدخل الرابط ولا يُحفظ في المتصفح.
  let source = null, table = null, order = [], picked = false, chosen = false, waiting = 0, problem = '', advice = {};

  const plus = v => v === 0 ? '0' : ltr((v > 0 ? '+' : '−') + Math.abs(v));
  const stamp = day => Date.UTC(day.y, day.m - 1, day.d);
  const shown = ({ minute, period }) => `${Math.floor(minute / 60) || (period === 720 ? 12 : 0)}:${String(minute % 60).padStart(2, '0')}`;
  const total = (list, pick) => list.reduce((sum, item) => sum + pick(item), 0);

  // دقائق جدول الصفحة ليوم السطر. direction تجرّب تقريبًا آخر دون تغيير اختيار الصفحة.
  function minutes(row, direction) {
    const t = timesOn(row.y, row.m, row.d);
    return Object.fromEntries(PRAYERS.map(([key]) => [key, direction ? E.wholeMinutes(t[key] + extra(key) / 60, direction(key)) : tableMinute(key, t[key])]));
  }

  function choose(i, key) {
    // الموعد الواحد لا يأخذ عمودين.
    order = order.map((old, j) => j === i ? key : old === key ? '' : old);
    chosen = true;
    draw();
    $('verifyPick').querySelectorAll('select')[i].focus();
  }
  function drawColumns() {
    $('verifyOrder').textContent = order.map(key => NAME[key] || 'يُتجاهل').join('، ');
    $('verifyPick').replaceChildren(...order.map((key, i) => {
      const select = h('select', { onchange: e => choose(i, e.target.value) },
        h('option', { value: '' }, 'يُتجاهل'), ...PRAYERS.map(([k, name]) => h('option', { value: k }, name)));
      select.value = key;
      return h('label', null, `العمود ${i + 1} · `, h('bdi', { class: 'num', dir: 'ltr' }, shown(table.rows[0].times[i])), select);
    }));
  }

  function draw() {
    clearTimeout(waiting);
    const text = box.value, long = text.length > 1e6;
    // قبل اللصق يتبع أول يوم شهر الصفحة. بعده يثبت حتى لا تنزاح الأيام مع تغيّر تاريخ الصفحة.
    if ((!picked && !text.trim()) || !E.parseDate(first.value)) {
      first.value = iso({ y: state.y, m: state.m, d: 1 });
      picked = false;
    }
    if (first.value + '\n' + text !== source) {
      source = first.value + '\n' + text;
      const before = table?.columns;
      table = T.parse(long ? '' : text, E.parseDate(first.value));
      // القائمة تُفتح حين يكون الترتيب تخمينًا من عدد الأعمدة وحده.
      if (table.columns !== before) $('verifyColumns').open = !table.named && table.columns !== 6;
      if (!chosen || table.columns !== before) {
        order = [...table.order];
        chosen = false;
      }
    }
    const { rows, skipped, ignored, more, columns } = table;
    const used = PRAYERS.filter(([key]) => order.includes(key));
    const notes = [problem];
    if (long) notes.push('النص أطول من مليون حرف، فلم يُقرأ.');
    else if (text.trim() && !rows.length) notes.push('لم يُعثر على مواقيت في النص. اكتب كل وقت بالساعة والدقيقة مثل 5:12 أو 17:05.');
    else if (rows.length) {
      notes.push(`عدد الأيام المقروءة ${rows.length}، وعدد المواقيت في كل سطر ${columns}.`);
      if (skipped.length) notes.push(`سطور تُركت لاختلاف عدد مواقيتها: ${skipped.slice(0, 8).map(row => row.line).join('، ')}${skipped.length > 8 ? ' وغيرها' : ''}.`);
      if (ignored) notes.push(`سطور بلا مواقيت: ${ignored}.`);
      if (more) notes.push(`أيام تُركت بعد أول ${T.LIMIT}: ${more}.`);
      if (!used.length) notes.push('اختر موعدًا لعمود واحد على الأقل من «ترتيب الأعمدة».');
    }
    $('verifyStatus').textContent = notes.filter(Boolean).join(' ');
    $('verifyClear').disabled = !text;
    $('verifyColumns').hidden = !rows.length;
    $('verifyResult').hidden = !rows.length || !used.length;
    advice = {};
    if (!rows.length) return;
    drawColumns();
    if (!used.length) return;

    const days = T.compare(rows, order, row => minutes(row));
    const series = (list, key) => list.map(day => day.gaps[key]);
    const stats = Object.fromEntries(used.map(([key]) => [key, T.summarize(series(days, key))]));
    const known = Object.values(stats).filter(Boolean);
    const from = days.reduce((a, b) => stamp(b) < stamp(a) ? b : a), to = days.reduce((a, b) => stamp(b) > stamp(a) ? b : a);
    const single = stamp(from) === stamp(to);
    const period = single ? `${dayName(from.m, from.d)} ${from.y}`
      : `من ${dayName(from.m, from.d)}${from.y === to.y ? '' : ' ' + from.y} إلى ${dayName(to.m, to.d)} ${to.y}`;
    const added = extraNote();
    $('verifyPeriod').textContent = `فرق التقويم عن مواقيت ${state.place} · ${period}`;
    $('verifyBasis').textContent = `جدول الصفحة في هذه المقارنة: ${params().name}، ${state.rounding === 'safe' ? 'مقرّب احتياطًا' : 'مقرّب لأقرب دقيقة'}،`
      + (state.elevation ? ` لارتفاع ${state.elevation} م،` : '') + (state.estimate ? ` وما غابت علامته مقدَّر بقاعدة «${ESTIMATES[state.estimate]}»،` : '')
      + (added ? ` بدقائق الاحتياط: ${added}.` : ' بلا دقائق احتياط.');
    Object.assign($('verifyTable').dataset, { period, file: single ? iso(from) : `${iso(from)} - ${iso(to)}` });

    const count = total(known, s => s.count), exact = total(known, s => s.exact), near = total(known, s => s.near);
    const worst = used.map(([key]) => ({ key, day: days[stats[key]?.worst] })).filter(x => x.day)
      .reduce((a, b) => !a || Math.abs(b.day.gaps[b.key]) > Math.abs(a.day.gaps[a.key]) ? b : a, null);
    $('verifySummary').textContent = !count ? 'لا يتحقق في حساب الصفحة أي موعد من هذه الأيام، فلا مقارنة.'
      : `المواعيد المقارنة ${count}: ${exact} منها على الدقيقة نفسها` + (near > exact ? ` و${near} في حدود دقيقة` : '') + '.'
        + (worst.day.gaps[worst.key] ? ` أكبر فرق ${plus(worst.day.gaps[worst.key])} د في ${NAME[worst.key]} يوم ${dayName(worst.day.m, worst.day.d)}.` : ' لا فرق في أي موعد.');

    const head = label => h('tr', null, h('th', { scope: 'col' }, label),
      ...used.map(([key, name]) => h('th', { scope: 'col' }, h('i', { class: 'key', style: `--c:var(--${key})` }), name)));
    // في كل خلية رقم واحد أو عدد من عدد، حتى تبقى أرقامًا في ملف CSV.
    const line = (label, value) => h('tr', null, h('th', { scope: 'row' }, label),
      ...used.map(([key]) => h('td', null, stats[key] ? value(stats[key]) : '—')));
    $('verifyStats').tHead.replaceChildren(head('الملخص بالدقائق'));
    $('verifyStats').tBodies[0].replaceChildren(
      line('على الدقيقة نفسها', s => `${s.exact} من ${s.count}`),
      line('الفرق الغالب', s => plus(s.mode)),
      line('أيام الفرق الغالب', s => `${s.share} من ${s.count}`),
      line('أدنى فرق', s => plus(s.min)),
      line('أعلى فرق', s => plus(s.max)));

    $('verifyTable').tHead.replaceChildren(head('اليوم'));
    $('verifyTable').tBodies[0].replaceChildren(...days.map(day => {
      const pick = E.parseDate(iso(day));
      return h('tr', { class: stamp(day) === stamp(state) ? 'on' : '', onclick: () => { if (pick) selectDate(pick) } },
        h('td', null, dayName(day.m, day.d)), ...used.map(([key]) => {
          const v = day.gaps[key];
          if (!Number.isFinite(v)) return h('td', { title: 'لا يتحقق الموعد في حساب الصفحة' }, '—');
          return h('td', { class: v > 0 ? 'late' : v < 0 ? 'early' : 'same',
            title: `التقويم ${E.clock((day.page[key] + v) / 60)} · الصفحة ${E.clock(day.page[key] / 60)}` }, plus(v));
        }));
    }));

    // الفرق الثابت تلغيه دقائق احتياط ثابتة. نقترح مجموعها مع ما هو مضاف الآن.
    const tips = [], fine = [];
    for (const [key, name] of used) {
      const s = stats[key];
      if (!s) continue;
      const now = extra(key), { kind, minutes: next } = T.advise(s, now, E.ADJUST_LIMIT);
      if (kind === 'far') {
        tips.push(`${name}: الفرق يبلغ ${plus(-s.min > s.max ? s.min : s.max)} د، وهو أكبر من حدّ دقائق الاحتياط (${E.ADJUST_LIMIT}). راجع ترتيب الأعمدة وأول يوم والمنطقة الزمنية.`);
      } else if (kind === 'varies') {
        tips.push(`${name}: الفرق يتغيّر من ${plus(s.min)} إلى ${plus(s.max)} د، فلا تلغيه دقائق ثابتة. `
          + (key === 'fajr' || key === 'isha' ? 'قد يحسب التقويم بزاوية أخرى، فجرّب طريقة حساب غيرها.' : 'قد يحسب التقويم لإحداثيات أو ارتفاع غير ما في الصفحة.'));
      } else if (kind === 'fine') {
        fine.push(name);
      } else if (kind === 'over') {
        tips.push(`${name}: الفرق الغالب ${plus(s.mode)} د، وإلغاؤه يتجاوز حدّ دقائق الاحتياط (${E.ADJUST_LIMIT}).`);
      } else {
        advice[key] = next;
        const fix = `دقائق احتياط ${name} ${plus(next)}${now ? ' بدل ' + plus(now) : ''}`;
        tips.push(s.min === s.max ? `${name}: الفرق ثابت عند ${plus(s.mode)} د. ${fix} تلغيه.`
          : `${name}: الفرق ${plus(s.min)} أو ${plus(s.max)} د، وأكثره ${plus(s.mode)} (${s.share} من ${s.count}). ${fix} تلغيه في هذه الأيام، ويبقى فرق دقيقة في غيرها.`);
      }
    }
    if (fine.length) tips.push(`لا تحتاج إلى تغيير في دقائق الاحتياط: ${fine.join('، ')}.`);
    // فرق الزاوية أو الإحداثيات يبدو ثابتًا في شهر واحد ثم يتغيّر مع الفصول.
    if (Object.keys(advice).length) tips.push('الاقتراح يصح لأيام هذا الجدول. قارن شهرًا من فصل آخر لتتأكد أن الفرق ثابت طوال السنة.');
    // أقصى ما تبلغه الدقائق الثابتة من تطابق هو عدد أيام الفرق الغالب. نقارنه بما يبلغه التقريب الآخر.
    const safe = state.rounding === 'safe';
    const other = T.compare(rows, order, row => minutes(row, safe ? () => 0 : E.safeDirection));
    const here = total(known, s => s.share), there = total(used, ([key]) => T.summarize(series(other, key))?.share || 0);
    if (there - here >= Math.max(3, count * .05)) {
      tips.unshift(`${safe ? 'بالتقريب لأقرب دقيقة' : 'بالتقريب الاحتياطي'} ودقائق ثابتة لكل موعد يمكن أن يتطابق ${there} من ${count} بدل ${here}. `
        + `${safe ? 'ألغِ' : 'فعّل'} اختيار «قرّب المواقيت احتياطًا» في إعدادات المكان والتاريخ لترى الدقائق المناسبة له.`);
    }
    $('verifyAdvice').replaceChildren(...tips.map(tip => h('li', null, tip)));
    $('verifyApply').hidden = !Object.keys(advice).length;
  }

  box.oninput = () => {
    problem = '';
    clearTimeout(waiting);
    waiting = setTimeout(draw, 250);
  };
  first.onchange = () => { picked = true; draw() };
  $('verifyLoad').onclick = () => $('verifyFile').click();
  $('verifyFile').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    problem = '';
    try {
      if (file.size > 1e6) throw new RangeError('Timetable file too large');
      box.value = await file.text();
    } catch (error) {
      problem = error instanceof RangeError ? 'الملف أكبر من ميغابايت واحد، فلم يُفتح.' : 'تعذّرت قراءة الملف.';
    }
    draw();
  };
  $('verifyClear').onclick = () => {
    box.value = problem = '';
    picked = chosen = false;
    draw();
    box.focus();
  };

  return { draw, suggested: () => ({ ...advice }) };
})();
