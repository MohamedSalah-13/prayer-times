// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

(() => {
  const E = PrayerEngine;
  const { PRAYERS, NAME, MONTHS, CITIES, METHODS, BY_COUNTRY } = PrayerCatalog;
  const { $, h, iso, dayName, clock, span, change, ltr, deg, signed } = PrayerUI;
  const { state, myZone, useCity, usePlace, validZone, saveHash, selectDate, placeChanged } = PrayerState;
  const { params, direction, extra, tableTime, extraLabel, extraNote, offset, year, dayIndex } = PrayerCalculations;
  const { drawYear, drawAll } = PrayerCharts;
  const { drawEffects, factors } = PrayerAnalysis;
  const { drawMethods, selectMethodPrayer, drawRef } = PrayerComparison;
  const { drawSun, drawShadow, moveSim } = PrayerSolar;
  const { drawFast } = PrayerFasting;
  const { drawQibla } = PrayerQibla;

  function drawCards(today) {
    const { effects } = year().days[dayIndex()];
    $('dayTitle').textContent = `مواقيت ${dayName(state.m, state.d)} ${state.y} في ${state.place}`;
    $('cards').replaceChildren(...PRAYERS.map(([k, name]) => h('button', {
      class: 'card', type: 'button', style: `--c:var(--${k})`, 'aria-pressed': String(k === state.prayer),
      onclick: () => {
        if (state.prayer === k) return;
        state.prayer = k;
        for (const [i, button] of [...$('cards').children].entries()) button.setAttribute('aria-pressed', PRAYERS[i][0] === k);
        drawSteps(today, offset(state.y, state.m, state.d));
        PrayerCoordinates.selectPrayer(k);
        PrayerCombined.selectPrayer(k);
        if (k === 'fajr' || k === 'isha') selectMethodPrayer(k);
        if (k === 'fajr' || k === 'sunrise') PrayerTwilight.setMorning(true);
        if (k === 'isha' || k === 'maghrib') PrayerTwilight.setMorning(false);
        drawYear(); drawEffects(); drawRef(true); saveHash();
      },
    }, h('b', null, name), h('span', { class: 't num' }, tableTime(k, today[k].time)),
      h('small', null, !isFinite(today[k].time) ? 'لا تتحقق العلامة' : !effects[k] ? 'لم تتحقق أمس' : `${change(effects[k].total)} عن أمس`))));
  }

  function drawSteps(today, tz) {
    const k = state.prayer, r = today[k], p = params(), name = NAME[k], φ = state.lat;
    const li = (words, code) => h('li', null, words, code ? h('code', null, code) : null);
    const way = direction(k), more = extra(k);
    const shown = `ويُعرض ${tableTime(k, r.time)}` + (more ? ` بعد حساب دقائق الاحتياط (${extraLabel(more)})` : '')
      + (way ? ` ${more ? 'ثم' : 'بعد'} تقريبه احتياطًا إلى الدقيقة ${way > 0 ? 'التالية' : 'السابقة'}` : '');
    const list = [
      li(`المكان: خط العرض φ وخط الطول L، وفرق التوقيت عن غرينتش TZ في هذا اليوم.`, `φ = ${deg(φ, 4)}    L = ${deg(state.lng, 4)}    TZ = ${tz >= 0 ? '+' : '−'}${Math.abs(tz)} h`),
      li(`موقع الشمس لحظة ${name}: الميل δ ومعادلة الزمن EoT، ويخرجان من التاريخ وحده.`, `δ = ${deg(r.decl, 3)}    EoT = ${signed(r.eqt * 60, 2)} min = ${signed(r.eqt)} h`),
      li(`منتصف النهار الشمسي بموقع الشمس في تلك اللحظة.`, `12 + TZ − L/15 − EoT = 12 ${tz >= 0 ? '+' : '−'} ${Math.abs(tz)} − ${signed(state.lng / 15)} − ${signed(r.eqt)} = ${r.noon.toFixed(4)} h = ${clock(r.noon, 1)}`),
    ];
    let end;
    if (k === 'dhuhr') {
      end = `الظهر هو منتصف النهار الشمسي نفسه: ${clock(r.time, 1)}، ${shown}.`;
    } else {
      const before = k === 'fajr' || k === 'sunrise', fixed = k === 'isha' && r.fixed;
      const why = k === 'asr' ? `ارتفاع الشمس حين يصير الظل ${state.asr === 2 ? 'مثلَي' : 'مثل'} الشيء زائدًا ظل الزوال.`
        : k === 'fajr' ? `الفجر حين تكون الشمس تحت الأفق الشرقي بزاوية ${p.fajr}°.`
        : k === 'isha' && !fixed ? `العشاء حين تكون الشمس تحت الأفق الغربي بزاوية ${p.isha}°.`
        : `${fixed ? 'المغرب' : name} حين تكون حافة قرص الشمس على الأفق، أي مركزها تحته بمقدار 0.833° (انكسار الضوء مع نصف قطر القرص).`;
      list.push(li(why, k === 'asr' ? `a = arccot(${state.asr} + tan|φ − δ|) = arccot(${state.asr} + tan ${Math.abs(φ - r.decl).toFixed(3)}°) = ${deg(r.alt, 3)}` : `a = ${deg(r.alt, 3)}`));
      const R = Math.PI / 180, top = Math.sin(r.alt * R) - Math.sin(φ * R) * Math.sin(r.decl * R), bottom = Math.cos(φ * R) * Math.cos(r.decl * R);
      if (isFinite(r.H)) {
        list.push(li(`زاوية الساعة H: كم تدور الأرض بين تلك اللحظة والزوال. وكل 15° ساعة.`,
          `cos H = (sin a − sin φ·sin δ) / (cos φ·cos δ) = ${signed(top)} / ${signed(bottom)} = ${signed(r.cosH)}\nH = ${r.H.toFixed(3)}°    T = H/15 = ${(r.H / 15).toFixed(4)} h = ${span(r.H / 15)}`));
        const sunset = r.noon + r.H / 15;
        end = fixed ? `المغرب = منتصف النهار + T = ${clock(sunset, 1)}، والعشاء في هذه الطريقة بعده بـ ${r.fixed} دقيقة: ${clock(r.time, 1)}، ${shown}.`
          : `${name} = منتصف النهار ${before ? '−' : '+'} T = ${clock(r.time, 1)}، ${shown}.`;
      } else {
        list.push(li(`زاوية الساعة H.`, `cos H = ${signed(top)} / ${signed(bottom)} = ${signed(r.cosH)}`));
        end = `قيمة cos H خارج المدى من −1 إلى 1، أي أن الشمس لا تبلغ هذا الارتفاع في هذا المكان في هذا اليوم، فلا يتحقق وقت ${name} فلكيًا.`;
      }
    }
    $('howTitle').textContent = `كيف حُسب وقت ${name}؟`;
    $('steps').replaceChildren(...list);
    $('result').style.setProperty('--c', `var(--${k})`);
    $('result').textContent = end;
  }

  function drawMonth(sameMonth) {
    if (sameMonth) {
      const rows = $('month').tBodies[0].rows;
      for (const row of rows) row.classList.toggle('on', row.sectionRowIndex === state.d - 1);
      return;
    }
    const { days } = year(), rows = days.filter(d => d.m === state.m), added = extraNote();
    $('monthTitle').textContent = `جدول ${MONTHS[state.m - 1]} ${state.y} في ${state.place}`;
    $('monthSub').textContent = (state.rounding === 'safe' ? 'مقرّبة احتياطًا: دخول وقت الصلاة إلى الدقيقة التالية، والشروق إلى السابقة.' : 'مقرّبة إلى أقرب دقيقة.')
      + (added ? ` تتضمن دقائق الاحتياط: ${added}.` : '') + ' اضغط أي يوم لاختياره.';
    $('month').tHead.replaceChildren(h('tr', null, h('th', null, 'اليوم'), ...PRAYERS.map(([k, name]) => h('th', null, h('i', { class: 'key', style: `--c:var(--${k})` }), name))));
    $('month').tBodies[0].replaceChildren(...rows.map(d => h('tr', { class: d.d === state.d ? 'on' : '', onclick: () => selectDate({ y: state.y, m: state.m, d: d.d }) },
      h('td', null, String(d.d)), ...PRAYERS.map(([k]) => h('td', null, tableTime(k, d.t[k]))))));
  }

  function render(change = 'all') {
    const { y, m, d, lat, lng, asr } = state, tz = offset(y, m, d);
    const origin = { y, m, d, lat, lng, tz, asr, ...params() }, today = E.compute(origin);
    $('city').value = state.city; $('date').value = iso(state); $('method').value = state.method;
    $('asr1').setAttribute('aria-pressed', state.asr === 1); $('asr2').setAttribute('aria-pressed', state.asr === 2);
    $('prev').disabled = iso(state) === $('date').min;
    $('next').disabled = iso(state) === $('date').max;
    $('ramadanRule').hidden = state.method !== 'makkah' || !E.hasHijri;
    $('ramadanIsha').checked = state.ramadanIsha;
    $('safeRounding').checked = state.rounding === 'safe';
    $('roundingNote').hidden = state.rounding !== 'safe';
    const added = extraNote();
    for (const [k] of PRAYERS) if (document.activeElement !== $('adjust-' + k)) $('adjust-' + k).value = state.adjust[k];
    $('adjustState').textContent = added ? `: ${added}` : '';
    $('adjustReset').disabled = !added;
    $('adjustNote').hidden = !added;
    $('adjustNote').textContent = added ? ` تتضمن دقائق الاحتياط: ${added}.` : '';
    $('place').hidden = state.city !== 'other'; $('angles').hidden = state.method !== 'custom';
    if (document.activeElement !== $('lat')) $('lat').value = state.lat;
    if (document.activeElement !== $('lng')) $('lng').value = state.lng;
    if (!zoneNames.has(state.zone)) {
      zoneNames.add(state.zone);
      $('zone').append(h('option', { value: state.zone, dir: 'ltr' }, state.zone));
    }
    $('zone').value = state.zone; $('fajrAngle').value = state.fajr; $('ishaAngle').value = state.isha;
    $('placeNote').textContent = `خط العرض ${ltr(deg(state.lat))}، خط الطول ${ltr(deg(state.lng))}، التوقيت ${ltr((tz >= 0 ? '+' : '−') + Math.abs(tz))} عن غرينتش.`;
    if (state.method === 'makkah') {
      $('placeNote').textContent += ` العشاء بعد المغرب بـ ${today.isha.fixed} دقيقة.`;
      if (!E.hasHijri) $('placeNote').textContent += ' تقويم أم القرى غير متاح في هذا المتصفح، فتعذّر تحديد ليالي رمضان.';
    }

    const dateOnly = change === 'day' || change === 'month';
    drawCards(today); drawSteps(today, tz);
    PrayerNext.draw();
    PrayerNight.draw(origin, today, state.zone, state.place);
    PrayerFavourites.draw();
    drawYear(dateOnly); drawEffects(dateOnly); drawAll(dateOnly);
    drawMonth(change === 'day'); drawMethods(dateOnly); drawRef(change === 'day');
    PrayerVerify.draw();
    PrayerCoordinates.draw(origin, today);
    PrayerElevation.draw(origin, today);
    PrayerRefraction.draw(origin, today);
    PrayerLatitudes.draw(origin, today);
    PrayerSeasons.draw();
    PrayerAnalemma.draw();
    PrayerExtremes.draw(dateOnly);
    PrayerDome.draw(origin, today);
    PrayerZenith.draw(origin);
    PrayerCombined.draw(origin, today);
    PrayerWorldMap.draw(origin);
    drawSun();
    if (change !== 'asr') PrayerTwilight.draw(origin, today);
    if (dateOnly || change === 'all' || change === 'asr') drawShadow();
    if (change !== 'asr' && change !== 'isha') drawFast(dateOnly);
    if (dateOnly || change === 'all') drawQibla();
    saveHash();
  }

  PrayerState.onChange(render);
  $('simTime').addEventListener('input', e => moveSim(e.target.value / 60));

  // ---------- عناصر الاختيار ----------
  const groups = new Map();
  for (const c of CITIES) groups.set(c.country, [...(groups.get(c.country) || []), c]);
  $('city').append(...[...groups].map(([country, list]) => h('optgroup', { label: country }, ...list.map(c => h('option', { value: c.id }, c.name)))),
    h('option', { value: 'other' }, 'مكان آخر بالإحداثيات…'));
  $('ref').append(h('option', { value: '' }, 'عاصمة البلد (تلقائيًا)'), ...[...groups].map(([country, list]) => h('optgroup', { label: country }, ...list.map(c => h('option', { value: c.id }, c.name)))));
  $('ref').onchange = e => { state.ref = e.target.value; drawRef(); saveHash() };
  const interval = m => `${m.ishaMin} دقيقة بعد المغرب` + (m.ramadanMin ? ` (${m.ramadanMin} في ليالي رمضان حسب الاختيار)` : '');
  const angle = m => m.ishaMin ? `الفجر ${m.fajr}° والعشاء ${interval(m)}` : `الفجر ${m.fajr}° والعشاء ${m.isha}°`;
  $('method').append(...Object.entries(METHODS).map(([id, m]) => h('option', { value: id }, `${m.name}: ${angle(m)}`)), h('option', { value: 'custom' }, 'زوايا أكتبها بنفسي…'));
  $('methodBase').append(h('option', { value: '' }, 'طريقة الصفحة'), ...Object.entries(METHODS).map(([id, method]) => h('option', { value: id }, method.name)));
  $('methodBase').onchange = () => drawMethods();
  $('compareFajr').onclick = () => selectMethodPrayer('fajr');
  $('compareIsha').onclick = () => selectMethodPrayer('isha');
  const zones = (() => { try { return Intl.supportedValuesOf('timeZone') } catch { return [] } })();
  const zoneNames = new Set([myZone, 'UTC', ...CITIES.map(c => c.zone), ...zones]);
  $('zone').append(...[...zoneNames].map(z => h('option', { value: z, dir: 'ltr' }, z)));

  $('city').onchange = e => {
    if (!useCity(e.target.value)) Object.assign(state, { city: 'other', place: 'المكان المختار', found: false, cc: '' });
    placeChanged();
  };
  // المدينة القريبة من نقطة على الخريطة.
  $('worldApply').onclick = e => {
    if (useCity(e.currentTarget.dataset.city)) placeChanged();
  };
  $('pick').onsubmit = e => e.preventDefault();
  $('date').onchange = e => {
    const date = E.parseDate(e.target.value);
    if (date) return selectDate(date);
    e.target.value = iso(state);
    $('inputNote').textContent = 'اختر تاريخًا صحيحًا من 1900 إلى 2200. أُعيد التاريخ السابق.';
  };
  const shift = n => {
    const t = new Date(Date.UTC(state.y, state.m - 1, state.d + n));
    const date = E.parseDate(t.toISOString().slice(0, 10));
    if (date) selectDate(date);
  };
  $('prev').onclick = () => shift(-1); $('next').onclick = () => shift(1);
  $('today').onclick = () => selectDate(null);
  // زر الملخّص يختفي بعد العودة إلى اليوم، فينتقل التركيز إلى الملخّص نفسه.
  $('nextToday').onclick = () => { selectDate(null); $('nextBox').focus() };
  $('method').onchange = e => {
    const old = params();
    state.method = e.target.value;
    // الزوايا المخصصة تبدأ من زوايا الطريقة التي كانت مختارة
    if (state.method === 'custom' && old.fajr) Object.assign(state, { fajr: old.fajr, isha: old.isha || 18 });
    $('inputNote').textContent = '';
    render('angles');
  };
  $('asr1').onclick = () => { state.asr = 1; render('asr') };
  $('asr2').onclick = () => { state.asr = 2; render('asr') };
  $('dst').onchange = e => { state.dst = e.target.checked; drawYear(); saveHash() };
  $('ramadanIsha').onchange = e => { state.ramadanIsha = e.target.checked; render('isha') };
  $('safeRounding').onchange = e => { state.rounding = e.target.checked ? 'safe' : 'nearest'; render() };
  for (const [k, name] of PRAYERS) {
    const field = $('adjust-' + k);
    field.onchange = () => {
      // الحقل الفارغ يعني أن لا دقائق لهذا الموعد.
      const minutes = field.value.trim() ? field.valueAsNumber : 0;
      if (field.validity.badInput || !Number.isInteger(minutes) || Math.abs(minutes) > E.ADJUST_LIMIT) {
        field.value = state.adjust[k];
        $('inputNote').textContent = `دقائق ${name} عدد صحيح بين ${ltr('−' + E.ADJUST_LIMIT)} و${E.ADJUST_LIMIT}. أُعيدت القيمة السابقة.`;
        return;
      }
      $('inputNote').textContent = '';
      state.adjust[k] = minutes;
      render();
    };
  }
  $('adjustReset').onclick = () => {
    for (const [k] of PRAYERS) state.adjust[k] = 0;
    $('inputNote').textContent = '';
    render();
  };
  // دقائق اقترحتها مطابقة التقويم الرسمي لما ثبت فرقه من المواعيد.
  $('verifyApply').onclick = () => {
    Object.assign(state.adjust, PrayerVerify.suggested());
    $('inputNote').textContent = '';
    render();
  };
  const byHand = () => {
    Object.assign(state, { found: false, place: 'المكان المختار', cc: '' });
    placeChanged();
  };
  for (const [id, key, label] of [['lat', 'lat', 'خط العرض'], ['lng', 'lng', 'خط الطول'], ['fajrAngle', 'fajr', 'زاوية الفجر'], ['ishaAngle', 'isha', 'زاوية العشاء']]) {
    const field = $(id);
    field.onchange = () => {
      if (!Number.isFinite(field.valueAsNumber) || !field.validity.valid) {
        field.value = state[key];
        $('inputNote').textContent = `قيمة ${label} يجب أن تكون بين ${field.min} و${field.max}. أُعيدت القيمة السابقة.`;
        return;
      }
      $('inputNote').textContent = '';
      state[key] = field.valueAsNumber;
      if (id === key) byHand();
      else render(key === 'isha' ? 'isha' : 'angles');
    };
  }
  $('zone').onchange = e => { state.zone = e.target.value; byHand() };

  // البحث بالاسم: الخدمة تعيد الإحداثيات والمنطقة الزمنية ورمز البلد
  let asking = null, waiting = 0;
  const searchHint = $('findNote').textContent;
  const findNote = words => $('findNote').textContent = words;
  async function search(name) {
    resetSearch();
    name = name.trim();
    if (name.length < 2) return findNote('اكتب حرفين على الأقل للبحث.');
    const request = new AbortController();
    asking = request;
    findNote('جارٍ البحث…');
    try {
      const answer = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=ar&format=json&name=' + encodeURIComponent(name), { signal: request.signal });
      if (!answer.ok) throw new Error(answer.status);
      const all = (await answer.json()).results || [], list = all.filter(p => Math.abs(p.latitude) <= 66 && validZone(p.timezone));
      if (request !== asking) return;
      $('found').replaceChildren(...list.map(p => h('li', null, h('button', {
        type: 'button',
        onclick: () => {
          if (!usePlace(p.name, p.latitude, p.longitude, p.timezone, BY_COUNTRY[p.country_code] || 'mwl', p.country_code)) return;
          resetSearch(); $('q').value = '';
          findNote(`اختير «${p.name}». طريقة الحساب وُضعت بحسب البلد، ويمكن تغييرها من القائمة.`);
          placeChanged();
        },
      }, h('b', null, p.name), h('small', null, [p.admin2, p.admin1, p.country].filter((x, i, a) => x && x !== p.name && a.indexOf(x) === i).join('، ')),
        h('small', { class: 'ltr' }, `${p.latitude.toFixed(2)}°, ${p.longitude.toFixed(2)}°`)))));
      $('found').hidden = !list.length;
      findNote(list.length ? 'اختر المكان المقصود من النتائج.'
        : all.length ? 'الأماكن التي وُجدت قريبة من القطب، والحساب بالزوايا لا يصلح فيها.'
        : 'لم يُعثر على مكان بهذا الاسم. جرّب كتابته بالإنجليزية، أو اسم أقرب مدينة، أو اكتب الإحداثيات باليد من قائمة المدن.');
    } catch (e) {
      if (request !== asking || e.name === 'AbortError') return;
      $('found').hidden = true;
      findNote('تعذر البحث الآن. البحث بالاسم يحتاج اتصالًا بالإنترنت، وبدونه يمكن كتابة الإحداثيات باليد من قائمة المدن.');
    }
  }
  function resetSearch() {
    clearTimeout(waiting);
    asking?.abort();
    asking = null;
    $('found').replaceChildren();
    $('found').hidden = true;
    findNote(searchHint);
  }
  $('find').onsubmit = e => { e.preventDefault(); search($('q').value) };
  $('q').oninput = e => {
    resetSearch();
    if (e.target.value.trim().length >= 3) waiting = setTimeout(search, 450, e.target.value);
  };
  $('locate').onclick = () => {
    const fail = () => $('placeNote').textContent = 'تعذر معرفة الموقع من الجهاز. اكتب خط العرض وخط الطول باليد.';
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(p => {
      if (Math.abs(p.coords.latitude) > 66) return $('placeNote').textContent = 'هذا المكان قريب من القطب، والحساب بالزوايا لا يصلح فيه.';
      Object.assign(state, { city: 'other', place: 'موقعي', found: false, cc: '', lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4), zone: myZone });
      placeChanged();
    }, fail, { maximumAge: 6e5, timeout: 15000 });
  };
  const linkFocus = { annualLink: 'yearChart', effectLink: 'effectChart', compareLink: 'methodBase' };
  for (const link of document.querySelectorAll('main a[href^="#"]')) link.onclick = e => {
    e.preventDefault();
    PrayerNavigation.go(link.hash.slice(1), linkFocus[link.id]);
  };
  for (const [id] of factors) $(id + 'Key').onclick = e => {
    const button = e.currentTarget, on = button.getAttribute('aria-pressed') === 'true';
    if (on && document.querySelectorAll('.effects [aria-pressed=true]').length === 1) return;
    button.setAttribute('aria-pressed', !on);
    drawEffects();
  };
  for (const chart of [$('yearChart'), $('effectChart'), $('methodChart'), $('elevationChart'), $('airChart'), $('polarYear'), $('edgeChart'), $('zenithChart')]) chart.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); shift(e.key === 'ArrowLeft' ? -1 : 1);
  };
  // تُقاس الرسوم التي يعتمد عرضها على الأعمدة الداخلية بعد فتح المحاكيات.
  function redrawSimulators() {
    if (!$('simulators').open) return;
    PrayerCoordinates.redraw();
    PrayerLatitudes.redraw();
    PrayerAnalemma.redraw();
    drawShadow();
  }
  $('simulators').addEventListener('toggle', redrawSimulators);
  PrayerNavigation.onView(redrawSimulators);
  PrayerCharts.observeWidth(() => {
    redrawSimulators();
    PrayerElevation.redraw();
    PrayerRefraction.redraw();
    PrayerExtremes.redraw();
    PrayerZenith.redraw();
    PrayerCombined.redraw();
    drawYear(); drawEffects(); drawMethods(); drawAll(); drawRef(true); drawSun(); drawFast();
  });
  render();
})();
