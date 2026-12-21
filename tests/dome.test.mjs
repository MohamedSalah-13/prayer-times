import assert from 'node:assert/strict';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;
const RAD = Math.PI / 180;
const close = (a, b, tolerance = 1e-9, note = '') => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b} ${note}`);
const at = (point, x, y, near) => { close(point.x, x); close(point.y, y); close(point.near, near) };

// Looking level to the north: east is on the right, the zenith is on top, and north is behind the observer's centre.
at(E.domePoint(0, 90, 0, 0), 1, 0, 0);
at(E.domePoint(90, 0, 0, 0), 0, 1, 0);
at(E.domePoint(0, 0, 0, 0), 0, 0, -1);
// Looking to the south swaps east and west.
at(E.domePoint(0, 90, 180, 0), -1, 0, 0);
at(E.domePoint(0, 270, 180, 0), 1, 0, 0);
// From straight above, the horizon is a full circle with the faced direction on top.
at(E.domePoint(0, 180, 180, 90), 0, 1, 0);
at(E.domePoint(90, 0, 180, 90), 0, 0, 1);

// The projection only turns the unit sphere, so it keeps lengths and the angle between any two points.
let points = 0;
for (let turn = 0; turn < 360; turn += 24) for (const tilt of [5, 24, 40, 65]) {
  const before = [];
  for (let alt = -20; alt <= 90; alt += 22) for (let az = 0; az < 360; az += 40) {
    const p = E.domePoint(alt, az, turn, tilt);
    close(p.x ** 2 + p.y ** 2 + p.near ** 2, 1);
    const [other] = before;
    if (other) {
      const cosine = Math.sin(alt * RAD) * Math.sin(other.alt * RAD) + Math.cos(alt * RAD) * Math.cos(other.alt * RAD) * Math.cos((az - other.az) * RAD);
      close(p.x * other.x + p.y * other.y + p.near * other.near, cosine);
    }
    before.push({ ...p, alt, az });
    points++;
  }
}

// The directions in the table agree with the sunrise equation, solved here without the hour angle.
let edges = 0;
for (const city of CITIES) for (let m = 1; m <= 12; m++) {
  const o = { ...city, ...METHODS[city.method], y: 2026, m, d: 21, tz: E.zoneOffset(city.zone, 2026, m, 21) };
  const times = E.compute(o);
  for (const [key, west] of [['sunrise', false], ['maghrib', true]]) {
    const { time, alt, decl } = times[key];
    const cosine = (Math.sin(decl * RAD) - Math.sin(o.lat * RAD) * Math.sin(alt * RAD)) / (Math.cos(o.lat * RAD) * Math.cos(alt * RAD));
    const azimuth = Math.acos(cosine) / RAD;
    close(E.sunAt(o, time).az, west ? 360 - azimuth : azimuth, .01, `${city.id} ${m} ${key}`);
    edges++;
  }
}
console.log(`Celestial dome verified for ${points} projected points and ${edges} sunrise and sunset directions in 58 cities.`);
