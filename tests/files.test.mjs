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

const targets = [...page.matchAll(/data-section="([^"]+)"/g)].map(m => m[1]);
const sections = [...page.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(targets, ['settings', ...sections], 'Navigation must cover the sections in page order');
const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
for (const id of targets) assert.equal(ids.filter(value => value === id).length, 1, `Missing or duplicate target: ${id}`);
