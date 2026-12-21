import assert from 'node:assert/strict';
import { open } from './dom.mjs';

// The page itself, run from index.html with all its scripts. The stand-in throws on any NaN or undefined that reaches a drawing, an attribute or a text.
const dash = '—';
const tromso = (day, more = '') => `#n=${encodeURIComponent('ترومسو')}&lat=69.65&lng=18.96&z=Europe/Oslo&cc=NO&m=mwl&d=${day}${more}`;
const texts = nodes => [...nodes].map(node => node.textContent.trim());
const cards = page => texts(page.$('cards').children);
const pick = async (page, id, value) => { page.$(id).value = value; page.$(id).fire('change'); await page.wait(40) };
const month = page => page.$('month').tBodies[0].rows.map(row => texts(row.cells));

// 1. Every section draws, in ordinary places, beyond both polar circles and at the farthest latitudes that the page accepts.
const charts = ['fastChart', 'methodChart', 'yearChart', 'effectChart', 'allChart', 'edgeChart', 'sunChart', 'twSky', 'shadowScene', 'shadowPlan', 'geoLatChart', 'geoLngChart', 'horizonScene',
  'elevationChart', 'polarSun', 'polarYear', 'airScene', 'airChart', 'anaPlot', 'gapChart', 'compass', 'domeScene', 'zenithScene', 'zenithChart', 'mixChart', 'worldChart'];
let fields = 0, buttons = 0;
async function whole(hash) {
  const page = open({ hash });
  await page.wait(100);
  for (const details of page.document.querySelectorAll('details')) details.open = true;
  await page.wait(100);
  assert.equal(page.$('inputNote').textContent, '', hash);
  // Two drawings wait for a choice: another city to compare with, and a change to try.
  await pick(page, 'ref', 'makkah');
  await pick(page, 'mixPrayer', 'dhuhr');
  await page.type('mixLng', '20');
  for (const id of charts) {
    const host = page.$(id);
    // The shadow needs a sunrise and a sunset. Its box says so and steps aside when there is none.
    if (id.startsWith('shadow') && host.closest('[hidden]')) { assert.match(page.$('shadowSub').textContent, /لا يتحقق/); continue }
    const svg = host.matches('svg') ? host : host.querySelector('svg');
    assert.ok(svg && svg.querySelectorAll('path, line, circle, rect').length > 1, `${id} is empty at ${hash}`);
  }
  assert.ok(page.$('orbit').context.calls > 10, `the orbit is empty at ${hash}`);
  // The controls of the simulators, from one end to the other. None of them changes the page's own times.
  const before = cards(page).join(), link = page.window.location.hash;
  for (const field of page.document.querySelectorAll('.sectionGroup input')) {
    if (!['number', 'range'].includes(field.type) || field.disabled || !field.id) continue;
    const kept = field.value;
    for (const value of [field.min, field.max, '', 'abc', kept]) await page.type(field.id, value);
    assert.ok(field.value !== '' && Number.isFinite(field.valueAsNumber), `#${field.id} was left empty`);
    fields++;
  }
  assert.deepEqual([cards(page).join(), page.window.location.hash], [before, link], 'a simulator changed the page');
  return page;
}
const [cairo] = await Promise.all(['#c=cairo&m=egypt&d=2026-12-21', tromso('2026-06-21', '&est=parallel'), tromso('2026-12-21'),
  '#n=x&lat=-89&lng=-68.3&z=America/Argentina/Ushuaia&m=makkah&d=2026-03-21&est=half&h=9000'].map(whole));

// 2. Every button of the open page answers. Files, search and the device's position have their own checks below.
for (const button of cairo.document.querySelectorAll('button')) {
  if (!button.isConnected || button.disabled || button.type === 'submit' || button.id === 'locate' || button.closest('dialog') || button.hasAttribute('data-export') || button.hasAttribute('data-image')) continue;
  await cairo.click(button);
  buttons++;
}
assert.ok(buttons > 80, `${buttons} buttons`);
await cairo.resize(360);
await cairo.resize(1100);

