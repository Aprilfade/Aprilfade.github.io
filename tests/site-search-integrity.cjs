'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('../scripts/build-search-index.cjs');
const { search } = require('../assets/site-search.js');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const index = json('search-index.json');
const origin = 'https://aprilfade.github.io';
assert.ok(Array.isArray(index) && index.length, '搜索索引为空');
assert.ok(JSON.stringify(build()) === JSON.stringify(index), '索引过期，请运行 node scripts/build-search-index.cjs');

// Include the IDs created by the destination pages after their data loads.
const catalog = json('teyvat/data/catalog.json');
const dynamic = new Map([
  ['/pcm26/history/', json('pcm26/data/research-history.json').records.map(r => 'record-' + r.record)],
  ['/pcm26/workbench/', json('pcm26/data/research-tasks.json').tasks.map(t => t.id)],
  ['/teyvat/', catalog.volumes.map(v => 'v' + v.number)],
  ['/teyvat/timeline3d.html', json('teyvat/timeline3d/chapters.json').chapters.map(c => c.id)]
]);
const names = json('teyvat/data/terms.json').map(t => t.name);
const urls = new Set(index.map(r => r.url));
const seen = new Set();
for (const entry of index) {
  const { site, url, title, summary, keywords } = entry;
  assert.ok(site && title && title.length <= 96 && summary.length <= 176 && keywords.length <= 168, url);
  assert.doesNotMatch(title + summary + keywords, /<\/?(?:div|script|style|span|svg|p|h1)\b|[\ud800-\udfff]/iu);
  assert.ok(!seen.has(url + '\n' + title), '重复记录 ' + url);
  seen.add(url + '\n' + title);
  const target = new URL(url, origin);
  assert.equal(target.origin, origin);
  assert.ok(/^\/(?!\/)/.test(url) && target.pathname !== '/search.html', url);
  const file = decodeURIComponent(target.pathname.slice(1)) + (target.pathname.endsWith('/') ? 'index.html' : '');
  let dir = root;
  for (const part of file.split('/')) {
    assert.ok(fs.readdirSync(dir).includes(part), '文件名或大小写不符 ' + url);
    dir = path.join(dir, part);
  }
  assert.ok(fs.statSync(dir).isFile(), url);
  if (target.hash) {
    const id = decodeURIComponent(target.hash.slice(1));
    const ids = [...read(file).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .matchAll(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(m => m[1] || m[2] || m[3]);
    assert.ok(ids.includes(id) || dynamic.get(target.pathname)?.includes(id), '不存在的锚点 ' + url);
  }
  if (target.pathname === '/teyvat/act.html') {
    const act = catalog.acts.find(a => a.id === target.searchParams.get('id'));
    assert.ok(act && json('teyvat/' + catalog.volumes[act.volume - 1].file)[act.id], url);
  }
  if (target.pathname === '/teyvat/entries.html' && target.search) {
    assert.ok(names.includes(target.searchParams.get('name')), url);
  }
}
for (const act of catalog.acts) assert.ok(urls.has('/teyvat/act.html?id=' + act.id), act.title);
for (const name of names) assert.ok(urls.has('/teyvat/entries.html?name=' + encodeURIComponent(name)), name);
for (const [q, expected] of [
  ['旅者档案', '/'], ['OBS Studio', '/#groups'], ['hIrEsTaFF', '/pcm26/functions/#fn-HireStaff'],
  ['０ｘ８０１ firstname', '/pcm26/fields/#field-0x801'], ['派蒙助手', '/releases/#paimon'],
  ['巴巴托斯', '/teyvat/entries.html?name=' + encodeURIComponent('温迪')],
  ['星落湖 安柏', '/teyvat/act.html?id=399'], ['Docker Compose', '/qqbot/#deploy'],
  ['场控词库', '/ds-proxy/#features'], ['libass', '/bililive/#parallel'],
  ['二次函数', '/exesystem/'], ['试卷 DeepSeek', '/ai/']
]) assert.ok(search(index, q).slice(0, 5).some(r => r.url === expected), q + ' → ' + expected);
assert.equal(search(index, 'hirestaff')[0].title, 'HireStaff');
assert.deepEqual(search(index, 'hirestaff', 'teyvat'), []);
assert.deepEqual(search(index, '完全不存在的词<[]>'), []);
for (const q of ['Hire-Sta', 'hire_staff', 'ＨＳ']) {
  assert.equal(search(index, q)[0].url, '/pcm26/functions/#fn-HireStaff', q);
}
assert.equal(search(index, 'mce', 'pcm26')[0].title, 'ManageContractEnding');
assert.equal(search(index, 'dsproxy')[0].url, '/ds-proxy/');
assert.equal(search(index, '作品目录')[0].url, '/works/catalog.html');
assert.equal(search(index, 'DYN.coach firstname')[0].url, '/pcm26/fields/#field-0x801');
const sampleTitles = ['ToolHire', 'HireTool', 'v1.2', 'v12', 'C++', '[x]', '.*'].map(title =>
  ({ site: 'test', title, url: '/test/' + title, summary: '', keywords: '' }));
assert.equal(search(sampleTitles, 'hire')[0].title, 'HireTool');
for (const q of ['v1.2', 'v12', 'C++', '[x]', '.*']) {
  assert.deepEqual(search(sampleTitles, q).map(hit => hit.title), [q]);
}

// Rebuild an isolated site twice to prove that adding a directory needs no registry.
const fixture = fs.mkdtempSync(path.join(root, '.search-test-'));
try {
  function write(file, content) {
    const dest = path.join(fixture, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content);
  }
  write('index.html', '<title>已知页面</title><main>起点</main>');
  write('artifacts/report.html', '<title>不应收录</title>');
  write('search.html', '<title>不应收录</title>');
  write('.draft/index.html', '<title>不应收录</title>');
  write('search-index.json', '[]');
  write('links-graph.json', '{"nodes":[{"title":"作品目录"}]}');
  assert.equal(build(fixture).length, 1);
  write('future/index.html', '<title>风 &amp; 雨</title><meta content="短摘要" name="description">' +
    '<meta name="keywords" content="云层"><main><section id="rain"><h2>阵雨</h2>' +
    '<script>遗漏脚本</script><p>水滴' + '。'.repeat(900) + 'OrbitTool' + '。'.repeat(3100) + '彩虹</p></section></main>');
  write('future/maps/城 镇.html', '<h1>城镇</h1><p>溪边木屋</p>');
  write('future/data/cards.json', JSON.stringify({ cards: [
    { title: '新词条', body: '<p>水雾</p>', tags: ['栈桥'], url: './#rain' },
    { name: '留在本站', description: '去河边', href: 'https://example.org/' }
  ] }));
  const sample = build(fixture);
  assert.deepEqual(build(fixture), sample);
  assert.equal(search(sample, '风 & 雨 云层 短摘要')[0].url, '/future/');
  assert.equal(search(sample, '水滴 彩虹')[0].url, '/future/#rain');
  assert.equal(search(sample, 'OrbitTool')[0].url, '/future/#rain');
  assert.equal(search(sample, '城镇 溪边')[0].url, '/future/maps/' + encodeURIComponent('城 镇') + '.html');
  assert.equal(search(sample, '水雾 栈桥')[0].url, '/future/#rain');
  assert.equal(search(sample, '留在本站')[0].url, '/future/');
  assert.deepEqual(search(sample, '遗漏脚本'), []);
  assert.ok(JSON.stringify(sample).length < 1200);
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}
console.log('站内搜索校验通过，' + index.length + ' 条，' + urls.size + ' 个地址，含新子站增量测试。');
