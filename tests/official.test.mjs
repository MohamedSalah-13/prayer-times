import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Compare the calculation with timetables that the authorities publish. The figures in official.json were copied, not computed.
const context = vm.createContext({});
for (const name of ['engine', 'catalog', 'places'])
  vm.runInContext(readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8').replace('const Prayer', 'globalThis.Prayer'), context);
const { PrayerEngine: E, PrayerCatalog: { CITIES, METHODS, PRAYERS }, PrayerPlaces: { PLACES } } = context;
const { sources } = JSON.parse(readFileSync(new URL('./official.json', import.meta.url), 'utf8'));

const keys = PRAYERS.map(([key]) => key);
const minutes = text => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };
const placeOf = name => {
  const place = [...CITIES, ...PLACES].find(p => p.name === name);
  assert.ok(place, `${name} is not a stored place`);
  return place;
};
for (const { authority, method, within, city, days, date, cities } of sources) {
  const rows = days ? days.map(row => { const [day, ...times] = row.split(' '); return [city, day, times]; })
    : Object.entries(cities).map(([name, times]) => [name, date, times.split(' ')]);
  const rule = METHODS[method], usual = rule.usual || {}, gaps = Object.fromEntries(keys.map(key => [key, []]));
  let worst = 0, close = 0, count = 0;
  for (const [name, day, times] of rows) {
    const place = placeOf(name), [y, m, d] = day.split('-').map(Number);
    assert.equal(times.length, 6, `${authority} ${name} ${day}`);
    const result = E.compute({ y, m, d, lat: place.lat, lng: place.lng, tz: E.zoneOffset(place.zone, y, m, d), asr: 1, ...rule });
    keys.forEach((key, i) => {
      if (times[i] === '-') return;
      const gap = minutes(times[i]) - result[key].time * 60, left = gap - (usual[key] || 0);
      gaps[key].push(gap);
      count++;
      worst = Math.max(worst, Math.abs(left));
      if (Math.abs(left) <= 1) close++;
      assert.ok(Math.abs(left) <= within, `${authority}: ${name} ${day} ${key} is ${left.toFixed(2)} minutes from the timetable`);
    });
  }
  // The steady minutes stored with a method are the ones measured here, rounded. A time with none may be off by less than
  // a minute on average, which is how the authority rounds and not minutes that it adds.
  if (rule.usual) for (const key of keys) {
    if (!gaps[key].length) continue;
    const mean = gaps[key].reduce((sum, gap) => sum + gap, 0) / gaps[key].length;
    assert.ok(usual[key] ? Math.round(mean) === usual[key] : Math.abs(mean) < 0.8, `${authority} ${key} adds ${mean.toFixed(2)}`);
  }
  console.log(`${authority}: ${rows.length} rows, ${Math.round(100 * close / count)}% of times within a minute, the farthest ${worst.toFixed(1)} minutes away${rule.usual ? ' after its steady minutes' : ''}.`);
}