// 3. The day in Cairo: the date can be moved and typed, the link follows, and the next prayer counts down with the clock.
const day = open({ hash: '#c=cairo&m=egypt' });
await day.wait(100);
assert.deepEqual(cards(day).map(text => text.match(/\d+:\d\d/)[0]), ['5:14', '6:47', '11:53', '2:41', '4:59', '6:23']);
assert.match(day.$('hijriDay').textContent, /12 رجب 1448/);
const left = () => day.$('nextBox').textContent, first = left();
await day.wait(3000);
assert.notEqual(left(), first, 'the countdown stands still');
await day.click('next');
assert.equal(day.$('date').value, '2026-12-22');
assert.match(day.window.location.hash, /d=2026-12-22/);
await day.click('today');
assert.equal(day.$('date').value, '2026-12-21');
await day.type('date', '2026-06-21');
assert.match(cards(day)[4], /7:59/);

// 4. Height, Hijri correction and the minutes of an authority change the tables, the link and the notes together.
await day.type('placeHeight', '1000');
assert.match(cards(day)[4], /8:0[45]/);
assert.match(day.window.location.hash, /h=1000/);
assert.equal(day.$('heightNote').hidden, false);
await day.type('placeHeight', '9001');
assert.equal(day.$('placeHeight').value, '1000');
assert.notEqual(day.$('inputNote').textContent, '');
await day.type('placeHeight', '0');
const hijri = day.$('hijriDay').textContent;
await pick(day, 'hijriShift', '-1');
assert.notEqual(day.$('hijriDay').textContent, hijri);
assert.match(day.$('ramadanBasis').textContent, /تأخيره/);
await pick(day, 'hijriShift', '0');
assert.equal(day.$('usualBox').hidden, true);
await pick(day, 'method', 'turkey');
assert.equal(day.$('usualBox').hidden, false);
await day.click('adjustUsual');
assert.match(day.window.location.hash, /adj=0_-7_5_4_7_0/);
assert.equal(day.$('adjustUsual').disabled, true);
await day.click('adjustReset');
assert.doesNotMatch(day.window.location.hash, /adj=/);
assert.doesNotMatch(day.$('usualNote').textContent, /الرباط/);
await pick(day, 'method', 'morocco');
assert.match(day.$('usualNote').textContent, /الظهر.*5.*الرباط/);
await day.click('adjustUsual');
assert.match(day.window.location.hash, /adj=0_-3_5_0_4_0/);
await day.click('adjustReset');
// The official times of Rabat that day, by its legal clock, once its steady minutes are added.
const rabat = open({ hash: '#c=rabat&m=morocco&adj=0_-3_5_0_4_0' });
await rabat.wait(100);
assert.deepEqual(cards(rabat).map(text => text.match(/\d+:\d\d/)[0]), ['5:54', '7:26', '12:30', '3:04', '5:26', '6:47']);

// 5. High latitudes: dashes without a rule, marked estimates with one, in the cards and the month alike.
const north = open({ hash: tromso('2026-06-21') });
await north.wait(100);
assert.equal(cards(north).filter(text => text.includes(dash)).length, 4, 'only noon and Asr have their signs');
assert.ok(month(north).every(row => row.some(text => text.includes(dash))));
await pick(north, 'missingRule', 'parallel');
assert.match(north.window.location.hash, /est=parallel/);
assert.equal(cards(north).filter(text => text.includes('≈')).length, 5);
assert.ok(month(north).every(row => row.filter(text => text.includes('≈')).length === 5 && !row.some(text => text.includes(dash))));
await pick(north, 'missingRule', 'half');
assert.ok(cards(north).filter(text => text.includes(dash)).length === 4, 'the shares of the night need a night');

