import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The height of the place, the correction of the Hijri date, and the places that are known offline.
const read = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
function page(hash, kept = '') {
  const nodes = {}, saved = [], store = new Map(kept ? [['prayer-times.choices', kept]] : []);
  const context = vm.createContext({
    URLSearchParams, location: { hash }, history: { replaceState: (state, title, url) => saved.push(url) },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
    localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) },
  });
  for (const name of ['engine', 'catalog', 'places', 'ui', 'storage', 'state', 'calculations']) vm.runInContext(read(name), context, { filename: name + '.js' });
  const all = vm.runInContext('({ state: PrayerState.state, S: PrayerState, C: PrayerCalculations, E: PrayerEngine, P: PrayerPlaces, K: PrayerCatalog })', context);
  all.S.saveHash();
  return { ...all, store, note: nodes.inputNote?.textContent || '', link: saved.at(-1) || '' };
}
const close = (a, b, slack = 1e-9) => assert.ok(Math.abs(a - b) < slack, `${a} != ${b}`);
const keys = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

// 1. Height moves sunrise earlier and Maghrib later by the dip of the horizon. The other signs do not depend on it.
const sea = page('#c=cairo&d=2026-12-18'), high = page('#c=cairo&d=2026-12-18&h=1000');
assert.equal(sea.state.elevation, 0);
assert.doesNotMatch(sea.link, /[#&]h=/);
assert.equal(high.state.elevation, 1000);
assert.match(high.link, /[#&]h=1000(&|$)/);
high.C.tableDays().forEach((day, i) => {
  const base = sea.C.tableDays()[i];
  for (const key of ['fajr', 'dhuhr', 'asr', 'isha']) assert.equal(day.t[key], base.t[key], `${key} moved on ${day.m}/${day.d}`);
  const early = (base.t.sunrise - day.t.sunrise) * 60, late = (day.t.maghrib - base.t.maghrib) * 60;
  assert.ok(early > 4 && early < 6 && late > 4 && late < 6, `${day.m}/${day.d}: ${early} and ${late} minutes at 1000 m`);
});
// In Makkah's method Isha follows Maghrib by a fixed interval, so it moves with it.
const low = page('#c=makkah&d=2026-12-18').C.timesOn(2026, 12, 18), up = page('#c=makkah&d=2026-12-18&h=1000').C.timesOn(2026, 12, 18);
close(up.isha - low.isha, up.maghrib - low.maghrib);
// It belongs to the place: another place starts from its own ground.
high.S.useCity('makkah');
assert.equal(high.state.elevation, 0);
for (const bad of ['-5', '9001', '12.5', 'x', '']) {
  const refused = page('#c=cairo&d=2026-12-18&h=' + bad);
  assert.equal(refused.state.elevation, 0, `accepted ${bad}`);
  assert.match(refused.note, /ارتفاع المكان/);
}
// Typed coordinates stay out of the link, and so does their height. The device's own copy keeps both.
const own = page('', 'n=x&lat=30.5&lng=31.5&z=Africa/Cairo&own=1&h=300&m=egypt');
assert.equal(own.state.elevation, 300);
assert.doesNotMatch(own.link, /lat=|[#&]h=/);

// 2. The Hijri correction moves the date by whole days, and Ramadan with it.
const hijri = shift => page(`#c=makkah&d=2026-02-20${shift ? `&hj=${shift}` : ''}`);
const plain = hijri(0), first = [...Array(60)].map((_, i) => i).find(i => plain.C.hijriOn(2026, 1, 25 + i).m === 9);
for (const shift of [-2, -1, 1, 2]) {
  const moved = hijri(shift), { C } = moved;
  assert.equal(moved.state.hijri, shift);
  assert.match(moved.link, new RegExp(`hj=${shift}(&|$)`));
  const start = [...Array(60)].map((_, i) => i).find(i => C.hijriOn(2026, 1, 25 + i).m === 9);
  assert.equal(start, first - shift, 'the correction moves the start of Ramadan the other way');
  assert.notEqual(C.hijriBasis(), plain.C.hijriBasis());
  // Ramadan's longer interval to Isha in Makkah's method follows the corrected month. The night belongs to the next day.
  C.year().days.forEach(day => {
    const ramadan = C.hijriOn(2026, day.m, day.d + 1).m === 9, gap = (day.t.isha - day.t.maghrib) * 60;
    close(gap, ramadan ? 120 : 90, 1e-6);
  });
}
assert.equal(plain.C.hijriBasis(), 'تقويم أم القرى');
for (const bad of ['3', '-3', '0.5', 'x']) assert.match(hijri(bad).note, /التاريخ الهجري/);
// On 21 December 2026 Türkiye and Egypt print 12 Rajab 1448, Malaysia and Brunei 11 Rajab. Each is within the correction.
const day = shift => { const { d, m, y } = hijri(shift).C.hijriOn(2026, 12, 21); return `${d}/${m}/${y}`; };
assert.deepEqual([day(0), day(-1)], ['12/7/1448', '11/7/1448']);

// 3. The places known offline: a valid spot on the map, a time zone that this device knows, and one name for each.
const { P, K, E, S } = sea, names = new Set(K.CITIES.map(city => city.name));
assert.ok(P.PLACES.length > 750);
for (const place of P.PLACES) {
  assert.ok(place.name && place.latin && /^[A-Z]{2}$/.test(place.cc), JSON.stringify(place));
  assert.ok(Math.abs(place.lat) < E.LATITUDE_LIMIT && Math.abs(place.lng) <= 180, place.name);
  assert.ok(S.validZone(place.zone), `${place.name}: ${place.zone}`);
  assert.ok(!names.has(place.name), `${place.name} appears twice`);
  names.add(place.name);
  // Clocks follow the Sun within three hours, across the date line too. A swapped sign or zone would show here.
  const gap = Math.abs(E.zoneOffset(place.zone, 2026, 1, 15) - place.lng / 15);
  assert.ok(Math.min(gap, 24 - gap) < 3.2, `${place.name} is ${gap.toFixed(1)} hours from its clock`);
}
const near = P.PLACES.filter((a, i) => P.PLACES.some((b, j) => j < i && Math.abs(a.lat - b.lat) < .02 && Math.abs(a.lng - b.lng) < .02));
assert.equal(near.map(p => p.name).join(), '');

// 4. The search forgives the usual differences in spelling, puts the closest name first, and needs two letters.
const find = text => Array.from(P.find(text), place => place.name);
for (const [text, name] of [['القاهره', 'القاهرة'], ['اسكندريه', 'الإسكندرية'], ['الإسكندريّة', 'الإسكندرية'], ['newyork', 'نيويورك'], ['New York', 'نيويورك'], ['جده', 'جدة'],
  ['JEDDAH', 'جدة'], ['Tromsø', 'ترومسو'], ['tromso', 'ترومسو'], ['ابو ظبي', 'أبوظبي'], ['أبو ظبي', 'أبوظبي'], ['6 اكتوبر', 'مدينة 6 أكتوبر'], ['طرابلس', 'طرابلس'], ['Köln', 'كولونيا'], ['  مكة ', 'مكة المكرمة']])
  assert.equal(find(text)[0], name, `${text} gave ${find(text).join(', ')}`);
assert.ok(find('طرابلس').includes('طرابلس (لبنان)'));
for (const [text, id] of [['Mecca', 'makkah'], ['medina', 'madinah'], ['New Delhi', 'delhi'], ['نيودلهي', 'delhi'], ['Sharm El-Sheikh', 'sharm'], ['Kuwait City', 'kuwait'], ['بيت المقدس', 'jerusalem']])
  assert.equal(P.find(text)[0]?.id, id, text);
for (const text of ['', 'ا', ' ', '..', 'zzzz', 'قققق']) assert.deepEqual(find(text), [], text);
assert.ok(find('ما').length === 8 && P.find('ما', 3).length === 3);
// Every stored place can be found by its own names, and becomes the page's place.
for (const place of P.PLACES) {
  assert.ok(P.find(place.name, 40).includes(place), place.name);
  for (const latin of place.latin.split('/')) assert.ok(P.find(latin, 60).includes(place), latin);
  assert.ok(S.usePlace(place.name, place.lat, place.lng, place.zone, K.BY_COUNTRY[place.cc] || 'mwl', place.cc), place.name);
}

console.log(`Place settings verified: height, Hijri correction, ${P.PLACES.length} offline places.`);
