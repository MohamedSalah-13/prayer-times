// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// خريطة العالم عند لحظة واحدة: أي فترة من اليوم تعيشها كل بقعة، بحسب موقع الشمس وطريقة الحساب المختارة.
const PrayerWorldMap = (() => {
  const E = PrayerEngine;
  const { CITIES, PRAYERS, WINDS } = PrayerCatalog;
  const { $, h, s, clock, dayName, ltr, deg } = PrayerUI;
  const { state } = PrayerState;
  const { params, hijriOn, offset, offsetOf } = PrayerCalculations;
  const W = 1080, TOP = 78, LOW = -60, SCALE = W / 360, H = (TOP - LOW) * SCALE;
  const svg = $('worldChart'), slider = $('worldTime');
  // اسم كل فترة كما تظهر في المفتاح. الشروق هنا فترة ما بين الشروق والزوال.
  const PERIODS = [['fajr', 'وقت الفجر'], ['sunrise', 'من الشروق إلى الزوال'], ['dhuhr', 'وقت الظهر'], ['asr', 'وقت العصر'], ['maghrib', 'وقت المغرب'], ['isha', 'العشاء والليل']];
  const PERIOD = Object.fromEntries(PERIODS);
  const x = lng => (lng + 180) * SCALE, y = lat => (TOP - lat) * SCALE;
  const wrap = lng => ((lng + 180) % 360 + 360) % 360 - 180;
  let origin, placeKey = '', time, chosen = false, spot, bands = {}, sunMark, spotMark, cityMarks, frame;

  // اليابسة والشبكة والمدن ثابتة. لا يُعاد عند تحريك الساعة إلا رسم الفترات وعلامة الشمس.
  function build() {
    const shape = points => points.reduce((d, v, i) => d + (i % 2 ? ' ' + y(v).toFixed(1) : (i ? 'L' : 'M') + x(v).toFixed(1)), '') + 'Z';
    const clip = s('clipPath', { id: 'worldClip' });
    clip.append(s('rect', { width: W, height: H }));
    const map = s('g', { 'clip-path': 'url(#worldClip)' });
    for (const [key] of PERIODS) map.append(bands[key] = s('path', { class: 'band-' + key }));
    map.append(s('path', { class: 'land', d: PrayerLand.coasts.map(shape).join('') + PrayerLand.lakes.map(shape).join(''), 'fill-rule': 'evenodd' }));
    for (let lng = -150; lng < 180; lng += 30) map.append(s('line', { class: 'mesh', x1: x(lng), x2: x(lng), y1: 0, y2: H }));
    for (const lat of [60, 30, 0, -30]) map.append(s('line', { class: 'mesh', x1: 0, x2: W, y1: y(lat), y2: y(lat) }));
    for (const lat of [23.44, -23.44]) map.append(s('line', { class: 'tropic', x1: 0, x2: W, y1: y(lat), y2: y(lat) }));
    for (const [lat, word] of [[23.44, 'مدار السرطان'], [0, 'خط الاستواء'], [-23.44, 'مدار الجدي']]) map.append(s('text', { x: 8, y: y(lat) - 5 }, word));
    cityMarks = s('g');
    for (const c of CITIES) cityMarks.append(s('circle', { class: 'city', cx: x(c.lng).toFixed(1), cy: y(c.lat).toFixed(1), r: 3 }));
    // تكبّر الشاشة الضيقة العلامتين من الداخل، ويبقى الموضع للعنصر الخارجي.
    const mark = (...shapes) => {
      const place = s('g'), inner = s('g', { class: 'mark' });
      inner.append(...shapes);
      place.append(inner);
      return place;
    };
    sunMark = mark(s('circle', { r: 20, fill: '#ffcb52', opacity: .35 }), s('circle', { r: 9, fill: '#ffcf5c', stroke: '#7a4b00', 'stroke-width': 2 }));
    spotMark = mark(s('circle', { r: 12, fill: 'none', stroke: '#fff', 'stroke-width': 5 }), s('circle', { r: 12, fill: 'none', stroke: '#c4123b', 'stroke-width': 2.5 }), s('circle', { r: 3.5, fill: '#c4123b' }));
    map.append(cityMarks, sunMark, spotMark);
    svg.append(clip, map);
  }

  // بالدقيقة الكاملة كساعة الحائط، فتتفق الساعات المعروضة لكل مدينة.
  const nowHere = () => Math.floor(E.localNow(state.zone, Date.now()).hours * 60) / 60;
  const instant = () => Date.UTC(origin.y, origin.m - 1, origin.d) + (time - origin.tz) * 36e5;
  const asRule = date => {
    const p = params();
    // في ليالي رمضان يطول فاصل العشاء في الطريقة التي تعتمده، بحسب تاريخ الصفحة.
    return { ...p, ishaMin: p.ramadanMin && hijriOn(date.y, date.m, date.d + 1)?.m === 9 ? p.ramadanMin : p.ishaMin };
  };

  function paint(sub, rule) {
    const parts = Object.fromEntries(PERIODS.map(([key]) => [key, '']));
    const step = 1.5;
    for (let lat = LOW; lat < TOP; lat += step) {
      for (const { from, to, kind } of E.periodRuns(lat + step / 2, sub.lat, rule, state.asr)) {
        // زاوية الساعة هي بُعد خط الطول عن خط زوال الشمس، وقد يلتف الامتداد حول خط 180.
        const start = wrap(sub.lng + from), width = to - from, py = y(lat + step).toFixed(2), rows = step * SCALE + .4;
        const rect = (a, b) => `M${x(a).toFixed(1)} ${py}H${x(b).toFixed(1)}v${rows}H${x(a).toFixed(1)}Z`;
        parts[kind] += start + width <= 180 ? rect(start, start + width) : rect(start, 180) + rect(-180, start + width - 360);
      }
    }
    for (const [key] of PERIODS) bands[key].setAttribute('d', parts[key]);
  }

  function nearest({ lat, lng }) {
    return CITIES.map(city => ({ city, km: E.arcDistance(lat, lng, city.lat, city.lng) })).reduce((a, b) => b.km < a.km ? b : a);
  }

  // قراءة النقطة المختارة. مواقيتها بالوقت الشمسي المتوسط لخط طولها، فلا نحتاج منطقتها الزمنية.
  function read(sub, rule) {
    const { lat, lng } = spot, H = wrap(lng - sub.lng), kind = E.sunPeriod(lat, sub.lat, H, rule, state.asr);
    const solar = lng / 15, local = new Date(instant() + solar * 36e5);
    const o = { y: local.getUTCFullYear(), m: local.getUTCMonth() + 1, d: local.getUTCDate(), lat, lng, tz: solar, asr: state.asr };
    const hours = local.getUTCHours() + local.getUTCMinutes() / 60 + local.getUTCSeconds() / 3600;
    const { alt, az } = E.sunAt(o, hours), { city, km } = nearest(spot), here = km < 1;
    $('worldSpot').textContent = here ? city.name : spot.place ? state.place : `${ltr(deg(Math.abs(lat), 1))} ${lat < 0 ? 'جنوبًا' : 'شمالًا'}، ${ltr(deg(Math.abs(lng), 1))} ${lng < 0 ? 'غربًا' : 'شرقًا'}`;
    // الإحداثيات لا تدخل الملفات المحفوظة إلا باختيار المستخدم.
    $('worldSpot').toggleAttribute('data-coords', !here && !spot.place);
    $('worldPeriod').textContent = PERIOD[kind];
    $('worldPeriod').style.setProperty('--c', `var(--map-${kind})`);
    $('worldSun').textContent = alt >= 0 ? `الشمس على ارتفاع ${ltr(deg(alt, 1))} جهة ${WINDS[Math.round(az / 45) % 8]}.` : `الشمس تحت الأفق بمقدار ${ltr(deg(-alt, 1))}.`;
    $('worldNear').textContent = here ? '' : `أقرب مدينة معروفة: ${city.name}، على بُعد ${Math.round(km).toLocaleString('en-US')} كم.`;
    const zone = offsetOf(city.zone, o.y, o.m, o.d), cityNow = new Date(instant() + zone * 36e5);
    $('worldCityClock').textContent = `الساعة حينها في ${city.name} ${clock(cityNow.getUTCHours() + cityNow.getUTCMinutes() / 60)}.`;
    $('worldApply').textContent = `اعرض مواقيت ${city.name}`;
    $('worldApply').disabled = state.city === city.id;
    $('worldApply').dataset.city = city.id;
    // ارتفاع المكان يخصّه وحده، وبقية النقاط عند سطح البحر.
    const times = E.compute({ ...o, ...params(), elevation: spot.place ? state.elevation : 0 });
    $('worldFar').hidden = PRAYERS.every(([k]) => Number.isFinite(times[k].time));
    $('worldTable').tBodies[0].replaceChildren(...PRAYERS.map(([k, name]) => h('tr', { class: k === kind ? 'on' : '' }, h('th', { scope: 'row' }, h('i', { class: 'key', style: `--c:var(--map-${k})` }), name), h('td', null, clock(times[k].time)))));
    spotMark.setAttribute('transform', `translate(${x(lng).toFixed(1)} ${y(Math.max(LOW, Math.min(TOP, lat))).toFixed(1)})`);
    return kind;
  }

  function render() {
    const at = instant(), sub = E.subsolar(at), rule = asRule(origin), utc = new Date(at);
    paint(sub, rule);
    sunMark.setAttribute('transform', `translate(${x(sub.lng).toFixed(1)} ${y(sub.lat).toFixed(1)})`);
    const kind = read(sub, rule);
    $('worldClock').textContent = clock(time);
    $('worldUtc').textContent = `${dayName(origin.m, origin.d)} بتوقيت ${state.place} · ${ltr(`${String(utc.getUTCHours()).padStart(2, '0')}:${String(utc.getUTCMinutes()).padStart(2, '0')} UTC`)}`;
    slider.value = Math.round(time * 60);
    slider.setAttribute('aria-valuetext', clock(time));
    svg.setAttribute('aria-label', `خريطة العالم الساعة ${clock(time)} بتوقيت ${state.place}. الشمس عمودية على خط عرض ${sub.lat.toFixed(1)} وخط طول ${sub.lng.toFixed(1)}. النقطة المختارة في ${PERIOD[kind]}.`);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }

  function draw(o) {
    origin = o;
    const place = [o.lat, o.lng].join();
    if (place !== placeKey) spot = { lat: o.lat, lng: o.lng, place: true };
    // تتبع الخريطة ساعة المكان حتى يختار المستخدم ساعة أخرى.
    if (!chosen) time = nowHere();
    placeKey = place;
    $('worldIntro').textContent = `لحظة واحدة في كل العالم: كل لون فترة من اليوم بطريقة ${params().name}. حرّك الساعة لترى الفترات تنتقل غربًا، واضغط أي نقطة لقراءتها.`;
    $('worldNote').textContent = params().ishaMin ? `العشاء في هذه الطريقة بعد المغرب بـ${asRule(o).ishaMin} دقيقة، فعرض شريط المغرب ثابت.` : '';
    render();
  }

  function pick(lat, lng) {
    spot = { lat: Math.max(LOW, Math.min(TOP, lat)), lng: wrap(lng) };
    const { city, km } = nearest(spot);
    // الضغط بجوار مدينة يختار المدينة نفسها.
    if (km < 180) spot = { lat: city.lat, lng: city.lng };
    refresh();
  }
  svg.addEventListener('click', e => {
    const box = svg.getBoundingClientRect();
    pick(TOP - (e.clientY - box.top) / box.height * (TOP - LOW), (e.clientX - box.left) / box.width * 360 - 180);
  });
  svg.onkeydown = e => {
    const step = { ArrowLeft: [0, -5], ArrowRight: [0, 5], ArrowUp: [5, 0], ArrowDown: [-5, 0] }[e.key];
    if (!step) return;
    e.preventDefault();
    spot = { lat: Math.max(LOW, Math.min(TOP, spot.lat + step[0])), lng: wrap(spot.lng + step[1]) };
    refresh();
  };
  slider.oninput = () => { time = slider.valueAsNumber / 60; chosen = true; refresh() };
  $('worldNow').onclick = () => { time = nowHere(); chosen = false; refresh() };
  $('worldHome').onclick = () => { spot = { lat: origin.lat, lng: origin.lng, place: true }; refresh() };
  $('worldKeys').append(...PERIODS.map(([key, name]) => h('li', null, h('i', { style: `--c:var(--map-${key})` }), name)));
  build();
  return { draw };
})();