// 6. Every table can be printed and saved, and each row of the file has the columns of its header.
const rows = text => { // enough CSV for this check: quoted cells may hold commas, quotes and lines
  const out = [[]];
  for (const [, quoted, bare, end] of text.replace(/^\ufeff/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    out.at(-1).push(quoted?.replaceAll('""', '"') ?? bare);
    if (end !== ',') out.push([]);
    if (end === '') break;
  }
  return out.filter(row => row.length > 1);
};
let files = 0;
for (const page of [cairo, north]) {
  await pick(page, 'missingRule', page === north ? 'parallel' : '');
  for (const button of page.document.querySelectorAll('[data-export]')) {
    if (button.disabled || button.closest('[hidden]')) continue;
    const id = button.dataset.export;
    await page.click(button);
    assert.equal(page.$('exportDialog').open, true, id);
    await page.click('exportCoords');
    if (page.$('exportCSV').disabled) { await page.click('exportClose'); continue }
    await page.click('exportCSV');
    const file = await page.saved(), table = rows(file.text);
    assert.match(file.name, /\.csv$/);
    assert.ok(table.length > 1 && table.every(row => row.length === table[0].length), `${id}: uneven rows in the file`);
    assert.doesNotMatch(file.text, /NaN|undefined|Infinity|\[object/);
    if (!page.$('exportICS').hidden && !page.$('exportICS').disabled) {
      await page.click('exportICS');
      const calendar = (await page.saved()).text.replace(/\r\n /g, '');
      assert.equal(calendar.split('BEGIN:VEVENT').length, calendar.split('END:VEVENT').length);
      // Ramadan falls in February and March here, when every sign occurs even in the north.
      assert.equal(/تقديري/.test(calendar), page === north && id !== 'ramadan', `${id}: marks of estimates`);
    }
    const printed = page.window.printed;
    await page.click('exportPrint');
    assert.equal(page.window.printed, printed + 1);
    assert.ok(page.window.sheets.length > 100 && !page.$('exportDialog').open, `${id}: nothing to print`);
    assert.equal(page.$('printSheets').children.length, 0, 'the sheets stay after printing');
    files++;
  }
}
assert.ok(files > 35, `${files} tables`);
// The whole year, then no prayer chosen: the files wait for a choice.
await north.click(north.document.querySelector('[data-export="month"]'));
await pick(north, 'exportPeriod', 'year');
await north.click('exportCSV');
assert.equal(rows((await north.saved()).text).length, 366);
for (const key of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) await north.click('pick-' + key);
assert.ok(north.$('exportCSV').disabled && north.$('exportPrint').disabled && north.$('exportICS').disabled);
await north.click('exportClose');

// 7. Every drawing can be saved as an image, on its own and with its title.
let images = 0;
for (const button of cairo.document.querySelectorAll('[data-image]')) {
  const count = cairo.downloads.length, { image, format } = button.dataset;
  await cairo.click(button);
  await cairo.wait(50);
  assert.equal(cairo.$('imageStatus').textContent, '', `${image} as ${format} failed`);
  assert.equal(cairo.downloads.length, count + 1, `${image} as ${format} gave no file`);
  const file = await cairo.saved();
  assert.ok(file.name.endsWith('.' + format) && file.text.length > 0);
  if (format === 'svg') assert.match(file.text, /^<svg[^>]*viewBox="0 0 [\d. ]+"[\s\S]*<title>[^<]+<\/title>[\s\S]*<\/svg>$/, image);
  images++;
}
assert.ok(images > 50, `${images} images`);

// 8. The stored places answer at once and without the Internet. The service only adds to them, and only after a pause.
const results = page => texts(page.$('found').children);
const offline = open({ hash: '#c=cairo&m=egypt' });
await offline.wait(100);
offline.$('q').value = 'طنجة'; offline.$('q').fire('input');
assert.equal(results(offline).length, 1);
assert.equal(offline.requests.length, 0);
await offline.wait(600);
assert.equal(offline.requests.length, 1);
assert.equal(results(offline).length, 1, 'a failed search keeps the stored places');
assert.match(offline.$('findNote').textContent, /القائمة المحفوظة/);
await offline.click(offline.$('found').querySelector('button'));
assert.match(offline.$('placeNote').textContent + offline.document.body.textContent, /طنجة/);
assert.match(offline.window.location.hash, /z=Africa/);
assert.equal(offline.$('method').value, 'morocco');
assert.equal(offline.$('found').hidden, true);
offline.$('q').value = 'قرية لا يعرفها أحد'; offline.$('q').fire('input');
await offline.wait(600);
assert.equal(offline.$('found').hidden, true);
assert.match(offline.$('findNote').textContent, /تعذر البحث/);

const reply = [{ name: 'طنجة', latitude: 35.7673, longitude: -5.7998, timezone: 'Africa/Casablanca', country_code: 'MA', country: 'المغرب' },
  { name: 'طنجة الأخرى', latitude: 10, longitude: 10, timezone: 'Africa/Lagos', country_code: 'NG', country: 'نيجيريا' },
  { name: 'القطب', latitude: 89.9, longitude: 0, timezone: 'UTC', country_code: 'XX' }, { name: 'بلا ساعة', latitude: 1, longitude: 1, timezone: 'Mars/Base', country_code: 'XX' }];
const online = open({ hash: '#c=cairo&m=egypt', answer: async url => { assert.equal(url.host, 'geocoding-api.open-meteo.com'); return { results: reply } } });
await online.wait(100);
online.$('q').value = 'طنجة'; online.$('find').fire('submit');
await online.wait(100);
assert.equal(results(online).length, 2, 'the same city twice, or a place that cannot be calculated');
await online.click(online.$('found').lastElementChild.querySelector('button'));
assert.equal(online.$('method').value, 'mwl');
assert.match(online.window.location.hash, /lat=10&lng=10/);

// 9. The device's position, a refused one, and coordinates typed by hand: none of them reaches the link.
const located = open({ position: { latitude: 30.12345678, longitude: 31.2 } });
await located.wait(100);
await located.click('locate');
assert.equal(located.$('city').value, 'other');
assert.doesNotMatch(located.window.location.hash, /lat=|30\.12/);
await day.click('locate');
assert.equal(day.$('city').value, 'cairo');
await pick(day, 'city', 'other');
await day.type('lat', '69.65');
assert.equal(day.$('lat').value, '69.65');
await day.type('lat', '89.5');
assert.equal(day.$('lat').value, '69.65');
assert.doesNotMatch(day.window.location.hash, /lat=/);

// 10. What the device keeps comes back on the next visit, favourites included, and goes away when asked.
const visit = open({ hash: '#c=makkah&m=makkah' });
await visit.wait(100);
assert.equal(visit.store.size, 0, 'nothing is kept before the user asks');
await visit.type('placeHeight', '400');
await pick(visit, 'hijriShift', '1');
await visit.click('favAdd');
await visit.click('remember');
const back = open({ stored: Object.fromEntries(visit.store) });
await back.wait(100);
assert.deepEqual([back.$('city').value, back.$('placeHeight').value, back.$('hijriShift').value], ['makkah', '400', '1']);
await pick(back, 'city', 'cairo');
assert.equal(back.$('placeHeight').value, '0', 'the height stays with its place');
await back.click(back.$('favList').querySelector('button'));
assert.deepEqual([back.$('city').value, back.$('placeHeight').value], ['makkah', '400']);
await back.click('remember');
assert.equal(back.store.get('prayer-times.choices') ?? null, null);

// 11. A link with bad values opens the page all the same and says what was wrong.
const bad = open({ hash: '#c=nowhere&m=none&h=99999&hj=9&est=x&adj=1&d=2026-13-40' });
await bad.wait(100);
assert.equal(cards(bad).length, 6);
for (const word of ['المدينة', 'طريقة الحساب', 'التاريخ الهجري', 'قاعدة التقدير', 'دقائق الاحتياط']) assert.match(bad.$('inputNote').textContent, new RegExp(word));

console.log(`Page verified: ${charts.length + 1} drawings in 4 places, ${fields} fields, ${buttons} buttons, ${files} tables saved and printed, ${images} images.`);
