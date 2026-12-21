// SPDX-License-Identifier: GPL-3.0-or-later
// Puts the page, its stylesheet and its scripts in one HTML file: node build.mjs [output]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');

export function bundle(read = source) {
  // An inline script or style ends at its closing tag, wherever the text of that tag appears.
  const inline = (path, tag) => {
    const text = read(path).trimEnd();
    if (new RegExp(`</${tag}|<!--`, 'i').test(text)) throw new Error(`${path} contains text that would end its <${tag}> element`);
    return text;
  };
  const scripts = [];
  const page = read('index.html')
    .replace(/^<!-- ملفات محلية.*-->\n/m, '')
    .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, path) => `<style>\n${inline(path, 'style')}\n</style>`)
    // Inline scripts cannot be deferred, so they run in the same order after the page's elements.
    .replace(/<script defer src="([^"]+)"><\/script>\n/g, (_, path) => {
      scripts.push(`<script>\n${inline(path, 'script')}\n</script>\n`);
      return '';
    })
    .replace(/<\/body>/, () => scripts.join('') + '</body>');
  const left = page.match(/<script[^>]*\bsrc=[^>]*>|<link\b[^>]*\brel="stylesheet"[^>]*>/);
  if (!scripts.length || left) throw new Error(`A linked file was not included: ${left?.[0] ?? 'no scripts found'}`);
  return page;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = resolve(process.argv[2] ?? 'dist/prayer-times.html'), page = bundle();
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, page);
  console.log(`${target}: ${Math.round(Buffer.byteLength(page) / 1024)} KB`);
}
