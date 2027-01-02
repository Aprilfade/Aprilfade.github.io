'use strict';
// node releases/check.cjs [path to the read-only PCM26 checkout]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('index.html');
const repo = 'https://github.com/Aprilfade/pcm2026-zh';
const releases = repo + '/releases';
const tagged = tag => releases + '/tag/' + tag;
const products = [
  // Card, HANDOVER row, version, confirmed release tag (if any).
  ['zh', '汉化补丁', 'v0.8.6-preview'],
  ['paimon', '派蒙助手', 'v2.11'],
  ['nego-mod', 'nego-mod', 'v1.3.0', 'nego-v1.3.0'],
  ['challenge-mod', 'challenge-mod', 'v2.0.0', 'challenge-v2.0.0'],
  ['supermod', '超级 Mod', '规划中'],
];
const coverage = '5435/5563';
const laterZh = 'v0.8.7-preview';
const laterNego = 'nego-v1.4.0';

function links(markup) {
  return [...markup.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(([, url, label]) => [url, label.trim()]);
}
const nav = read('../index.html').match(/<nav\b[^>]*aria-label="主导航"[^>]*>[\s\S]*?<\/nav>/)?.[0];
assert.ok(nav, 'Missing homepage navigation');
assert.deepEqual(links(nav).filter(([url]) => url === './releases/'), [['./releases/', '发布 / 下载']]);
assert.match(html, /rel="canonical" href="https:\/\/aprilfade\.github\.io\/releases\/"/);
assert.doesNotMatch(html, /<script\b|\bdownload\b|\b20\d\d[-年/]\d{1,2}[-月/]|file:\/\/|[a-z]:[\\/](?!\/)/i);

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate ID');
for (const [, id] of html.matchAll(/(?:aria-labelledby="|href="#)([^"]+)"/g)) {
  assert.ok(ids.includes(id), 'Unknown target ' + id);
}
const external = new Set([repo, releases, tagged(laterNego)]);
const cards = [...html.matchAll(/<article id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
assert.equal(cards.length, products.length);
for (const [id, , version, tag] of products) {
  const card = cards.find(match => match[1] === id)?.[2];
  assert.ok(card, 'Missing card ' + id);
  assert.match(card, /<h2\b[^>]*>[^<]+<\/h2>/, id);
  assert.match(card, /<p>.+。<\/p>/, id);
  const destinations = [[repo, '项目仓库']];
  if (id === 'supermod') {
    assert.ok(card.includes(version), id);
    assert.doesNotMatch(card, /v\d+\.|下载/);
  } else {
    assert.equal(card.match(/<code>([^<]+)<\/code>/)?.[1], version, id);
    const url = tag ? tagged(tag) : releases;
    external.add(url);
    destinations.unshift([url, tag || 'GitHub Releases']);
  }
  if (id === 'zh') assert.ok(card.includes(coverage), 'Translation count');
  assert.deepEqual(links(card), destinations, id + ' links and visible tag');
}
const notes = html.match(/<details>[\s\S]*?<\/details>/)?.[0];
assert.ok(notes, 'Missing later versions');
assert.deepEqual(links(notes), [[releases, '汉化 ' + laterZh], [tagged(laterNego), laterNego]]);
for (const [url] of links(html)) {
  if (url.startsWith('#')) continue;
  if (url.startsWith('../') || url.startsWith('./')) {
    const file = url.split(/[?#]/)[0];
    const target = path.join(__dirname, file, file.endsWith('/') ? 'index.html' : '');
    assert.ok(fs.existsSync(target), 'Missing local page ' + url);
  } else {
    assert.ok(external.has(url), 'Unexpected external link ' + url);
  }
}
console.log('Release cards, versions, tags and homepage entry passed.');

const root = process.argv[2];
if (root) {
  const source = file => fs.readFileSync(path.join(root, file), 'utf8');
  const handover = source('HANDOVER.md').replaceAll('**', '');
  const rows = handover.split(/\r?\n/).filter(line => line.startsWith('|'));
  for (const [id, name, version, tag] of products) {
    const row = rows.find(line => line.split('|')[1].trim().startsWith(name));
    assert.ok(row, 'HANDOVER.md missing ' + name);
    const cell = row.split('|')[2].trim().split('（')[0];
    assert.equal(cell, version, 'HANDOVER.md ' + id);
    if (id === 'zh') assert.ok(row.includes(coverage), 'HANDOVER.md coverage');
    if (tag) assert.ok(row.includes('GitHub Release `' + tag + '`'), 'HANDOVER.md ' + tag);
  }
  assert.ok(handover.includes('`' + repo + '`'), 'HANDOVER.md repository');
  const evidence = {
    'README.md': ['[Releases](' + releases + ')', tagged(laterNego), tagged('challenge-v2.0.0'),
      '派蒙助手发布包 | **v2.11**', '尚未发布 GitHub Release'],
    'CHANGELOG.md': ['# v0.8.6-preview', coverage],
    'docs/RELEASE_NOTES.md': [laterZh, 'Dansk'],
    'paimon-assistant/README.md': ['## v2.11', '赛后采访'],
    'nego-mod/RELEASE_NOTES.md': ['Mod v1.3.0', 'Mod v1.4.0', '多队并行续谈'],
    'RELEASE_NOTES.md': ['PCM26-Challenge-Native v2.0.0', 'gh release create challenge-v2.0.0', '与 nego-mod 互斥'],
    'challenge-mod/CHANGELOG.md': ['2.0.0 终版'],
    'supermod/CHANGELOG.md': ['未发布 GitHub Release'],
  };
  for (const [file, terms] of Object.entries(evidence)) {
    const doc = source(file);
    for (const term of terms) assert.ok(doc.includes(term), file + ' missing ' + term);
  }
  console.log('Checked HANDOVER rows and 8 supporting documents against the release catalogue.');
}
