// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// القبة السماوية: مسار الشمس فوق الأفق كما يراه ناظر من خارج القبة، والراصد في مركزها.
const PrayerDome = (() => {
  const E = PrayerEngine;
  const { PRAYERS, WINDS } = PrayerCatalog;
  const { $, h, s, clock, dayName, ltr, deg, hm } = PrayerUI;
  const { state, selectDate } = PrayerState;
  const { year, dayIndex } = PrayerCalculations;
  const scene = $('domeScene'), slider = $('domeTime'), turner = $('domeTurn'), tilter = $('domeTilt');
  const WIDTH = 560, CX = 280, CY = 205, R = 180, LOW = -20;
  // مسار الشمس في الاعتدالين واحد تقريبًا، فيكفي أحدهما.
  const references = [
    { event: 1, name: 'انقلاب يونيو', color: '#ff8f6b' },
    { event: 0, name: 'اعتدال مارس', color: '#4fc9a4' },
    { event: 3, name: 'انقلاب ديسمبر', color: '#7f9dff' },
  ];
  let origin, base, key = '', placeKey = '', time, turn = 130, tilt = 24, curves, frame;
  const toward = az => WINDS[Math.round(az / 45) % 8];

  // كل خمس دقائق نقطة. تدوير القبة يعيد الإسقاط وحده ولا يعيد حساب المسار.
  const curve = o => Array.from({ length: 289 }, (_, i) => E.sunAt(o, i / 12));
  const point = (alt, az, scale = 1) => {
    const p = E.domePoint(alt, az, turn, tilt);
    return [CX + R * scale * p.x, CY - R * scale * p.y];
  };
  const line = points => points.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('');
  // أجزاء المسار التي يتحقق فيها الشرط، وكل انقطاع يبدأ خطًا جديدًا.
  function trace(samples, keep) {
    let d = '', pen = false;
    for (const { alt, az } of samples) {
      if (!keep(alt)) { pen = false; continue }
      const [x, y] = point(alt, az);
      d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      pen = true;
    }
    return d;
  }
  const arc = (from, to, at) => line(Array.from({ length: 41 }, (_, i) => at(from + (to - from) * i / 40)));

  function render() {
    const flat = R * Math.sin(tilt * Math.PI / 180);
    const under = s('g', { opacity: .55 }), over = s('g');
    const text = ([x, y], word, cls = '', dy = 5) => s('text', { x: x.toFixed(1), y: (y + dy).toFixed(1), 'text-anchor': 'middle', class: cls }, word);
    const below = alt => alt < 0 && alt >= LOW, above = alt => alt >= 0;
    const days = [...references.map(r => ({ ...r, samples: curves[r.event], width: 1.8 })), { samples: curves.today, color: '#ffd76a', width: 3.4 }];
    for (const { samples, color, width } of days) {
      under.append(s('path', { d: trace(samples, below), fill: 'none', stroke: color, 'stroke-width': width - .6, 'stroke-dasharray': '3 5' }));
      over.append(s('path', { d: trace(samples, above), fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', opacity: width > 3 ? 1 : .8 }));
    }

    const grid = s('g', { fill: 'none', stroke: '#cfe0ff', 'stroke-width': 1, opacity: .3 });
    for (const alt of [30, 60]) grid.append(s('path', { d: arc(0, 360, az => point(alt, az)) }));
    for (const az of [90, 270]) grid.append(s('path', { d: arc(0, 90, alt => point(alt, az)) }));
    // خط الزوال من الشمال إلى الجنوب مارًّا بالسمت.
    const meridian = s('path', { d: arc(0, 180, a => a <= 90 ? point(a, 0) : point(180 - a, 180)), fill: 'none', stroke: '#fff', 'stroke-width': 1.4, 'stroke-dasharray': '6 5', opacity: .6 });
    const ground = s('ellipse', { cx: CX, cy: CY, rx: R, ry: flat.toFixed(1), fill: 'url(#domeGround)', stroke: '#e7efff', 'stroke-width': 1.6 });
    const glass = s('path', { d: `M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}A${R} ${flat.toFixed(1)} 0 0 1 ${CX - R} ${CY}Z`, fill: 'url(#domeSky)' });

    const names = s('g');
    for (const [word, az] of [['شمال', 0], ['شرق', 90], ['جنوب', 180], ['غرب', 270]]) {
      names.append(text(point(0, az, 1.1), word, 'wind'), s('path', { d: line([point(0, az, .96), point(0, az, 1.03)]), stroke: '#fff', 'stroke-width': 2 }));
    }
    const top = point(90, 0);
    names.append(s('circle', { cx: top[0], cy: top[1], r: 3, fill: '#fff' }), text(top, 'السمت', '', -9));

    const marks = s('g');
    for (const [k] of PRAYERS) {
      const t = base[k].time;
      if (!Number.isFinite(t)) continue;
      const { alt, az } = E.sunAt(origin, t);
      if (alt < LOW) continue;
      const [x, y] = point(alt, az);
      marks.append(s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 5, fill: `var(--${k})`, stroke: '#fff', 'stroke-width': 1.5 }));
    }

    // موضع الشمس الآن: زاويتاها على الأرض ثم إلى أعلى، والخط من الراصد إليها.
    const now = E.sunAt(origin, time), sun = s('g'), eye = [CX, CY];
    const foot = point(0, now.az), at = point(now.alt, now.az);
    if (now.alt >= 0) {
      sun.append(
        s('path', { d: line([eye, foot]), stroke: '#fff', 'stroke-width': 1.5, opacity: .7 }),
        s('path', { d: arc(0, now.alt, alt => point(alt, now.az)), fill: 'none', stroke: '#fff', 'stroke-width': 1.5, opacity: .7 }),
        s('path', { d: line([eye, at]), stroke: '#ffd76a', 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
        s('circle', { cx: at[0].toFixed(1), cy: at[1].toFixed(1), r: 22, fill: '#ffcb52', opacity: .22 }));
    }
    if (now.alt >= LOW) sun.append(s('circle', { cx: at[0].toFixed(1), cy: at[1].toFixed(1), r: 10, fill: now.alt >= 0 ? '#ffcf5c' : '#8d7a55', stroke: '#fff4cf', 'stroke-width': 2 }));
    const observer = s('path', { d: `M${CX} ${CY}v-13`, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' });

    $('domeDraw').replaceChildren(under, ground, glass, grid, meridian, names, over, marks, observer, sun);
    const where = now.alt >= 0 ? `على ارتفاع ${ltr(deg(now.alt, 1))}` : `تحت الأفق بمقدار ${ltr(deg(-now.alt, 1))}`;
    const reading = `الساعة ${clock(time)}: الشمس ${where} جهة ${toward(now.az)}، واتجاهها ${ltr(deg(now.az, 1))} من الشمال مع عقارب الساعة.`;
    $('domeRead').textContent = reading;
    scene.setAttribute('aria-label', `قبة سماوية ينظر إليها الناظر نحو ${toward(turn)}. ${reading}`);
    $('domeClock').textContent = clock(time);
    $('domeTurnValue').textContent = 'نحو ' + toward(turn);
    $('domeTiltValue').textContent = ltr(deg(tilt, 0));
    slider.value = Math.round(time * 60);
    slider.setAttribute('aria-valuetext', clock(time));
    turner.value = turn;
    turner.setAttribute('aria-valuetext', 'النظر نحو ' + toward(turn));
    tilter.value = tilt;
    for (const button of $('domePrayers').children) button.setAttribute('aria-pressed', Math.abs(base[button.dataset.dome].time - time) < 1 / 120);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }

  // اتجاه الشروق والغروب يُقاس من الشرق والغرب الحقيقيين، والموجب نحو الجنوب.
  const side = offset => Math.abs(offset) < .05 ? 'تمامًا' : `بميل ${ltr(deg(Math.abs(offset), 1))} نحو ${offset > 0 ? 'الجنوب' : 'الشمال'}`;
  function table(days, events) {
    const rows = [['اليوم المختار', dayIndex()], ...references.map(({ name, event }) => [name, events[event].index])];
    $('domeTable').tBodies[0].replaceChildren(...rows.map(([name, i], n) => {
      const { m, d, tz, t } = days[i], o = { ...origin, m, d, tz };
      const az = time => Number.isFinite(time) ? E.sunAt(o, time).az : NaN;
      const rise = az(t.sunrise), set = az(t.maghrib), length = t.maghrib - t.sunrise;
      const cell = angle => Number.isFinite(angle) ? [ltr(deg(angle, 1)), h('small', null, toward(angle))] : ['—'];
      return h('tr', { class: n ? '' : 'on', onclick: () => selectDate({ y: state.y, m, d }) },
        h('th', { scope: 'row' }, name, h('small', null, dayName(m, d))), h('td', null, ...cell(rise)),
        h('td', null, ltr(deg(E.sunAt(o, t.dhuhr).alt, 1))), h('td', null, ...cell(set)), h('td', null, hm(length)));
    }));
  }

  function draw(o, today) {
    origin = o;
    base = today;
    const { days } = year(), events = E.seasonEvents(state.y, state.zone);
    // تعود الساعة إلى العصر عند تغيّر اليوم أو المكان، ويعود اتجاه النظر عند تغيّر المكان.
    // ننظر من جانب جهة الظهر، فتتباعد مسارات الفصول في الرسم.
    const place = [o.lat, o.lng].join(), now = [place, o.y, o.m, o.d, o.tz, o.asr].join();
    if (place !== placeKey) turn = o.lat < 0 ? 50 : 130;
    if (now !== key) time = [today.asr.time, today.dhuhr.time].find(Number.isFinite);
    placeKey = place;
    key = now;
    curves = { today: curve(o) };
    for (const { event } of references) {
      const { m, d, tz } = days[events[event].index];
      curves[event] = curve({ ...o, m, d, tz });
    }
    const times = PRAYERS.map(([k]) => today[k].time).filter(Number.isFinite);
    slider.min = Math.floor(Math.min(0, ...times)) * 60;
    slider.max = Math.ceil(Math.max(24, ...times)) * 60;
    for (const button of $('domePrayers').children) button.disabled = !Number.isFinite(today[button.dataset.dome].time);
    $('domeTitle').textContent = `القبة السماوية فوق ${state.place}`;
    $('domeIntro').textContent = `${dayName(o.m, o.d)} ${o.y}. الراصد في مركز القبة والدائرة أفقه. الخط الذهبي السميك مسار الشمس اليوم، والخطوط الأخرى مسارها في الاعتدال والانقلابين. اسحب القبة لتدويرها.`;
    table(days, events);
    const rise = today.sunrise.time, set = today.maghrib.time, noon = E.sunAt(o, today.dhuhr.time);
    $('domeStory').textContent = Number.isFinite(rise) && Number.isFinite(set)
      ? `تشرق الشمس اليوم من الشرق ${side(E.sunAt(o, rise).az - 90)}، وتغرب في الغرب ${side(270 - E.sunAt(o, set).az)}. تبلغ أعلى ارتفاع ${ltr(deg(noon.alt, 1))} جهة ${toward(noon.az)} وقت الظهر، ومدة بقائها فوق الأفق ${hm(set - rise)}.`
      : noon.alt > 0 ? 'لا تغرب الشمس هنا في هذا اليوم، فمسارها كله فوق دائرة الأفق.'
      : 'لا تشرق الشمس هنا في هذا اليوم، فمسارها كله تحت دائرة الأفق.';
    render();
  }

  const view = (nextTurn, nextTilt = tilt) => {
    turn = (Math.round(nextTurn) % 360 + 360) % 360;
    tilt = Math.max(5, Math.min(65, Math.round(nextTilt)));
    refresh();
  };
  slider.oninput = () => { time = slider.valueAsNumber / 60; refresh() };
  turner.oninput = () => view(turner.valueAsNumber);
  tilter.oninput = () => view(turn, tilter.valueAsNumber);
  $('domePrayers').append(...PRAYERS.map(([k, name]) => h('button', { type: 'button', 'data-dome': k, onclick: () => { time = base[k].time; refresh() } }, name)));
  scene.onkeydown = e => {
    const step = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (!step) return;
    e.preventDefault();
    view(turn + step[0], tilt + step[1]);
  };
  // السحب أفقيًا يدوّر القبة مع الإصبع. الحركة الرأسية باللمس تبقى لتمرير الصفحة، وبالفأرة تغيّر زاوية النظر.
  let grab;
  scene.onpointerdown = e => {
    grab = { x: e.clientX, y: e.clientY, turn, tilt };
    scene.setPointerCapture(e.pointerId);
  };
  scene.onpointermove = e => {
    if (!grab) return;
    const scale = WIDTH / scene.getBoundingClientRect().width;
    view(grab.turn - (e.clientX - grab.x) * scale * .35, e.pointerType === 'touch' ? tilt : grab.tilt + (e.clientY - grab.y) * scale * .25);
  };
  scene.onpointerup = scene.onpointercancel = () => { grab = null };
  return { draw };
})();
