// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

const PrayerQibla = (() => {
  const E = PrayerEngine;
  const { WINDS } = PrayerCatalog;
  const { $, h, s, clock, dayName, ltr, deg, signed } = PrayerUI;
  const { state } = PrayerState;
  const { year, offset, at } = PrayerCalculations;

  // ---------- اتجاه القبلة ----------

  // اللحظتان في السنة اللتان تتعامد فيهما الشمس على الكعبة: ميلها يساوي خط عرض مكة وقت زوالها هناك
  let cachedYear, crossings;
  function overKaaba(y, days) {
    if (cachedYear === y) return crossings;
    const K = E.KAABA, at = days.map(({ m, d }) => {
      let ut = 12 - K.lng / 15, decl = 0;
      for (let k = 0; k < 3; k++) { const p = E.sun(E.julian(y, m, d) + ut / 24); ut = 12 - K.lng / 15 - p.eqt; decl = p.decl }
      return { m, d, ut, miss: Math.abs(decl - K.lat) };
    });
    cachedYear = y;
    crossings = at.filter((a, j) => a.miss < .2 && a.miss <= (at[j - 1] || a).miss && a.miss <= (at[j + 1] || a).miss);
    return crossings;
  }
  function drawQibla() {
    const q = E.qibla(state.lat, state.lng), near = q.distance < 2, { days } = year(), tz = offset(state.y, state.m, state.d);
    $('qiblaTitle').textContent = `اتجاه القبلة من ${state.place}`;
    $('qiblaBox').hidden = $('qiblaSunBox').hidden = near;
    if (near) { $('qiblaSub').textContent = 'هذا المكان عند الكعبة نفسها تقريبًا، فالقبلة هي النظر إليها.'; return }
    $('qiblaSub').textContent = `${ltr(q.bearing.toFixed(1) + '°')} من الشمال الحقيقي مع عقارب الساعة، أي نحو ${WINDS[Math.round(q.bearing / 45) % 8]}. المسافة إلى الكعبة ${Math.round(q.distance).toLocaleString('en-US')} كم.`;

    const c = 120, r = 92, svg = s('svg', { viewBox: '0 0 240 240', 'aria-hidden': 'true' });
    svg.append(s('circle', { class: 'ring', cx: c, cy: c, r }));
    for (let a = 0; a < 360; a += 15) {
      const len = a % 90 ? (a % 45 ? 5 : 9) : 13, rad = a * Math.PI / 180;
      svg.append(s('line', { class: 'tick', x1: c + (r - len) * Math.sin(rad), y1: c - (r - len) * Math.cos(rad), x2: c + r * Math.sin(rad), y2: c - r * Math.cos(rad) }));
    }
    for (const [word, px, py] of [['شمال', c, 18], ['جنوب', c, 234], ['شرق', 224, c + 5], ['غرب', 16, c + 5]]) svg.append(s('text', { x: px, y: py, 'text-anchor': 'middle' }, word));
    const arrow = s('g', { transform: `rotate(${q.bearing.toFixed(2)} ${c} ${c})` });
    arrow.append(s('line', { class: 'arrow', x1: c, y1: c, x2: c, y2: c - r + 24 }), s('path', { d: `M${c - 9} ${c - r + 28}L${c} ${c - r + 10}L${c + 9} ${c - r + 28}Z`, fill: 'var(--bar)' }),
      s('rect', { x: c - 7, y: c - r - 6, width: 14, height: 14, rx: 2, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 2 }));
    svg.append(arrow, s('circle', { cx: c, cy: c, r: 5, fill: 'var(--bar)' }));
    $('compass').replaceChildren(svg);
    $('compass').setAttribute('aria-label', `بوصلة: سهم القبلة عند ${q.bearing.toFixed(1)} درجة من الشمال، والمربع عند رأس السهم هو الكعبة.`);

    const li = (words, code) => h('li', null, words, code ? h('code', null, code) : null), K = E.KAABA;
    $('qiblaSteps').replaceChildren(
      li('إحداثيات المكان، ثم إحداثيات الكعبة وعلامتها K.', `φ = ${deg(state.lat, 4)}    L = ${deg(state.lng, 4)}    φK = ${deg(K.lat, 4)}    LK = ${deg(K.lng, 4)}`),
      li('فرق خطي الطول بين الكعبة والمكان.', `ΔL = LK − L = ${deg(q.dLng, 4)}`),
      li('أقصر طريق على سطح الكرة قوس من دائرة عظمى، وزاوية بدايته من الشمال هي اتجاه القبلة.',
        `tan q = sin ΔL / (cos φ · tan φK − sin φ · cos ΔL) = ${signed(q.top)} / ${signed(q.bottom)}\nq = ${q.bearing.toFixed(2)}°`),
      li('البوصلة تشير إلى الشمال المغناطيسي، وهو يبعد عن الشمال الحقيقي بضع درجات تختلف من مكان لآخر، فتُصحَّح قراءتها بمقدار الانحراف المغناطيسي للمكان.'));

    // بالشمس: لحظات اليوم المختار، ثم يوما التعامد على الكعبة
    const o = { y: state.y, m: state.m, d: state.d, lat: state.lat, lng: state.lng, tz }, t = at(state.y, state.m, state.d, tz), items = [];
    if (isFinite(t.sunrise.time) && isFinite(t.maghrib.time)) {
      for (const a of E.alignments(o, q.bearing, t.sunrise.time + .25, t.maghrib.time - .25)) {
        items.push(h('li', null, `يوم ${dayName(state.m, state.d)} الساعة ${clock(a.time)}: ` + (a.shadow
          ? 'الشمس في عكس اتجاه القبلة تمامًا، فظل أي عمود قائم يشير إلى القبلة.' : 'الشمس في اتجاه القبلة تمامًا، فمن استقبلها استقبل القبلة.')));
      }
    }
    if (!items.length) items.push(h('li', null, `يوم ${dayName(state.m, state.d)} لا تمر الشمس باتجاه القبلة ولا بعكسه وهي مرتفعة فوق الأفق هنا. جرّب يومًا آخر.`));
    for (const k of overKaaba(state.y, days)) {
      const here = new Date(Date.UTC(state.y, k.m - 1, k.d) + (k.ut + offset(state.y, k.m, k.d)) * 36e5);
      const p = { y: here.getUTCFullYear(), m: here.getUTCMonth() + 1, d: here.getUTCDate(), lat: state.lat, lng: state.lng, tz: offset(state.y, k.m, k.d) };
      const hours = here.getUTCHours() + here.getUTCMinutes() / 60 + here.getUTCSeconds() / 3600, up = E.sunAt(p, hours).alt;
      items.push(h('li', null, `يوم ${dayName(p.m, p.d)} الساعة ${clock(hours)} بتوقيت ${state.place}: تتعامد الشمس على الكعبة، `
        + (up > 3 ? 'فاتجاه الشمس من أي مكان يراها هو اتجاه القبلة، وظل العمود القائم يشير إلى عكسها.' : 'لكنها تكون تحت الأفق هنا فلا يُستفاد منها.')));
    }
    $('qiblaSun').replaceChildren(...items);
  }

  return { drawQibla };
})();
