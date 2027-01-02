'use strict';
// Run from anywhere with node tests/teyvat-integrity.cjs. No archive or server required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const origin = 'https://local.invalid/';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const text = s => typeof s === 'string' && s.trim() && !s.includes('\uFFFD');
let references = 0;
function local(from, raw) {
  assert(!/^(?:[a-z]+:|\/|\\)/i.test(raw), '应使用相对路径 ' + raw);
  const url = new URL(raw, origin + from);
  let file = decodeURIComponent(url.pathname.slice(1));
  if (!file || file.endsWith('/')) file += 'index.html';
  let dir = root;
  for (const piece of file.split('/')) {
    assert(fs.readdirSync(dir).includes(piece), from + ' → ' + raw + ' 缺少文件或大小写不符');
    dir = path.join(dir, piece);
  }
  assert(fs.statSync(dir).isFile(), from + ' → ' + file);
  references++;
  return file;
}
const data = 'teyvat/data/';
const jsonFiles = fs.readdirSync(path.join(root, data)).sort();
const expected = ['catalog.json', 'terms.json', ...Array.from({ length: 8 }, (_, i) => 'volume-' + (i + 1) + '.json')];
assert.deepEqual(jsonFiles, expected, '目录、词条和八卷正文');
const files = new Map();
let bytes = 0;
for (const name of jsonFiles) {
  const raw = read(data + name);
  assert(text(raw), name);
  bytes += Buffer.byteLength(raw);
  try {
    files.set(data + name, JSON.parse(raw));
  } catch (error) {
    throw new Error(name + ' 无法解析：' + error.message);
  }
}
assert(bytes < 128 * 1024, '超出精简版数据预算，请检查是否误带原始数据');
const { date, volumes, acts, pending } = files.get(data + 'catalog.json');
const terms = files.get(data + 'terms.json');
assert.match(date, /^\d{4}-\d\d-\d\d$/);
assert.equal(volumes.length, 8);
assert.equal(acts.length, 50);
assert.deepEqual(pending, { chapter: '第七章', act: '第三–六幕', region: '至冬', version: '7.1–7.2' });
assert.equal(acts[0].act, '前置引导');
assert.deepEqual(acts.filter(a => a.chapter === '间章').map(a => a.id), ['3539', '4121', '5794', '505457']);
assert.deepEqual(acts.filter(a => a.act === '第十幕').map(a => a.id), ['508772', '508783']);
assert.equal(acts.at(-1).id, '509534');
const ids = new Set(acts.map(a => a.id));
assert.equal(ids.size, acts.length);
const names = new Set(terms.map(t => t.name));
assert.equal(names.size, 51);
assert.equal(terms.length, names.size);
assert.equal(terms.filter(t => t.kind === '人物').length, 32);
assert.equal(terms.filter(t => t.kind === '世界观').length, 19);
assert.equal(terms.filter(t => t.profile).length, 28);
const reverse = new Map(terms.map(t => [t.name, []]));
let quotes = 0, summaryOnly = 0;
const counts = [4, 4, 7, 7, 6, 8, 12, 2];
let position = 0;
for (const [index, volume] of volumes.entries()) {
  assert.equal(volume.number, index + 1);
  assert([volume.name, volume.region, volume.period, volume.lead].every(text));
  const name = local('teyvat/index.html', volume.file);
  assert.equal(name, data + 'volume-' + volume.number + '.json');
  const bodies = files.get(name);
  const slice = acts.slice(position, position + counts[index]);
  position += counts[index];
  assert.deepEqual(Object.keys(bodies).sort(), slice.map(a => a.id).sort(), name);
  for (const a of slice) {
    assert.equal(a.volume, volume.number);
    assert.match(a.id, /^\d+$/);
    assert([a.title, a.chapter, a.act, a.region, a.version].every(text), a.id);
    assert(a.chapter === volume.name || a.chapter === '间章', a.title);
    const b = bodies[a.id];
    assert(b.paragraphs.length && b.paragraphs.every(text), a.title);
    if (a.id !== '501207') assert(text(b.hook), a.title);
    assert(Array.isArray(b.quotes) && b.quotes.every(q => Array.isArray(q) && q.length === 2 && q.every(text)), a.title);
    quotes += b.quotes.length;
    if (!b.quotes.length) summaryOnly++;
    assert(b.terms.length && b.terms.length === new Set(b.terms).size, a.title);
    for (const term of b.terms) {
      assert(names.has(term), a.title + ' → ' + term);
      reverse.get(term).push(a.id);
    }
    local('teyvat/index.html', './act.html?id=' + a.id);
  }
}
assert.equal(summaryOnly, 7);
assert.equal(quotes, 100);
for (const t of terms) {
  assert(text(t.name) && text(t.text) && t.aliases.every(text), t.name);
  if (t.profile) {
    assert.match(t.profile.id, /^\d+$/);
    assert(text(t.profile.title) && text(t.profile.group));
  }
  assert(t.acts.length > 0, t.name);
  assert.deepEqual(t.acts, reverse.get(t.name), t.name + ' 关联任务不一致');
  local('teyvat/act.html', './entries.html?name=' + encodeURIComponent(t.name));
}

const home = read('index.html');
for (const fragment of [/<nav class="site-nav"[\s\S]*?<\/nav>/, /<section\b[^>]*id="archive"[\s\S]*?<\/section>/]) {
  assert.match(home.match(fragment)?.[0] || '', /href="\.\/teyvat\/">提瓦特/);
}
local('index.html', './teyvat/');
for (const page of ['index', 'chapters', 'act', 'entries']) {
  const file = 'teyvat/' + page + '.html';
  const html = read(file);
  assert(html.includes('data-page="' + page + '"') && html.includes('src="./story.js"') && html.includes('href="./story.css"'));
  const canonical = '<link rel="canonical" href="https://aprilfade.github.io/' + file.replace(/index\.html$/, '') + '">';
  assert.ok(html.includes(canonical), file + ' canonical');
  for (const [, url] of html.replace(canonical, '').matchAll(/\b(?:href|src|poster|action)=["']([^"']+)["']/g)) {
    const target = local(file, url);
    const link = new URL(url, origin + file);
    if (link.hash) assert(read(target).includes('id="' + link.hash.slice(1) + '"'), url);
    if (target === 'teyvat/act.html' && !url.startsWith('#')) assert(ids.has(link.searchParams.get('id')), url);
  }
}
const css = read('teyvat/story.css');
assert(!css.includes('@import'));
for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) local('teyvat/story.css', url);
const js = read('teyvat/story.js');
new vm.Script(js);
for (const [, url] of js.matchAll(/['"](\.{1,2}\/[^'"]*)['"]/g)) local('teyvat/index.html', url);
assert(!/\bfetch\(\s*['"]https?:/.test(js));
console.log('提瓦特校验通过 · 8 卷，50 条任务及 1 行待补，' + quotes + ' 段对白，51 条词条，'
  + files.size + ' 份 JSON 共 ' + bytes + ' B，' + references + ' 处本地引用。');
