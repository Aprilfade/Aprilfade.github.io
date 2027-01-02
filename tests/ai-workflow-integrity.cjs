'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

const home = read('index.html');
const page = read('ai/index.html');
const canonical = 'https://aprilfade.github.io/ai/';
const nav = home.match(/<div\b[^>]*id="primaryNavLinks"[^>]*>([\s\S]*?)<\/div>/)?.[1];
const archive = [...home.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)]
  .map(match => match[0]).find(html => html.includes('id="aiTools"'));
for (const [name, block] of [['nav', nav], ['archive', archive]]) {
  assert.ok(block, 'Missing ' + name);
  assert.equal(block.split('href="./ai/"').length - 1, 1, 'Expected one AI link in ' + name);
}
assert.ok(page.includes('<link rel="canonical" href="' + canonical + '">'));
assert.equal(read('sitemap.xml').split('<loc>' + canonical + '</loc>').length - 1, 1);
assert.match(page, /href="\.\.\/#archive"/);

const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs');
for (const [, refs] of page.matchAll(/(?:aria-labelledby="|href="#)([^"]+)"/g)) {
  for (const id of refs.split(/\s+/)) assert.ok(ids.includes(id), 'Missing #' + id);
}
for (const [, attrs, source] of page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (attrs.trim() === 'type="application/ld+json"') assert.equal(JSON.parse(source)['@type'], 'Article');
  else new vm.Script(source);
}
for (const [tag] of page.matchAll(/<(?:link|img|script)\b[^>]*>/g)) {
  if (tag.includes('rel="canonical"')) continue;
  const ref = tag.match(/(?:href|src)="([^"]+)"/)?.[1];
  if (!ref) continue;
  assert.match(ref, /^\.\.?\//, 'The notes should render without external services');
  assert.ok(read(path.join('ai', ref)).length, ref);
}
const names = [...archive.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m => m[1]);
const entries = [...page.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(m => m[1]);
assert.ok(names.length);
assert.deepEqual(entries.map(entry => entry.match(/<h3>([^<]+)<\/h3>/)?.[1]), names);
for (const entry of entries) assert.match(entry, /<p>[^<]+。[^<]+。<\/p>/, 'Include a use and a note');
assert.match(page, /<h2\b[^>]*>工作方式<\/h2>/);
console.log('PASS AI workflow: both entries, canonical, sitemap, references and ' + names.length + ' notes.');
