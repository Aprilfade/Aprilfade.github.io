'use strict';
// Run from the repository root with node tests/qqbot-integrity.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const home = read('index.html');
const project = read('qqbot/index.html');
const destination = /<a\b[^>]*\bhref=["']\.\/qqbot\/["'][^>]*>[^<]*QQBot/i;
assert.match(home.match(/<nav\b[^>]*class="site-nav"[\s\S]*?<\/nav>/)?.[0] || '', destination, 'Home navigation');
assert.match(home.match(/<section\b[^>]*id="archive"[\s\S]*?<\/section>/)?.[0] || '', destination, 'Home projects');
assert.match(project, /href="\.\.\/#archive"/, 'Return to projects');
assert.match(read('sitemap.xml'), /\/qqbot\/<\/loc>/, 'Sitemap');

let references = 0;
function localFile(from, value) {
  const url = new URL(value, 'https://local.invalid/' + from);
  if (url.origin !== 'https://local.invalid') return;
  const target = decodeURIComponent(url.pathname.slice(1)) + (url.pathname.endsWith('/') ? 'index.html' : '');
  const absolute = path.resolve(root, target);
  assert.ok(absolute.startsWith(root + path.sep) && fs.statSync(absolute, { throwIfNoEntry: false })?.isFile(),
    from + ' → ' + value);
  if (url.hash && target.endsWith('.html')) {
    assert.ok(read(target).includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'), from + ' → ' + value);
  }
  references++;
  return target;
}

const scripts = new Set(['assets/site-enhancements.js']);
for (const [file, html] of [['index.html', home], ['qqbot/index.html', project]]) {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size, file + ' has duplicate IDs');
  for (const [, value] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) localFile(file, value);
  for (const [, list] of html.matchAll(/\s(?:imagesrcset|srcset)="([^"]+)"/g)) {
    for (const item of list.split(',')) localFile(file, item.trim().split(/\s+/)[0]);
  }
  let structured = 0;
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = attrs.match(/\bsrc="([^"]+)"/)?.[1];
    if (src) {
      const local = localFile(file, src);
      if (local) scripts.add(local);
    } else if (attrs.includes('application/ld+json')) {
      const data = JSON.parse(body);
      if (html === project) assert.equal(data.name, 'QQBot');
      structured++;
    } else {
      new vm.Script(body, { filename: file });
    }
  }
  assert.ok(structured, file + ' needs JSON-LD');
}
for (const file of scripts) new vm.Script(read(file), { filename: file });
const css = 'qqbot/qqbot.css';
for (const [, url] of read(css).matchAll(/url\(\s*["']?([^"')\s]+)/g)) localFile(css, url);
const shots = [...project.matchAll(/<figure id="([^"]+)">/g)].map(m => m[1]);
assert.ok(shots.length >= 3, 'Missing screenshots');
for (const id of shots) assert.ok(project.includes('aria-controls="' + id + '"'), 'Missing control for ' + id);
console.log('PASS QQBot and homepage: ' + references + ' local references, JSON-LD, ' + scripts.size + ' scripts, ' + shots.length + ' screenshots.');
