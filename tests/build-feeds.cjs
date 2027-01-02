'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const fixture = fs.mkdtempSync(path.join(__dirname, '.build-feeds-'));
const read = file => fs.readFileSync(path.join(fixture, file), 'utf8');
const write = (file, text) => fs.writeFileSync(path.join(fixture, file), text);
const feeds = ['feed.xml', 'changelog/feed.xml', 'releases/feed.xml'];
const snapshot = () => feeds.map(file => [read(file), fs.statSync(path.join(fixture, file), { bigint: true }).mtimeNs]);

function run(script, check = false, failure) {
  const args = [path.join(fixture, 'scripts', script)];
  if (check) args.push('--check');
  const result = spawnSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8' });
  assert.equal(result.status, failure ? 1 : 0, result.stdout + result.stderr);
  if (failure) assert.match(result.stderr, failure);
}

try {
  for (const file of ['index.html', 'changelog/index.html', 'releases/index.html', 'works/index.html',
    'pcm26/phases/index.html', 'sitemap.xml', 'changelog/check.cjs', 'scripts/build-feeds.cjs',
    'scripts/build-site.cjs', 'scripts/build-news.cjs', 'scripts/build-notice.cjs', 'scripts/build-site-guide.cjs',
    'scripts/build-sitemap.cjs', 'scripts/build-search-index.cjs']) {
    const target = path.join(fixture, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, file), target);
  }
  const stale = /build-feeds: feed\.xml 缺失或过期/;
  run('build-feeds.cjs', true, stale);
  for (const file of feeds) assert.ok(!fs.existsSync(path.join(fixture, file)));
  run('build-feeds.cjs');
  const before = snapshot();
  run('build-feeds.cjs', true);
  assert.deepEqual(snapshot(), before);
  run('build-feeds.cjs');
  assert.deepEqual(snapshot(), before);
  for (const file of feeds) {
    assert.equal(read(file), fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  }
  for (const file of ['index.html', 'changelog/index.html']) {
    const head = read(file).split('</head>')[0];
    const links = [...head.matchAll(/<link rel="alternate" type="application\/rss\+xml"[^>]+href="([^"]+)"/g)];
    const base = new URL(file, 'https://aprilfade.github.io/');
    assert.equal(links.filter(m => new URL(m[1], base).href === base.origin + '/feed.xml').length, 1, file);
  }
  console.log('PASS: missing feeds rejected, clean generation matches all three files, repeat and check are read-only.');

  const home = read('index.html');
  const staleNews = home.replace('<!-- site-news:start -->', '$&outdated');
  write('index.html', staleNews);
  run('build-site.cjs', true, /build-news: index\.html 最新动态已过期/);
  assert.equal(read('index.html'), staleNews);
  write('index.html', home);
  console.log('PASS: site check caught homepage drift with current feeds and left the page untouched.');

  for (const [dir, pattern] of [
    ['changelog', /<h3><a [^>]+>/],
    ['releases', /<h2 [^>]+>/],
    ['works', /<p class="story">/]
  ]) {
    const file = dir + '/index.html';
    const original = read(file);
    write(file, original.replace(pattern, '$&' + dir + ' &amp; &lt;test&gt; '));
    const old = snapshot();
    run('build-feeds.cjs', true, stale);
    run('build-site.cjs', true, stale);
    assert.deepEqual(snapshot(), old);
    run('build-feeds.cjs');
    const marker = dir + ' &amp; &lt;test&gt; ';
    assert.ok(read('feed.xml').includes(marker));
    if (dir !== 'works') assert.ok(read(dir + '/feed.xml').includes(marker));
    run('build-feeds.cjs', true);
    write(file, original);
    run('build-feeds.cjs');
    assert.equal(read('feed.xml'), before[0][0]);
    console.log('PASS: ' + dir + ' edit detected by both checks, escaped on rebuild and reversible.');
  }

  const valid = snapshot();
  const changelog = read('changelog/index.html');
  write('changelog/index.html', changelog.replace(/datetime="[^"]+"/, 'datetime="2026-02-30"'));
  run('build-feeds.cjs', false, /Invalid publication date/);
  assert.deepEqual(snapshot(), valid);
  write('changelog/index.html', changelog);
  write('works/index.html', read('works/index.html').replace(/data-work="[^"]+"/, ''));
  run('build-feeds.cjs', false, /Missing work tab or model/);
  assert.deepEqual(snapshot(), valid);
  console.log('PASS: invalid dates and missing gallery tabs rejected before any writes.');
} finally {
  assert.equal(path.dirname(fixture), __dirname);
  fs.rmSync(fixture, { recursive: true, force: true });
}
