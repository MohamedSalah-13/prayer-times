// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';

// إسقاط متعامد لمدار دائري تقريبي. زاوية النظر تختصر المحور الرأسي للمدار.
const PrayerOrbit = (() => {
  const canvas = document.getElementById('orbit'), ctx = canvas.getContext('2d');
  const rad = Math.PI / 180, tau = 2 * Math.PI;
  const depth = .55, front = Math.sqrt(1 - depth * depth);
  const rx = 204, ry = rx * depth, r = 38, size = 4 * r;
  const layer = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c.getContext('2d');
  };
  const sky = layer(canvas.width, canvas.height), globe = layer(size, size);
  const pixels = globe.createImageData(size, size);
  function dot(c, x, y, radius, color) {
    c.beginPath(); c.arc(x, y, radius, 0, tau); c.fillStyle = color; c.fill();
  }
  function glow(c, x, y, radius, stops) {
    const fill = c.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of stops) fill.addColorStop(offset, color);
    dot(c, x, y, radius, fill);
  }

  // خلفية ثابتة طوال التشغيل. الألوان تتبع ترتيب فصول نصف الكرة المختار.
  function prepare(colors) {
    sky.setTransform(2, 0, 0, 2, 620, 400);
    sky.fillStyle = '#08132e'; sky.fillRect(-310, -200, 620, 400);
    glow(sky, -115, 90, 370, [[0, '#1c4078'], [1, '#09182f00']]);
    for (let i = 0; i < 190; i++) {
      dot(sky, 307 * Math.sin(i * 73), 197 * Math.sin(i * 31.7), .4 + i % 7 / 10, i % 6 ? '#cadcff60' : '#edfaffba');
    }
    for (let i = 0; i < 4; i++) {
      const a = -(i + 1) * Math.PI / 2;
      sky.strokeStyle = colors[i]; sky.lineWidth = 2;
      sky.beginPath(); sky.ellipse(0, 0, rx, ry, 0, a, a - Math.PI / 2, true); sky.stroke();
      dot(sky, rx * Math.cos(a), ry * Math.sin(a), 5, '#0c1c3b');
      dot(sky, rx * Math.cos(a), ry * Math.sin(a), 3.5, '#fff');
      const mid = a - Math.PI / 4;
      sky.save();
      sky.translate(rx * Math.cos(mid), ry * Math.sin(mid));
      sky.rotate(Math.atan2(-ry * Math.cos(mid), rx * Math.sin(mid)));
      sky.fillStyle = colors[i]; sky.beginPath();
      sky.moveTo(8, 0); sky.lineTo(-5, -5); sky.lineTo(-5, 5); sky.fill();
      sky.restore();
    }
    glow(sky, 0, 0, 101, [[0, '#ffcc4b'], [.36, '#ff9e32ae'], [.62, '#ff7c202d'], [1, '#ff801000']]);
    glow(sky, 0, 0, 36, [[0, '#ffffde'], [.7, '#ffe67f'], [.96, '#ffb237'], [1, '#fff3bc']]);
    sky.font = '600 18px "Segoe UI", Tahoma, sans-serif';
    sky.textAlign = 'center'; sky.fillStyle = '#ffdfa2'; sky.fillText('الشمس', 0, 64);
  }

  // قناع مبسّط للقارات، مرسوم محليًا مرة واحدة بلا صور أو طلبات شبكة.
  function landMask() {
    const map = layer(360, 180);
    map.setTransform(1, 0, 0, -1, 180, 90);
    for (const coast of [
      [-17,15,-8,36,12,37,33,31,44,12,51,11,40,-7,35,-24,19,-35,10,-13,9,4,-9,5],
      [-9,36,-9,44,9,55,6,60,26,71,43,65,64,70,98,77,134,71,179,66,165,56,141,51,133,41,120,25,107,8,96,16,79,7,68,25,56,26,46,14,33,32,21,41,11,44],
      [-168,65,-150,71,-115,69,-86,74,-61,57,-75,43,-82,25,-98,21,-83,9,-106,20,-126,49,-143,60],
      [-82,10,-61,11,-35,-7,-50,-27,-68,-55,-77,-18],
      [-73,77,-48,84,-18,76,-44,59,-58,64],
      [112,-23,132,-12,142,-11,154,-27,146,-39,130,-32,115,-35],
      [95,5,122,2,145,-4,150,-10,110,-8],
    ]) {
      map.beginPath();
      for (let i = 0; i < coast.length; i += 2) map.lineTo(coast[i], coast[i + 1]);
      map.fill();
    }
    return map.getImageData(0, 0, 360, 180).data;
  }
  const land = landMask();

  // اتجاه المحور ثابت، واتجاه الضوء من الأرض إلى الشمس. نعرض المكان عند زواله كل يوم.
  function draw(position, longitude) {
    const a = position.longitude * rad, tilt = position.obliquity * rad;
    const x = -rx * Math.sin(a), y = -ry * Math.cos(a);
    const ax = Math.sin(tilt), ay = -front * Math.cos(tilt), az = depth * Math.cos(tilt);
    const sx = Math.sin(a), sy = depth * Math.cos(a), sz = front * Math.cos(a);
    const ex = sy * az - sz * ay, ey = sz * ax - sx * az, ez = sx * ay - sy * ax;
    const sinDecl = Math.sin(position.decl * rad);
    const data = pixels.data;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = (2 * i + 1) / size - 1, v = (2 * j + 1) / size - 1;
      const z2 = 1 - u * u - v * v;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2), pole = u * ax + v * ay + z * az;
      const light = u * sx + v * sy + z * sz;
      const lat = Math.asin(pole) / rad;
      const lng = (longitude + Math.atan2(u * ex + v * ey + z * ez, light - pole * sinDecl) / rad + 540) % 360;
      const ground = land[4 * (Math.floor(90 - lat) * 360 + Math.floor(lng)) + 3];
      const ice = Math.abs(lat) > 73, shade = .17 + .83 * Math.sqrt(Math.max(0, light));
      const rim = 130 * (1 - z) ** 3, p = 4 * (j * size + i);
      data[p] = (ice ? 220 : ground ? 88 : 27) * shade + rim;
      data[p + 1] = (ice ? 245 : ground ? 200 : 143) * shade + rim;
      data[p + 2] = (ice ? 255 : ground ? 149 : 226) * shade + rim + 15;
      if (Math.abs(lat) < .8) { data[p] = 255; data[p + 1] = 213; data[p + 2] = 102 }
      data[p + 3] = 255;
    }
    globe.putImageData(pixels, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sky.canvas, 0, 0);
    ctx.setTransform(2, 0, 0, 2, 620, 400);
    ctx.strokeStyle = '#ffe49d90'; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(38 * x / Math.hypot(x, y), 38 * y / Math.hypot(x, y)); ctx.lineTo(x, y); ctx.stroke();
    ctx.setLineDash([]);
    glow(ctx, x, y, r + 15, [[0, '#589ffc'], [.66, '#5edcffaa'], [1, '#50c6f900']]);
    ctx.drawImage(globe.canvas, x - r, y - r, r * 2, r * 2);
    ctx.lineWidth = 2; ctx.strokeStyle = '#f5faff';
    ctx.beginPath(); ctx.moveTo(x - 58 * ax, y - 58 * ay); ctx.lineTo(x + 58 * ax, y + 58 * ay); ctx.stroke();
    dot(ctx, x + 58 * ax, y + 58 * ay, 3.5, '#fff');
  }
  // نعكس الإسقاط لمعرفة طول الشمس من النقطة المختارة على المدار.
  function longitudeAt(event) {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - .5) * 620 / rx;
    const y = ((event.clientY - box.top) / box.height - .5) * 400 / ry;
    if (Math.abs(Math.hypot(x, y) - 1) > .35) return null;
    return Math.atan2(-x, -y) / rad;
  }
  return { prepare, draw, longitudeAt };
})();
