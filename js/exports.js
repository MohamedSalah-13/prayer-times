// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerExports = (() => {
  const { $, h, iso, hm } = PrayerUI;
  const { PRAYERS, MONTHS, HIJRI, ESTIMATES } = PrayerCatalog;
  const { state } = PrayerState;
  const { year, tableDays, dayTime, estimateNote, hijriOn, hijriBasis, dayIndex, params, extra, tableMinute, extraNote } = PrayerCalculations;
  const E = PrayerEngine, F = PrayerFormats;
  const dialog = $('exportDialog'), period = $('exportPeriod');
  const hijri = $('exportHijri'), coords = $('exportCoords');
  const reports = {
    cards: 'مواقيت اليوم', month: 'جدول المواقيت', ramadan: 'إمساكية رمضان',
    methods: 'مقارنة طرق الحساب', diff: 'فرق المواقيت بين المدينتين', poster: 'فروق المدن',
    geoTable: 'تأثير الإحداثيات', heightTable: 'أثر الارتفاع', polarTable: 'تقديرات العروض العالية',
    airTable: 'أثر الانكسار الجوي على الشروق والغروب',
    seasonTable: 'مقارنة الفصول', anaTable: 'أثر معادلة الزمن', twEvents: 'مراحل الشفق',
    verifyTable: 'مطابقة تقويم رسمي',
    edgeTable: 'أبكر شروق وآخر غروب', edgeLatTable: 'أطراف الشروق والغروب حسب خط العرض',
    domeTable: 'جهات الشروق والغروب', zenithDays: 'أيام تعامد الشمس', zenithCities: 'تعامد الشمس في المدن',
    mixTable: 'أثر المتغيرات معًا', worldTable: 'مواقيت نقطة على الخريطة',
  };
  let id, rows, prayers;
  const timetable = () => ['cards', 'month', 'ramadan'].includes(id);
  // في الإمساكية يُعرض الفجر للإمساك، فيأخذ اسمه واتجاه تقريبه كما في جدول الصفحة.
  const role = key => id === 'ramadan' && key === 'fajr' ? 'imsak' : key;
  const fasting = { fajr: 'الفجر (الإمساك)', maghrib: 'المغرب (الإفطار)' };
  const safe = () => state.rounding === 'safe';
  // دقائق الاحتياط تدخل جداول المواقيت وحدها، وتُذكر للمواعيد المختارة في الملف.
  // مدة الصيام في الإمساكية تُحسب من الفجر والمغرب معًا، فتُذكر دقائقهما ولو لم يُختر أحدهما. التقويم لا يحمل المدة.
  // مطابقة التقويم الرسمي تقارن بجدول الصفحة، فتُذكر دقائقه كلها.
  const added = (duration = id === 'ramadan') => timetable() ? extraNote({ ...(duration ? fasting : {}), ...Object.fromEntries(prayers) })
    : id === 'verifyTable' ? extraNote() : '';
  const clean = value => value.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').trim();
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = h('a', { href: url, download: clean(filename) });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  const hijriLabel = d => d ? `${d.d} ${HIJRI[d.m - 1]} ${d.y}` : '—';
  function method() {
    const p = params();
    return p.name + (state.method === 'custom' ? ` (${p.fajr}°، ${p.isha}°)` : '') +
      (p.ishaMin ? ` · العشاء بعد ${p.ishaMin} د` + (p.ramadanMin ? ` و${p.ramadanMin} د في رمضان` : '') : '') +
      ' · العصر ' + (state.asr === 2 ? 'مِثلان' : 'مِثل واحد') + (state.elevation ? ` · ارتفاع ${state.elevation} م فوق الأفق` : '');
  }
  const coordinates = () => coords.checked ? `${state.lat}, ${state.lng}` : '';
  const description = duration => [state.zone, method(), safe() ? 'تقريب احتياطي' : '', added(duration) && 'دقائق الاحتياط: ' + added(duration), coordinates()].filter(Boolean).join(' · ');
  const selected = () => period.value === 'year' ? 'سنة ' + state.y : period.selectedOptions[0].textContent;

  function update() {
    let valid = true;
    if (timetable()) {
      const scope = id === 'ramadan' ? id : Number(period.value) || period.value;
      rows = F.schedule(tableDays(), state.y, scope, dayIndex(), hijriOn);
      prayers = PRAYERS.filter(([key]) => $('pick-' + key).checked)
        .map(([key, name]) => [key, id === 'ramadan' && fasting[key] || name]);
      const count = rows.reduce((sum, row) => sum + prayers.filter(([key]) => Number.isFinite(row.t[key])).length, 0);
      const missing = rows.length * prayers.length - count;
      valid = prayers.length > 0 && rows.length > 0;
      $('exportSummary').textContent = !prayers.length ? 'اختر موعدًا واحدًا على الأقل.' : !rows.length ? 'لا توجد أيام متاحة.'
        : `عدد الأيام ${rows.length} · عدد أحداث التقويم ${count}` +
          (missing ? `. المواعيد غير المتاحة (${missing}) تظهر بشرطة في الجدول وتُستبعد من التقويم.` : '');
      $('exportICS').disabled = !count;
    } else {
      $('exportSummary').textContent = 'سيُحفظ الجدول المعروض باختياراته الحالية.';
    }
    $('exportPrint').disabled = $('exportCSV').disabled = !valid;
  }

  function open(key) {
    id = key;
    const play = key === 'anaTable' ? $('anaPlay') : key === 'seasonTable' ? $('seasonPlay') : null;
    if (play?.getAttribute('aria-pressed') === 'true') play.click();
    $('exportTitle').textContent = reports[id];
    $('exportPlace').textContent = `${state.place} · ${state.y} · ${state.zone} · ${method()}`;
    $('periodLabel').hidden = !timetable() || key === 'ramadan';
    $('exportPrayers').hidden = $('exportICS').hidden = !timetable();
    // مطابقة التقويم تمتد على أيام كثيرة وأطراف الشروق والغروب على السنة كلها، فلا تاريخ هجري واحد لعنوانها.
    hijri.disabled = !E.hasHijri || ['verifyTable', 'edgeTable', 'edgeLatTable', 'zenithCities'].includes(id);
    hijri.checked = !hijri.disabled;
    $('exportHijriBasis').textContent = ` (${hijriBasis()})`;
    coords.checked = false;
    if (timetable()) {
      period.replaceChildren(h('option', { value: 'day' }, iso(state)),
        ...MONTHS.map((m, i) => h('option', { value: i + 1 }, m + ' ' + state.y)),
        h('option', { value: 'year' }, 'السنة كاملة ' + state.y));
      period.value = key === 'cards' ? 'day' : state.m;
      for (const [k] of PRAYERS) $('pick-' + k).checked = id !== 'ramadan' || k === 'fajr' || k === 'maghrib';
    }
    update();
    dialog.showModal();
  }

  function schedulePages(printing = false) {
    const ramadan = id === 'ramadan', pages = new Map();
    for (const row of rows) {
      const group = ramadan ? row.hijri.y : row.m;
      if (!pages.has(group)) {
        const title = ramadan ? `إمساكية رمضان ${group} هـ · ${state.y}` : `مواقيت ${MONTHS[group - 1]} ${state.y}`;
        const headers = ['الميلادي', ...(hijri.checked ? ['الهجري'] : []), ...prayers.map(([, name]) => name)];
        if (ramadan) headers.push('مدة الصيام');
        pages.set(group, { title, headers, data: [], note: ramadan
          ? `أيام رمضان الواقعة في السنة المختارة حسب ${hijriBasis()}. قد تختلف البداية حسب الرؤية المحلية.`
            + (safe() ? ' التقريب احتياطي: الإمساك والشروق إلى الدقيقة السابقة، وبقية المواقيت إلى التالية.' : '')
          : (safe() ? 'المواقيت بتوقيت المكان مقرّبة احتياطًا: دخول وقت الصلاة إلى الدقيقة التالية، والشروق إلى السابقة.'
            : 'المواقيت بتوقيت المكان مقربة لأقرب دقيقة.') + ' الشرطة تعني غياب العلامة الفلكية.' });
        if (added()) pages.get(group).note += ` تتضمن دقائق الاحتياط: ${added()}.`;
        if (!ramadan && hijri.checked && state.hijri) pages.get(group).note += ` التاريخ الهجري: ${hijriBasis()}.`;
      }
      const page = pages.get(group);
      const times = prayers.map(([key]) => {
        const time = row.t[key], as = role(key);
        if (!printing || !Number.isFinite(time)) return dayTime(key, row, false, as);
        const shift = Math.floor(tableMinute(as, time) / 1440);
        if (!shift) return dayTime(key, row, false, as);
        page.hasShift = true;
        return dayTime(key, row, true, as) + (shift > 0 ? '⁺¹' : '⁻¹');
      });
      const cells = [row.date, ...(hijri.checked ? [hijriLabel(row.hijri)] : []), ...times];
      if (ramadan) cells.push(hm(row.t.maghrib - row.t.fajr + (extra('maghrib') - extra('imsak')) / 60));
      page.data.push(cells);
      // تُذكر القاعدة في الصفحة التي فيها موعد مختار مقدَّر.
      if (row.guess && prayers.some(([key]) => key in row.guess)) page.guessed = true;
    }
    for (const page of pages.values()) if (page.guessed) page.note += ' ' + estimateNote(rows);
    return [...pages.values()];
  }

  function reportDay() {
    const day = id === 'seasonTable' ? 'seasonRange' : id === 'anaTable' ? 'anaRange' : null;
    return day ? year().days[$(day).valueAsNumber] : state;
  }
  // بعض خلايا المقارنات تجمع الموعد والفرق والقاعدة. نفصل بينها كي تظل مقروءة في الملف.
  function snapshot() {
    const table = $(id), source = table.closest('section');
    const { m, d } = reportDay();
    const date = F.date(state.y, m, d);
    // الجدول الذي يحمل فترته يُعنون بها بدل يوم الصفحة.
    const header = table.dataset.period || [date, hijri.checked ? hijriLabel(hijriOn(state.y, m, d)) + ' هـ' : ''].filter(Boolean).join(' · ');
    const note = {
      methods: ['methodDay'], diff: ['refTitle', 'refSub'], poster: ['posterTitle'],
      geoTable: coords.checked ? ['geoLat', 'geoLng'] : [], heightTable: ['heightSummary'],
      airTable: ['airConditions', 'airSummary', 'airRule'],
      polarTable: coords.checked ? ['polarLat', 'polarExplanation'] : ['polarExplanation'],
      seasonTable: ['seasonGuide'], anaTable: ['anaImpactGuide'], twEvents: ['twIntro'],
      verifyTable: ['verifySummary', 'verifyBasis', 'verifyGuide'],
      edgeTable: ['edgeNote'], edgeLatTable: ['edgeLatGuide'],
      domeTable: ['domeStory'], zenithDays: coords.checked ? ['zenithStory'] : [], zenithCities: ['zenithCitiesNote'],
      mixTable: ['mixSummary', 'mixGuide'], worldTable: [coords.checked || !$('worldSpot').hasAttribute('data-coords') ? 'worldSpot' : 'worldNear'],
    }[id].map(k => {
      if (k === 'geoLat' || k === 'polarLat') return 'خط العرض ' + $(k).value + '°';
      if (k === 'geoLng') return 'خط الطول ' + $(k).value + '°';
      return $(k).textContent;
    });
    // ما يحمل data-coords من إحداثيات المكان لا يدخل الملف إلا باختيار المستخدم.
    const text = cell => [...cell.childNodes].filter(n => coords.checked || n.dataset?.coords === undefined)
      .map(n => n.textContent.trim()).filter(Boolean).join(' · ');
    const cells = tr => [...tr.children].map(text);
    const twilight = id === 'twEvents', group = table.dataset.group;
    const headers = twilight ? cells(source.querySelector('.twColumns'))
      : F.headings([...table.tHead.rows].map(tr => [...tr.cells].map(cell => ({ text: text(cell), across: cell.colSpan, down: cell.rowSpan }))));
    // الجدول المقسّم إلى مجموعات يسمّي عمودها في data-group، وتُقرأ أقسامه كلها.
    if (group) headers.unshift(group);
    const data = group ? F.grouped([...table.tBodies].flatMap(body => [...body.rows])
      .map(tr => ({ cells: cells(tr), group: tr.cells[0].scope === 'rowgroup' })), headers.length)
      : [...(twilight ? table.children : table.tBodies[0].rows)].map(cells);
    // ملخص المطابقة جدول مستقل بالأعمدة نفسها، فيسبق أيامها في الملف.
    if (id === 'verifyTable') data.unshift(...[...$('verifyStats').tBodies[0].rows].map(cells));
    if (!headers[0]) headers[0] = 'الفترة';
    if (table.tFoot) note.push(table.tFoot.textContent);
    return [{ title: reports[id] + ' · ' + header, headers, data, note: note.join(' · ') }];
  }
  const pages = printing => timetable() ? schedulePages(printing) : snapshot();
  function filename() {
    const date = id === 'ramadan' ? state.y : timetable() ? selected() : $(id).dataset.file || iso({ y: state.y, ...reportDay() });
    return `${timetable() && id !== 'ramadan' ? reports.month : reports[id]} - ${state.place} - ${date}`;
  }

  function saveCSV() {
    const sheets = pages();
    const out = [[...sheets[0].headers, 'المكان', 'المنطقة الزمنية', 'طريقة الحساب', ...(coords.checked ? ['الإحداثيات'] : []), 'الجدول', 'ملاحظة']];
    for (const page of sheets) for (const row of page.data) {
      out.push([...row, state.place, state.zone, method(), ...(coords.checked ? [coordinates()] : []), page.title, page.note]);
    }
    download(new Blob([F.csv(out)], { type: 'text/csv;charset=utf-8' }), filename() + '.csv');
  }

  function saveICS() {
    const result = F.calendar(rows, prayers, { place: state.place, title: filename(), description: description(false), hijri: hijri.checked,
      guessed: `موعد مقدَّر بقاعدة «${ESTIMATES[state.estimate]}» لغياب علامته`,
      minute: (key, hours) => tableMinute(role(key), hours) });
    download(new Blob([result.text], { type: 'text/calendar;charset=utf-8' }), filename() + '.ics');
  }

  function printPages() {
    const sheets = pages(true).map(({ title, headers, data, note, hasShift }) => {
      if (hasShift) note += ' ⁺¹ لليوم التالي و⁻¹ لليوم السابق.';
      const row = (tag, values) => h('tr', null, ...values.map(value => h(tag, null, value)));
      return h('article', null, h('h1', null, title), h('strong', null, state.place),
        h('p', null, description()), h('table', { class: timetable() ? 'timetable' + (hijri.checked ? ' hijri' : '') : '' }, h('thead', null, row('th', headers)),
          h('tbody', null, ...data.map(values => row('td', values)))),
        h('p', null, note), h('small', null, 'للاسترشاد · يُرجع إلى تقويم الجهة المحلية المعتمدة.'));
    });
    $('printSheets').replaceChildren(...sheets);
    dialog.close();
    document.body.classList.add('printing');
    window.print();
  }
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('printing');
    $('printSheets').replaceChildren();
  });

  $('prayerChoices').append(...PRAYERS.map(([key, name]) => h('label', null, h('input', { type: 'checkbox', id: 'pick-' + key }), name)));
  dialog.onchange = update;
  $('exportClose').onclick = () => dialog.close();
  $('exportPrint').onclick = printPages;
  $('exportCSV').onclick = saveCSV;
  $('exportICS').onclick = saveICS;
  for (const [key, name] of Object.entries(reports)) {
    const target = $(key);
    const button = h('button', { type: 'button', class: 'saveTable', 'data-export': key, 'aria-haspopup': 'dialog',
      'aria-label': 'طباعة وتصدير ' + name, onclick: () => open(key) }, 'طباعة وتصدير');
    if (key === 'cards') document.querySelector('.timeLinks').append(button);
    else (key === 'twEvents' ? document.querySelector('.twColumns') : target.closest('.scroll') || target).before(h('div', { class: 'fileTools' }, button));
  }
  return { download };
})();
