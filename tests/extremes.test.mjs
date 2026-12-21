import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import E from '../js/engine.js';
import catalog from '../js/catalog.js';
const { CITIES, METHODS } = catalog;
const EDGES = ['earlyRise', 'lateRise', 'earlySet', 'lateSet'];
const dayOf = (y, index) => new Date(Date.UTC(y, 0, 1 + index));
const label = (y, index) => dayOf(y, index).toISOString().slice(5, 10);

// 1. Solstice days are counted from 1 January. The December solstice before the year comes first, with a negative number.
for (const zone of ['UTC', 'Africa/Cairo', 'Australia/Sydney', 'Pacific/Honolulu', 'Pacific/Kiritimati']) {
  for (const y of [1900, 2024, 2025, 2026, 2028, 2029, 2200]) {
    const [before, june, december] = E.solsticeDays(y, zone), events = E.seasonEvents(y, zone);
    assert.deepEqual([before.kind, june.kind, december.kind], [1, 0, 1]);
    assert.deepEqual([june.index, december.index], [events[1].index, events[3].index]);
    assert.equal(dayOf(y, before.index).getTime(), dayOf(y - 1, E.seasonEvents(y - 1, zone)[3].index).getTime(), `${zone} ${y}`);
    assert.equal(dayOf(y, before.index).getUTCFullYear(), y - 1);
    assert.equal(dayOf(y, before.index).getUTCMonth(), 11);
    assert.equal(dayOf(y, june.index).getUTCMonth(), 5);
    assert.equal(dayOf(y, december.index).getUTCMonth(), 11);
  }
}
assert.deepEqual(E.solsticeDays(2026, 'Africa/Cairo').map(s => s.index), [-11, 171, 354]);

// 2. Extremes of made-up series, where the answer is known.
const solstices = [{ kind: 1, index: -11 }, { kind: 0, index: 171 }, { kind: 1, index: 354 }];
const wave = (peak, size = 1, n = 365) => Array.from({ length: n }, (_, i) => size * Math.cos(2 * Math.PI * (i - peak) / n));
{
  // Sunrise is latest on day 10 and sunset on day 180: each belongs to the solstice nearest to it.
  const rise = wave(10).map(v => 6 + v), set = wave(180).map(v => 18 + v);
  const found = E.edgeExtremes(rise, set, solstices);
  assert.deepEqual(found.lateRise, { i: 10, kind: 1, gap: 21 });
  assert.deepEqual(found.lateSet, { i: 180, kind: 0, gap: 9 });
  assert.equal(found.earlyRise.kind, 0);
  assert.ok(Math.abs(found.earlyRise.i - 192.5) <= .5 && found.earlyRise.gap === found.earlyRise.i - 171);
  assert.ok(Math.abs(found.earlySet.i - 362.5) <= .5 && found.earlySet.gap === found.earlySet.i - 354);
  assert.equal(found.missing, 0);
  assert.ok(found.longest && found.shortest);

  // The year is a loop: an extreme on its first or last day is compared with the other end.
  assert.deepEqual(E.edgeExtremes(wave(0), set, solstices).lateRise, { i: 0, kind: 1, gap: 11 });
  assert.deepEqual(E.edgeExtremes(wave(364), set, solstices).lateRise, { i: 364, kind: 1, gap: 10 });

  // A series cut by missing days has no extreme at the cut, and keeps the ones away from it.
  const cut = rise.map((v, i) => i >= 185 && i <= 200 ? NaN : v);
  const broken = E.edgeExtremes(cut, set, solstices);
  assert.equal(broken.earlyRise, null);
  assert.deepEqual(broken.lateRise, found.lateRise);
  assert.deepEqual(broken.lateSet, found.lateSet);
  assert.equal(broken.missing, 16);
  for (const edge of [184, 201]) {
    const one = E.edgeExtremes(rise.map((v, i) => i === edge ? NaN : v), set, solstices);
    assert.equal(one.missing, 1);
    assert.equal(one.earlyRise === null, Math.abs(edge - found.earlyRise.i) === 1, `gap on day ${edge}`);
  }
  const none = E.edgeExtremes(rise.map(() => NaN), set, solstices);
  assert.deepEqual([none.earlyRise, none.lateRise, none.longest, none.shortest, none.missing], [null, null, null, null, 365]);
  assert.ok(none.earlySet && none.lateSet);
}

