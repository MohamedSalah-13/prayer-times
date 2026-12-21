import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';

// Check that copying index.html with css/ and js/ is enough to load the page.
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const page = read('index.html');
assert.match(page, /<link\b[^>]*href="css\/style\.css"/);
assert.ok(read('css/style.css').trim());

const scripts = [...page.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)];
const paths = scripts.map(([, path]) => path);
const files = readdirSync(new URL('js/', root)).filter(name => name.endsWith('.js'));
assert.deepEqual([...paths].sort(), files.map(name => 'js/' + name).sort());
assert.equal(paths.at(-1), 'js/app.js');
for (const [tag, path] of scripts) {
  assert.match(tag, /\bdefer\b/);
  assert.doesNotMatch(tag, /\basync\b|type="module"/);
  new Script(read(path), { filename: path });
}
console.log(`Local stylesheet and ${paths.length} browser scripts checked.`);

// Navigation labels are taken directly from the sections in each group.
const groups = [...page.matchAll(/^<details class="sectionGroup" id="([^"]+)"( open)?>([\s\S]*?)^<\/details>/gm)];
const expected = {
  daily: ['times', 'night', 'monthly', 'fasting'],
  astronomy: ['stepsSection', 'compare', 'science'],
  analysis: ['annual', 'effects', 'allTimes', 'extremes', 'verify'],
  simulators: ['sunPath', 'dome', 'twilight', 'shadow', 'zenith', 'coordinates', 'elevation', 'refraction', 'combined', 'latitudes', 'seasons', 'analemma'],
  location: ['cities', 'worldMap', 'qibla'],
};
assert.deepEqual(groups.map(m => m[1]), Object.keys(expected));
for (const [, key, open, body] of groups) {
  assert.equal(Boolean(open), key === 'daily');
  assert.match(body, /<summary>[\s\S]*?class="groupName">[^<]+<\/span>/);
  const labels = [...body.matchAll(/<section id="([^"]+)"[^>]*data-label="([^"]+)"/g)];
  assert.deepEqual(labels.map(m => m[1]), expected[key], key);
  assert.equal(new Set(labels.map(m => m[2])).size, labels.length);
}
const sections = [...page.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(sections, Object.values(expected).flat(), 'All sections must have a group and a label');
for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(sections.includes(id), id);
assert.match(page, /data-section="settings"/);
// The simple view keeps the daily sections and the Qibla.
const simple = [...page.matchAll(/<section id="([^"]+)" data-simple /g)].map(m => m[1]);
assert.deepEqual(simple, [...expected.daily, 'qibla']);
const targets = ['settings', 'sectionNav', 'sectionList', 'sectionToggle', 'expandGroups', 'collapseGroups', ...Object.keys(expected), ...sections];
const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
for (const id of targets) assert.equal(ids.filter(value => value === id).length, 1, `Missing or duplicate target: ${id}`);
console.log(`Navigation checked for ${sections.length} sections in ${groups.length} groups.`);
