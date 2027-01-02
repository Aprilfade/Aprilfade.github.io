'use strict';
// From the site root, after refreshing the guide, sitemap and search index.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(__dirname);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('colophon/index.html');
const collect = (s, re) => Array.from(s.matchAll(re), m => m[1]);
const archive = read('index.html').match(/<section\b[^>]*id="archive"[^>]*>[\s\S]*?<\/section>/)?.[0];
assert.equal(archive?.match(/<a href="\.\/colophon\/">这座站怎么搭的/g)?.length, 1, '首页项目区入口');
assert.match(html, /<h1>这座站怎么搭的<\/h1>/);
assert.match(html, /href="\.\.\/assets\/site\.css"/);
assert.match(read('colophon/colophon.css'), /var\(--home-forest-deep\)/);
assert.doesNotMatch(html, /<(?:script|iframe|base)\b/i);

const ids = collect(html, /\sid="([^"]+)"/g);
assert.equal(new Set(ids).size, ids.length, '重复 ID');
const sections = collect(html, /<section id="([^"]+)"/g);
const contents = html.match(/<nav class="contents"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert.deepEqual(collect(contents, /href="#([^"]+)"/g), sections, '章节顺序');
const evidence = {
  structure: ['GitHub Pages', 'colophon/index.html', 'assets/site.css'],
  'search-index': ['scripts/build-search-index.cjs', 'search-index.json', 'assets/site-search.js'],
  maps: ['scripts/build-sitemap.cjs', 'scripts/build-site-guide.cjs', 'scripts/build-site.cjs'],
  journal: ['CHANGELOG.md', 'changelog/check.cjs', 'scripts/build-feeds.cjs'],
  checks: ['tests/link-integrity.cjs', 'tests/site-search-integrity.cjs', 'tests/site-matrix.cjs'],
  directory: ['.github/workflows/', 'scripts/', 'tests/']
};
assert.deepEqual(sections, Object.keys(evidence));
for (const [id, names] of Object.entries(evidence)) {
  const part = html.split('<section id="' + id + '"')[1].split('</section>')[0];
  for (const name of names) {
    assert.ok(part.includes(name), id + ' 缺少 ' + name);
    if (name !== 'GitHub Pages') assert.ok(fs.existsSync(path.join(root, name)), name);
  }
}
for (const [workflow, step] of [
  ['site-quality', 'node tests/site-search-integrity.cjs'],
  ['browser-smoke', 'node tests/site-matrix.cjs'],
  ['lighthouse', 'npx lighthouse'],
  ['live-pages-smoke', 'pages build and deployment'],
  ['publish-release', 'workflow_dispatch:'],
  ['release-notes-sync', 'RELEASE_NOTES_v0.6.0.md']
]) {
  const file = workflow + '.yml';
  assert.ok(html.includes(file) && read('.github/workflows/' + file).includes(step), file);
}

const portals = fs.readdirSync(root, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
  .map(d => d.name).filter(name => fs.existsSync(path.join(root, name, 'index.html'))).sort();
const list = html.match(/<ul class="portals">([\s\S]*?)<\/ul>/)[1];
const links = collect(list, /<a href="([^"]+)"/g).sort();
assert.deepEqual(links, portals.map(p => p === 'colophon' ? '#page-top' : '../' + p + '/').sort(), '一级子站清单');
for (const file of ['404.html', 'sitemap.html']) assert.ok(read(file).includes('href="/colophon/"'), file);
const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
assert.equal(new URL(canonical).pathname, '/colophon/');
assert.ok(read('sitemap.xml').includes('<loc>' + canonical + '</loc>'), 'XML 地图');
const index = JSON.parse(read('search-index.json'));
const urls = index.filter(e => e.site === 'colophon').map(e => e.url);
assert.deepEqual(urls, ['/colophon/', ...sections.map(id => '/colophon/#' + id)]);
const { search } = require('../assets/site-search.js');
assert.equal(search(index, '站内搜索索引')[0]?.url, '/colophon/#search-index');
console.log('PASS: homepage, ' + sections.length + ' sections, 6 workflows, ' + portals.length +
  ' portals, both maps, 404 and ' + urls.length + ' search targets.');