// 3. The page's own year: six times for every day, compared on a clock without daylight-saving jumps.
function yearOf(place, y, rule = METHODS[place.method] || METHODS.mwl) {
  const at = (yy, m, d) => { const tz = E.zoneOffset(place.zone, yy, m, d); return { m, d, tz, r: E.compute({ ...place, ...rule, y: yy, m, d, tz }) } };
  const days = [];
  let previous = at(y - 1, 12, 31);
  for (let i = 0; ; i++) {
    const date = dayOf(y, i);
    if (date.getUTCFullYear() !== y) break;
    const day = at(y, date.getUTCMonth() + 1, date.getUTCDate());
    day.effects = Object.fromEntries(['sunrise', 'dhuhr', 'maghrib'].map(key => [key, E.dailyChange(day.r[key], previous.r[key])]));
    days.push(day);
    previous = day;
  }
  const std = Math.min(...days.map(day => day.tz));
  const flat = key => days.map(day => day.r[key].time - (day.tz - std));
  const out = { days, rise: flat('sunrise'), set: flat('maghrib'), noon: flat('dhuhr'), solstices: E.solsticeDays(y, place.zone) };
  out.found = E.edgeExtremes(out.rise, out.set, out.solstices);
  return out;
}
const swing = values => Math.max(...values) - Math.min(...values);

let checked = 0;
for (const y of [2026, 2028]) {
  for (const city of CITIES) {
    const { days, rise, set, noon, solstices: marks, found } = yearOf(city, y), n = days.length, where = `${city.id} ${y}`;
    const length = rise.map((time, i) => set[i] - time);
    assert.equal(n, y === 2028 ? 366 : 365);
    assert.equal(found.missing, 0, where);
    for (const [name, values, sign] of [['earlyRise', rise, -1], ['lateRise', rise, 1], ['earlySet', set, -1], ['lateSet', set, 1],
      ['longest', length, 1], ['shortest', length, -1]]) {
      const edge = found[name];
      assert.ok(edge, `${where}: ${name}`);
      // The extreme of the whole year, and a real turn between its two neighbours.
      assert.equal(values[edge.i], sign > 0 ? Math.max(...values) : Math.min(...values), `${where}: ${name}`);
      assert.ok(sign * (values[edge.i] - values[(edge.i + 1) % n]) >= 0 && sign * (values[edge.i] - values[(edge.i + n - 1) % n]) >= 0);
      // The gap is a count of real days to the nearest solstice, the one of the previous December included.
      const mark = marks.find(s => edge.i - s.index === edge.gap && s.kind === edge.kind);
      assert.ok(mark, `${where}: ${name} has no solstice`);
      assert.equal((dayOf(y, edge.i) - dayOf(y, mark.index)) / 864e5, edge.gap);
      assert.ok(marks.every(s => Math.abs(edge.i - s.index) >= Math.abs(edge.gap)) && Math.abs(edge.gap) <= 92, `${where}: ${name}`);
      checked++;
    }

    // An extreme is where the two daily effects cancel: their sum changes sign across it.
    for (const name of EDGES) {
      const key = name.endsWith('Rise') ? 'sunrise' : 'maghrib', sign = name.startsWith('late') ? 1 : -1, { i } = found[name];
      const into = days[i].effects[key].solar, out = days[(i + 1) % n].effects[key].solar;
      // The loop joins the two ends of one year, which belong to different winters. An extreme of the calendar year
      // that falls on its first or last day is checked only on the side that lies inside the year.
      if (i > 0) assert.ok(sign * into >= 0, `${where}: ${name} is still moving away on its day`);
      if (i < n - 1) assert.ok(sign * out <= 0, `${where}: ${name} keeps moving after its day`);
    }

    const north = city.lat > 0, summer = north ? 0 : 1;
    if (Math.abs(city.lat) >= 10) {
      // Away from the equator: earliest sunrise before the summer solstice and latest sunset after it,
      // earliest sunset before the winter solstice and latest sunrise after it.
      assert.deepEqual([found.earlyRise.kind, found.lateSet.kind, found.earlySet.kind, found.lateRise.kind], [summer, summer, 1 - summer, 1 - summer], where);
      assert.ok(found.earlyRise.gap < 0 && found.earlySet.gap < 0 && found.lateRise.gap > 0 && found.lateSet.gap > 0, where);
      assert.ok(found.longest.kind === summer && Math.abs(found.longest.gap) <= 1, `${where}: longest day`);
      assert.ok(found.shortest.kind === 1 - summer && Math.abs(found.shortest.gap) <= 1, `${where}: shortest day`);
      // On the solstice the length of the day changes less than the equation of time moves solar noon.
      for (const index of [marks[1].index, marks[2].index]) {
        const { sunrise, maghrib, dhuhr } = days[index].effects;
        assert.ok(dhuhr.eqt > 10 && dhuhr.decl === 0, `${where}: noon on day ${index}`);
        assert.ok(Math.abs(maghrib.solar - sunrise.solar) < dhuhr.eqt, `${where}: day length on day ${index}`);
      }
      assert.ok(days[marks[2].index].effects.dhuhr.eqt > 2 * days[marks[1].index].effects.dhuhr.eqt, `${where}: December drift`);
    } else {
      // Near the equator the day keeps almost the same length, and the equation of time decides.
      assert.ok(swing(length) / 2 < swing(noon), where);
      for (const name of EDGES) assert.ok(Math.abs(found[name].gap) > 25, `${where}: ${name}`);
    }
  }
}

