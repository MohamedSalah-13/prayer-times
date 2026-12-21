import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';

const read = name => readFileSync(new URL(`../js/${name}.js`, import.meta.url), 'utf8');
const CHOICES = 'prayer-times.choices', PLACES = 'prayer-times.places';
// The page's own scripts with a stand-in for the browser's storage. A string opens the page, as after a visit.
function page(hash = '', store = {}, { blocked = false } = {}) {
  const nodes = {}, links = [];
  const localStorage = {
    getItem: key => { if (blocked) throw new Error('blocked'); return store[key] ?? null },
    setItem: (key, value) => { if (blocked) throw new Error('blocked'); store[key] = String(value) },
    removeItem: key => { if (blocked) throw new Error('blocked'); delete store[key] },
  };
  const context = createContext({
    URLSearchParams, localStorage, location: { hash }, history: { replaceState: (state, title, url) => links.push(url) },
    document: { getElementById: id => nodes[id] ??= { textContent: '' } },
  });
  for (const name of ['engine', 'catalog', 'ui', 'storage', 'state']) new Script(read(name), { filename: name + '.js' }).runInContext(context);
  const { P, S } = new Script('({ P: PrayerState, S: PrayerStorage })').runInContext(context);
  // The page saves its link at the end of every drawing.
  P.onChange(() => P.saveHash());
  P.saveHash();
  return { P, S, state: P.state, store, link: () => links.at(-1), note: () => nodes.inputNote?.textContent || '' };
}
const plain = value => JSON.parse(JSON.stringify(value));

// 1. Nothing is written until the user asks.
const quiet = page('#c=paris&m=france&d=2026-12-18');
quiet.P.useCity('cairo');
quiet.P.placeChanged();
assert.deepEqual(quiet.store, {});
assert.equal(quiet.P.remembering(), false);

// 2. Remembering keeps the choices without the date, follows every change, and forgets on request.
const first = page('#c=cairo&d=2026-12-18&m=egypt&a=2&round=safe&adj=2_0_0_0_3_0&p=asr&v=simple');
assert.equal(first.P.remember(true), true);
assert.equal(first.store[CHOICES], 'c=cairo&m=egypt&a=2&round=safe&adj=2_0_0_0_3_0&p=asr&v=simple');
first.P.useCity('makkah');
first.P.placeChanged();
assert.match(first.store[CHOICES], /^c=makkah&m=makkah&/);
const again = page('', { ...first.store });
assert.equal(again.state.city, 'makkah');
assert.deepEqual([again.state.asr, again.state.rounding, again.state.prayer, again.state.view, again.state.adjust.maghrib], [2, 'safe', 'asr', 'simple', 3]);
assert.equal(again.P.following(), true);
assert.equal(again.P.remembering(), true);
assert.equal(again.note(), '');
assert.equal(first.P.remember(false), true);
assert.deepEqual(first.store, {});
first.P.useCity('cairo');
first.P.placeChanged();
assert.deepEqual(first.store, {});

// 3. A link comes before the kept choices, and opening it does not replace them.
const store = { ...again.store }, linked = page('#c=paris&m=france', store);
assert.equal(linked.state.city, 'paris');
assert.deepEqual([linked.state.asr, linked.state.rounding, linked.state.view], [1, 'nearest', 'full']);
assert.equal(store[CHOICES], again.store[CHOICES]);
linked.P.useCity('london');
linked.P.placeChanged();
assert.match(store[CHOICES], /^c=london&/);

// 4. Coordinates typed by hand or read from the device are kept on the device and stay out of the link.
const typed = page('#c=cairo');
Object.assign(typed.state, { city: 'other', found: false, cc: '', place: 'موقعي', lat: 30.5123, lng: 31.1, zone: 'Africa/Cairo' });
typed.P.placeChanged();
assert.doesNotMatch(typed.link(), /lat|lng|own|30\.5/);
typed.P.remember(true);
assert.match(typed.store[CHOICES], /lat=30\.5123&lng=31\.1&z=Africa%2FCairo&own=1/);
// The browser reloads the page with its own link, which names no place.
for (const hash of ['', typed.link()]) {
  const back = page(hash, { ...typed.store });
  assert.deepEqual([back.state.city, back.state.place, back.state.lat, back.state.lng, back.state.found], ['other', 'موقعي', 30.5123, 31.1, false]);
  assert.doesNotMatch(back.link(), /lat|lng|own|30\.5/);
}
// The mark works only for what the device kept: a place named by a link stays in the link.
const shared = page('#n=Tanta&lat=30.7865&lng=31.0004&z=Africa/Cairo&own=1&m=egypt');
assert.equal(shared.state.found, true);
assert.match(shared.link(), /lat=30\.7865/);
assert.doesNotMatch(shared.link(), /own/);

