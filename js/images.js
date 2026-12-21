// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

(() => {
  const { $, h, s, iso, ltr } = PrayerUI;
  const { state } = PrayerState;
  const { download } = PrayerExports;
  const status = h('div', { id: 'imageStatus', role: 'status' });
  document.body.append(status);
  const labels = {
    fastChart: 'ساعات الصيام', methodChart: 'فروق طرق الحساب', yearChart: 'المنحنى السنوي',
    effectChart: 'التغيّر اليومي', allChart: 'المواقيت السنوية', edgeChart: 'أطراف الشروق والغروب', sunChart: 'مسار الشمس',
    twSky: 'الشفق', shadowScene: 'الظل من الجانب', shadowPlan: 'الظل من أعلى',
    geoLatChart: 'أثر خط العرض', geoLngChart: 'أثر خط الطول', horizonScene: 'انخفاض الأفق',
    elevationChart: 'أثر الارتفاع', polarSun: 'الشمس في العروض العالية', polarYear: 'توفر المواعيد',
    airScene: 'انكسار الضوء عند الأفق', airChart: 'أثر الانكسار الجوي',
    orbit: 'حركة الأرض والفصول', anaPlot: 'الأنالِمّا', gapChart: 'فرق المدن', compass: 'القبلة',
    domeScene: 'القبة السماوية', zenithScene: 'ظل الظهر', zenithChart: 'بُعد الشمس عن السمت', mixChart: 'أثر المتغيرات معًا', worldChart: 'خريطة العالم',
  };
  const attributes = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap',
    'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'opacity', 'visibility', 'stop-color', 'stop-opacity'];
  const textStyles = ['font-size', 'font-family', 'font-weight', 'direction', 'text-anchor', 'paint-order'];

  // ننسخ النتيجة المرئية دون الاعتماد على ملف CSS أو مسار الصفحة المحلية.
  function standalone(svg) {
    const clone = svg.cloneNode(true), rootStyle = getComputedStyle(svg);
    const originals = [svg, ...svg.querySelectorAll('*')];
    [clone, ...clone.querySelectorAll('*')].forEach((node, i) => {
      const style = getComputedStyle(originals[i]);
      node.removeAttribute('style');
      if (node.classList.contains('cross') && node.tagName === 'line' && node.hasAttribute('visibility')) {
        node.remove();
        return;
      }
      for (const key of attributes) {
        const value = style.getPropertyValue(key);
        if (value && (node.hasAttribute(key) || value !== rootStyle.getPropertyValue(key))) {
          node.setAttribute(key, value.replace(/url\([^)]*#([^")]+)"?\)/g, 'url(#$1)'));
        }
      }
      if (node.tagName === 'text') for (const key of textStyles) node.setAttribute(key, style.getPropertyValue(key));
    });
    clone.removeAttribute('aria-hidden');
    return clone;
  }

  function legend(id) {
    const selectors = {
      effectChart: '.effects button[aria-pressed=true] span',
      methodChart: $('methodKeys').querySelector('button[value=""][aria-pressed=true]')
        ? '#methodKeys button:not([value=""])' : '#methodKeys button[aria-pressed=true]',
      elevationChart: '#heightYear + .keys li', polarYear: '#polarYearTitle + .keys li', polarSun: '#polarKey li',
      airChart: '#airYear + .keys li', edgeChart: '#edgeKeys li',
      domeScene: '#domeKeys li', worldChart: '#worldKeys li',
    };
    if (!selectors[id]) return [];
    return [...document.querySelectorAll(selectors[id])].map(node => {
      const mark = node.querySelector('i');
      const color = mark ? getComputedStyle(mark).getPropertyValue('--c').trim() : '';
      return [node.textContent.trim(), color];
    });
  }

  function imageSVG(id, label) {
    const host = $(id), svg = host.matches('svg') ? host : host.querySelector('svg');
    const { width, height } = svg.viewBox.baseVal;
    const W = Math.max(460, width), H = height * W / width;
    const style = getComputedStyle(host), ink = style.getPropertyValue('--ink');
    const output = s('svg', { width: W, role: 'img', direction: 'rtl', 'font-family': 'Segoe UI, Tahoma, sans-serif' });
    const bg = s('rect', { width: '100%', height: '100%', fill: style.getPropertyValue('--surface') });
    output.append(s('title', null, label), bg);
    const caption = (y, str, size) => {
      const text = s('text', { x: W - 14, y, fill: ink, 'font-size': size, 'text-anchor': 'start' }, str);
      if (str.length * size * .6 > W - 28) {
        text.setAttribute('textLength', W - 28);
        text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      output.append(text);
    };
    caption(24, label, 17);
    const date = id === 'anaPlot' ? $('anaDate').textContent : iso(state);
    caption(46, `${state.place} · ${date} · ${PrayerCalculations.params().name}${state.elevation ? ` · ارتفاع ${state.elevation} م` : ''}`, 14);
    let top = 58, offset = 12;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '14px Segoe UI, Tahoma, sans-serif';
    const keys = legend(id);
    for (const [key, color] of keys) {
      const size = measure.measureText(key).width + 36;
      if (offset + size > W) { top += 23; offset = 12 }
      if (color) output.append(s('circle', { cx: W - offset - 5, cy: top + 8, r: 5, fill: color }));
      output.append(s('text', { x: W - offset - 16, y: top + 13, fill: ink, 'font-size': 14 }, key));
      offset += size;
    }
    if (keys.length) top += 25;
    const plot = standalone(svg);
    plot.setAttribute('y', top);
    plot.setAttribute('width', W);
    plot.setAttribute('height', H);
    if (id === 'anaPlot' || id === 'polarSun') plot.prepend(s('rect', { width, height, fill: '#101f43' }));
    output.append(plot);
    output.setAttribute('height', Math.ceil(top + H));
    output.setAttribute('viewBox', `0 0 ${W} ${Math.ceil(top + H)}`);
    return new Blob([new XMLSerializer().serializeToString(output)], { type: 'image/svg+xml;charset=utf-8' });
  }

  async function png(blob) {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (blob) {
      const img = new Image(), url = URL.createObjectURL(blob);
      try {
        img.src = url;
        await img.decode();
        canvas.width = img.naturalWidth * 2;
        canvas.height = img.naturalHeight * 2;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      } finally { URL.revokeObjectURL(url) }
    } else {
      const source = $('orbit');
      canvas.width = source.width;
      canvas.height = source.height;
      ctx.drawImage(source, 0, 0);
      ctx.font = 'bold 30px Segoe UI, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      document.querySelectorAll('.orbitScene span').forEach((el, i) => {
        ctx.fillStyle = getComputedStyle(el).color;
        ctx.fillText(el.textContent, i < 2 ? 108 : canvas.width - 108, i === 0 || i === 3 ? 66 : canvas.height - 55);
      });
      ctx.fillStyle = '#fff';
      ctx.fillText($('seasonDate').textContent, canvas.width / 2, 54);
    }
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  async function save(id, type) {
    status.textContent = '';
    try {
      const titleId = { yearChart: 'yearTitle', effectChart: 'effectTitle', methodChart: 'methodChartTitle',
        gapChart: 'gapTitle', elevationChart: 'heightYear', airChart: 'airYear', polarYear: 'polarYearTitle', edgeChart: 'edgeChartTitle',
        zenithChart: 'zenithChartTitle', mixChart: 'mixChartTitle' }[id];
      const subtitle = { twSky: $('twClock').textContent, shadowScene: $('simClock').textContent,
        shadowPlan: $('simClock').textContent, horizonScene: $('heightInput').value + ' م', airScene: $('airConditions').textContent,
        polarSun: $('polarLat').value + '°', gapChart: PrayerCalculations.refCity().name,
        geoLatChart: $('geoLatRead').textContent, geoLngChart: $('geoLngRead').textContent,
        domeScene: $('domeClock').textContent, zenithScene: ltr($('zenithLat').value + '°'), worldChart: $('worldUtc').textContent }[id];
      const label = [titleId ? $(titleId).textContent : labels[id], subtitle].filter(Boolean).join(' · ');
      const svg = id === 'orbit' ? null : imageSVG(id, label);
      const date = id === 'orbit' ? $('seasonDate').textContent : id === 'anaPlot' ? $('anaDate').textContent : iso(state);
      const filename = `${labels[id]} - ${state.place} - ${date}.${type}`;
      download(type === 'svg' ? svg : await png(svg), filename);
    } catch {
      status.textContent = 'تعذّر حفظ الرسم. أعد المحاولة بعد فتح القسم.';
      setTimeout(() => { status.textContent = '' }, 5000);
    }
  }

  for (const [id, name] of Object.entries(labels)) {
    const target = $(id), formats = id === 'orbit' ? ['png'] : ['png', 'svg'];
    const tools = h('div', { class: 'fileTools', role: 'group', 'aria-label': 'حفظ ' + name },
      h('span', null, 'حفظ الرسم'), ...formats.map(type => h('button',
        { type: 'button', 'data-image': id, 'data-format': type, onclick: () => save(id, type) }, type.toUpperCase())));
    if (id === 'twSky') $('twPhase').after(tools);
    else if (id === 'orbit' || id === 'anaPlot') target.closest('section').querySelector('.seasonScrub').after(tools);
    else if (target.closest('.geoAxis')) target.parentElement.append(tools);
    else target.after(tools);
  }
})();