// Cairo in 2026, as the page shows it. The latest sunrise follows the solstice of December 2025.
{
  const { found } = yearOf(CITIES.find(city => city.id === 'cairo'), 2026);
  assert.deepEqual(EDGES.map(name => [label(2026, found[name].i), found[name].gap]),
    [['06-11', -10], ['01-10', 20], ['12-02', -19], ['07-01', 10]]);
  assert.deepEqual([label(2026, found.longest.i), label(2026, found.shortest.i)], ['06-21', '12-21']);
}

// 4. Clock changes. On the wall clock the earliest sunrise in Cairo lands on the last day of standard time.
// Removing the jumps puts it back in June.
{
  const cairo = CITIES.find(city => city.id === 'cairo'), { days, found, solstices: marks } = yearOf(cairo, 2026);
  const wall = E.edgeExtremes(days.map(day => day.r.sunrise.time), days.map(day => day.r.maghrib.time), marks);
  assert.notEqual(wall.earlyRise.i, found.earlyRise.i);
  assert.notEqual(days[wall.earlyRise.i].tz, days[wall.earlyRise.i + 1].tz);
  for (const id of ['cairo', 'london', 'sydney', 'paris', 'berlin']) {
    const city = CITIES.find(c => c.id === id);
    const year = yearOf(city, 2026), n = year.days.length;
    assert.ok(year.days.some(day => day.tz !== year.days[0].tz), `${id} has no clock change`);
    for (const name of EDGES) {
      const { i } = year.found[name];
      assert.equal(year.days[i].tz, year.days[(i + 1) % n].tz, `${id}: ${name} on a clock change`);
      assert.equal(year.days[i].tz, year.days[(i + n - 1) % n].tz, `${id}: ${name} after a clock change`);
    }
  }
}