// 5. Kept text is checked like a link. Broken values fall back and are reported.
const broken = page('', { [CHOICES]: 'c=atlantis&m=none&adj=99&p=lunch&round=up&f=99' });
assert.equal(broken.state.view, 'full');
assert.match(broken.note(), /الاختيارات المحفوظة/);
for (const part of ['المدينة', 'طريقة الحساب', 'دقائق الاحتياط', 'الصلاة', 'التقريب', 'زاوية الفجر']) assert.ok(broken.note().includes(part), part);
assert.equal(page('', { [CHOICES]: 'x'.repeat(5000) }).P.remembering(), false);

// 6. Favourites: one entry for each place with the settings of its times, updated in its position.
const fav = page('#c=cairo&m=egypt&p=isha&d=2026-12-18&v=simple&round=safe');
assert.equal(fav.P.placeQuery(), 'c=cairo&m=egypt&round=safe');
assert.equal(fav.S.addPlace('القاهرة', fav.P.placeQuery()), true);
fav.P.useCity('makkah');
assert.equal(fav.S.addPlace('مكة المكرمة', fav.P.placeQuery()), true);
assert.equal(fav.S.addPlace('القاهرة', 'c=cairo&m=mwl&a=2'), true);
assert.deepEqual(plain(fav.S.places()), [{ name: 'القاهرة', query: 'c=cairo&m=mwl&a=2' }, { name: 'مكة المكرمة', query: 'c=makkah&m=makkah&round=safe' }]);
// Choosing one restores its place and rules, resets what it does not name, and leaves the rest of the page.
Object.assign(fav.state, { asr: 1, rounding: 'safe', adjust: { ...fav.state.adjust, asr: 9 } });
assert.equal(fav.P.restorePlace(fav.S.places()[0].query), true);
assert.deepEqual([fav.state.city, fav.state.method, fav.state.asr, fav.state.rounding, fav.state.adjust.asr, fav.state.prayer, fav.state.view],
  ['cairo', 'mwl', 2, 'nearest', 0, 'isha', 'simple']);
assert.equal(fav.P.restorePlace('c=atlantis'), false);
assert.equal(fav.P.restorePlace('m=mwl'), false);
assert.equal(fav.state.city, 'cairo');
assert.equal(fav.S.removePlace('c=cairo'), true);
assert.deepEqual(plain(fav.S.places()).map(place => place.name), ['مكة المكرمة']);
assert.equal(fav.S.removePlace('c=makkah'), true);
assert.deepEqual(fav.store, {});
// A place with typed coordinates returns as typed.
const own = page('', { [PLACES]: JSON.stringify([{ name: 'بيتي', query: typed.store[CHOICES] }]) });
own.P.restorePlace(own.S.places()[0].query);
own.P.placeChanged();
assert.deepEqual([own.state.lat, own.state.found], [30.5123, false]);
assert.doesNotMatch(own.link(), /30\.5/);

// 7. Damaged lists lose only their damaged entries, and the list has a limit.
const { S } = page('', { [PLACES]: JSON.stringify([null, 5, { name: 'x' }, { name: ' ', query: 'c=cairo' }, { name: 'أ', query: 'm=egypt' }, { name: 'ب', query: 'c=doha' }, { name: 'ج', query: 'c=doha&a=2' }]) });
assert.deepEqual(plain(S.places()), [{ name: 'ب', query: 'c=doha' }]);
for (const text of ['', '{', '{}', '7', 'null']) assert.deepEqual(plain(page('', { [PLACES]: text }).S.places()), []);
for (let i = 1; i < S.LIMIT; i++) assert.equal(S.addPlace('م' + i, `lat=${i}&lng=5&z=UTC`), true);
assert.equal(S.addPlace('زائد', 'lat=60&lng=5&z=UTC'), false);
assert.equal(S.addPlace('م1', 'lat=1&lng=5&z=UTC&a=2'), true);
assert.equal(S.places().length, S.LIMIT);

// 8. The page works when the browser blocks storage, and says that nothing was saved.
const blocked = page('#c=cairo', {}, { blocked: true });
assert.equal(blocked.state.city, 'cairo');
assert.deepEqual([blocked.P.remember(true), blocked.P.remembering(), blocked.S.addPlace('أ', 'c=cairo'), plain(blocked.S.places()).length], [false, false, false, 0]);
console.log('Kept choices and favourite places checked: links first, typed coordinates kept private, damaged and blocked storage.');
