import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { bundle } from '../build.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('index.html'), page = bundle();
const paths = [...source.matchAll(/<script defer src="([^"]+)"/g)].map(m => m[1]);

// One file holds every script in its order after the page's elements, and the whole stylesheet in the head.
const inline = [...page.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)];
assert.equal(inline.length, paths.length);
for (const [i, path] of paths.entries()) {
  assert.equal(inline[i][1], read(path).trimEnd(), path);
  new Script(inline[i][1], { filename: path });
}
assert.ok(inline[0].index > page.indexOf('id="printSheets"'));
assert.ok(page.indexOf(read('css/style.css').trimEnd()) < page.indexOf('</head>'));
// The rest of the page is unchanged, and nothing local is left to load.
const body = text => text.slice(text.indexOf('<body>'), text.indexOf('<div id="printSheets">'));
assert.equal(body(page), body(source));
assert.doesNotMatch(page, /<script[^>]+src=|<link\b[^>]*stylesheet/);
assert.match(page, /^<!DOCTYPE html>\n<!-- Copyright/);

// A script that would end its own element, or a page that links a file in another way, stops the build.
const replaced = (path, text) => name => name === path ? text : read(name);
assert.throws(() => bundle(replaced('js/ui.js', 'const x = "</script>";')), /js\/ui\.js/);
assert.throws(() => bundle(replaced('css/style.css', '/* </style> */')), /style\.css/);
assert.throws(() => bundle(replaced('index.html', source.replace('<script defer src="js/ui.js">', '<script async src="js/ui.js">'))), /ui\.js/);
// Text such as $& in a script is copied as it is.
assert.ok(bundle(replaced('js/ui.js', "'$& $1 $$'")).includes("'$& $1 $$'"));
console.log(`Single-file page checked: ${paths.length} scripts in order, ${Math.round(Buffer.byteLength(page) / 1024)} KB.`);