// 5. Latitude. The extremes move towards the solstice away from the equator, and stay farther from it in December.
for (const south of [false, true]) {
  let last;
  for (const size of [10, 20, 30, 40, 50, 60]) {
    const { found } = yearOf({ lat: south ? -size : size, lng: 0, zone: 'UTC' }, 2026);
    const gaps = Object.fromEntries(EDGES.map(name => [name, Math.abs(found[name].gap)]));
    if (last) for (const name of EDGES) assert.ok(gaps[name] < last[name], `${name} at ${size}${south ? 'S' : 'N'}`);
    const june = south ? ['earlySet', 'lateRise'] : ['earlyRise', 'lateSet'], december = EDGES.filter(name => !june.includes(name));
    assert.ok(Math.min(...december.map(name => gaps[name])) > Math.max(...june.map(name => gaps[name])), `December gaps at ${size}`);
    last = gaps;
  }
}
// At the limit of the main location the Sun stays up around the summer solstice. There is no extreme to show there.
for (const [lat, summer] of [[66, 0], [-66, 1]]) {
  const { found, rise, set, solstices: marks } = yearOf({ lat, lng: 0, zone: 'UTC' }, 2026);
  const gone = rise.map((time, i) => Number.isFinite(time) && Number.isFinite(set[i]) ? -1 : i).filter(i => i >= 0);
  assert.ok(found.missing > 5 && found.missing === gone.length, `missing days at ${lat}`);
  const centre = marks[summer + 1].index;
  assert.ok(gone.every(i => Math.abs(i - centre) < 20) && gone.includes(centre), `missing days at ${lat} surround the solstice`);
  assert.deepEqual([found.earlyRise, found.lateSet, found.longest], [null, null, null]);
  assert.ok(found.earlySet.kind === 1 - summer && found.earlySet.gap < 0 && found.earlySet.gap > -6);
  assert.ok(found.lateRise.kind === 1 - summer && found.lateRise.gap > 0 && found.lateRise.gap < 6);
  assert.ok(found.shortest.kind === 1 - summer && Math.abs(found.shortest.gap) <= 1);
}
// On the equator sunrise and sunset follow the equation of time: early in November, late in February.
{
  const { found } = yearOf({ lat: 0, lng: 0, zone: 'UTC' }, 2026);
  assert.deepEqual([found.earlyRise, found.earlySet].map(edge => dayOf(2026, edge.i).getUTCMonth()), [10, 10]);
  assert.deepEqual([found.lateRise, found.lateSet].map(edge => dayOf(2026, edge.i).getUTCMonth()), [1, 1]);
  assert.ok(EDGES.every(name => found[name].kind === 1));
}

// 6. The same days as the peaks and bottoms the annual curve labels, found by the page's own scripts.
const read = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
function page(hash) {
  const nodes = {};
  const context = createContext({
    URLSearchParams, location: { hash }, history: { replaceState() {} },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
  });
  for (const name of ['engine', 'catalog', 'ui', 'storage', 'state', 'calculations']) new Script(read(name), { filename: name + '.js' }).runInContext(context);
  return new Script('({ C: PrayerCalculations, E: PrayerEngine, state: PrayerState.state })').runInContext(context);
}
let curves = 0;
for (const id of ['cairo', 'sydney', 'kualalumpur', 'london', 'jakarta', 'makkah']) {
  const { C, E: engine, state } = page(`#c=${id}&d=2026-12-20&adj=5_5_5_5_5_5&round=safe`);
  const { days, std } = C.year();
  const flat = key => days.map(day => day.t[key] - (day.tz - std));
  const rise = flat('sunrise'), set = flat('maghrib');
  const found = engine.edgeExtremes(rise, set, engine.solsticeDays(state.y, state.zone));
  const turn = (values, kind) => C.turningPoints(values).filter(t => t.kind === kind)
    .reduce((a, b) => (kind === 'max' ? values[b.i] > values[a.i] : values[b.i] < values[a.i]) ? b : a).i;
  assert.deepEqual(EDGES.map(name => found[name].i), [turn(rise, 'min'), turn(rise, 'max'), turn(set, 'min'), turn(set, 'max')], id);
  // The section shows the astronomical moment: safety minutes stay out of it, and rounding follows the page's choice.
  const sunrise = days[found.earlyRise.i].t.sunrise;
  assert.equal(C.timeOf('sunrise', sunrise), engine.clock(sunrise, 60, false, -1));
  assert.notEqual(C.timeOf('sunrise', sunrise), C.tableTime('sunrise', sunrise));
  curves++;
}

console.log(`Sunrise and sunset extremes verified: ${checked} extremes in ${CITIES.length} cities over two years, ${curves} annual curves, both latitude limits and the equator.`);
