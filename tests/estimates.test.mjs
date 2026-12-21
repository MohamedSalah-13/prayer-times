import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Estimated times for places where some signs never occur, read through the page's own modules.
const read = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
function page(hash) {
  const nodes = {}, saved = [];
  const context = vm.createContext({
    URLSearchParams, location: { hash }, history: { replaceState: (state, title, url) => saved.push(url) },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
  });
  for (const name of ['engine', 'catalog', 'ui', 'storage', 'state', 'calculations']) vm.runInContext(read(name), context, { filename: name + '.js' });
  const { state, saveHash, C, E, keys } = vm.runInContext('({ state: PrayerState.state, saveHash: PrayerState.saveHash, C: PrayerCalculations, E: PrayerEngine, keys: PrayerCatalog.PRAYERS.map(p => p[0]) })', context);
  saveHash();
  return { state, C, E, keys, note: nodes.inputNote?.textContent || '', link: saved.at(-1) };
}
const at = (lat, zone, rule, more = '') => page(`#n=x&lat=${lat}&lng=${zone === 'Europe/Oslo' ? 18.96 : -68.3}&z=${zone}&m=mwl&d=2026-06-21${rule && `&est=${rule}`}${more}`);

// 1. Without a rule nothing is estimated: the tables are the calculation itself, and a missing time stays a dash.
const none = at(69.65, 'Europe/Oslo', '');
assert.equal(none.state.estimate, '');
assert.equal(none.C.tableDays(), none.C.year().days);
assert.equal(none.C.estimateNote(none.C.tableDays()), '');
assert.equal(none.C.dayTime('sunrise', none.C.tableDays()[171]), '—');
assert.doesNotMatch(none.link, /est=/);

// 2. With a rule, whatever the sky gives is kept as it is, and only missing times are filled.
const rules = ['half', 'seventh', 'angle', 'parallel'];
let days = 0, filled = 0;
for (const [zone, lats] of [['Europe/Oslo', [49, 55, 60, 63.4, 65.7, 66.5, 67.3, 69.65, 71, 78.2, 85, 89]], ['America/Argentina/Ushuaia', [-54.8, -62, -67, -75, -89]]])
  for (const lat of lats) for (const rule of rules) {
    const { C, E, keys, state } = at(lat, zone, rule), plain = C.year().days, table = C.tableDays();
    assert.equal(state.estimate, rule);
    assert.equal(table.length, 365);
    assert.equal(C.tableDays(), table, 'the table is kept between reads');
    let marked = 0;
    table.forEach((day, i) => {
      const whole = Number.isFinite(plain[i].t.sunrise) && Number.isFinite(plain[i].t.maghrib);
      const t = day.t, where = `${rule} at ${lat} on ${day.m}/${day.d}`;
      for (const key of keys) {
        // When only one of sunrise and sunset occurs, the parallel gives that whole day, so its times stay in order.
        if (Number.isFinite(plain[i].t[key]) && (rule !== 'parallel' || whole || key === 'dhuhr')) {
          assert.equal(t[key], plain[i].t[key], `${where}: ${key} moved`);
          assert.ok(!day.guess || !(key in day.guess), `${where}: ${key} marked`);
        } else if (day.guess && key in day.guess) { filled++; marked++; }
      }
      // The rules based on the night need a real sunset and sunrise. The parallel gives a whole day every day.
      if (rule === 'parallel') for (const key of keys) assert.ok(Number.isFinite(t[key]), `${where}: no ${key}`);
      else if (!whole) assert.ok(!day.guess, `${where}: estimated without a night`);
      const known = keys.filter(key => Number.isFinite(t[key]));
      for (let k = 1; k < known.length; k++) assert.ok(t[known[k]] > t[known[k - 1]], `${where}: ${known[k - 1]} ${t[known[k - 1]]} is not before ${known[k]} ${t[known[k]]}`);
      // Isha never passes the next day's Fajr. Half the night puts both on the same moment.
      const next = table[i + 1];
      if (next && Number.isFinite(t.isha) && Number.isFinite(next.t.fajr)) {
        const gap = next.t.fajr + 24 - next.tz - (t.isha - day.tz);
        assert.ok(gap > -0.02, `${where}: Isha is ${(gap * 60).toFixed(1)} minutes from the next Fajr`);
      }
      days++;
    });
    assert.equal(C.estimateNote(table) !== '', marked > 0);
  }

// 3. The shares themselves, on a June day in Oslo when the night never gets dark.
const night = (rule, method = 'mwl') => {
  const { C } = page(`#n=x&lat=59.9139&lng=10.7522&z=Europe/Oslo&m=${method}&d=2026-06-21&est=${rule}`), table = C.tableDays();
  const [before, day, after] = [170, 171, 172].map(i => table[i]);
  return { morning: (day.t.sunrise - day.t.fajr) / (day.t.sunrise + 24 - before.t.maghrib), evening: (day.t.isha - day.t.maghrib) / (after.t.sunrise + 24 - day.t.maghrib), day };
};
const close = (a, b, slack = 1e-6) => assert.ok(Math.abs(a - b) < slack, `${a} != ${b}`);
close(night('half').morning, .5); close(night('half').evening, .5);
close(night('seventh').morning, 1 / 7); close(night('seventh').evening, 1 / 7);
close(night('angle').morning, 18 / 60); close(night('angle').evening, 17 / 60);
assert.ok(night('parallel').morning > .15 && night('parallel').morning < .5);

// 4. A day without sunrise or sunset takes the clock of the same longitude at 45 degrees, with noon still its own.
const polar = at(69.65, 'Europe/Oslo', 'parallel'), june = polar.C.tableDays()[171], december = polar.C.tableDays()[354];
const model = page('#n=x&lat=45&lng=18.96&z=Europe/Oslo&m=mwl&d=2026-06-21').C.year().days;
for (const key of ['fajr', 'sunrise', 'asr', 'maghrib', 'isha']) {
  close(june.t[key], model[171].t[key], 1e-3);
  close(december.t[key], model[354].t[key], 1e-3);
}
assert.ok(!('dhuhr' in june.guess));
assert.match(polar.C.dayTime('fajr', june), /^≈ /);
assert.doesNotMatch(polar.C.dayTime('dhuhr', june), /≈/);
assert.match(polar.C.estimateNote([june]), /45°/);

// 5. Any day outside the chosen year is estimated the same way, and the choice lives in the link.
const later = polar.C.tableOn(2027, 6, 21);
assert.ok(Object.keys(later.guess).length === 5 && Math.abs(later.t.maghrib - june.t.maghrib) < .02);
assert.match(polar.link, /est=parallel/);
const wrong = at(69.65, 'Europe/Oslo', 'nearest');
assert.equal(wrong.state.estimate, '');
assert.match(wrong.note, /قاعدة التقدير/);

console.log(`Estimated times verified: ${days} days, ${filled} estimates, 4 rules.`);
