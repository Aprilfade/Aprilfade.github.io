'use strict';

// node tests/build-news.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(__dirname, '.build-news-'));
const home = path.join(dir, 'index.html');
const read = () => fs.readFileSync(home, 'utf8');
const snapshot = () => [read(), fs.statSync(home, { bigint: true }).mtimeNs];
const start = '<!-- site-news:start -->';
const end = '<!-- site-news:end -->';
const outside = text => [text.split(start)[0], text.split(end)[1]];

function run(args, failure) {
  const before = snapshot();
  const result = spawnSync(process.execPath, [path.join(dir, 'scripts/build-news.cjs'), ...args],
    { cwd: __dirname, encoding: 'utf8' });
  assert.equal(result.status, failure ? 1 : 0, result.stdout + result.stderr);
  if (failure) assert.match(result.stderr, failure);
  if (args.length || failure) assert.deepEqual(snapshot(), before, 'unexpected write');
}

try {
  for (const name of ['scripts/build-news.cjs', 'scripts/build-feeds.cjs', 'index.html',
    'changelog/index.html', 'releases/index.html', 'pcm26/phases/index.html']) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, name), target);
  }
  run(['--check']);
  const current = read();
  const block = current.split(start)[1].split(end)[0];
  const links = [...block.matchAll(/<a href="\.\/(changelog|releases)\/#([^"]+)">/g)];
  assert.equal(links.length, 5);
  for (const [, source, id] of links) {
    const html = fs.readFileSync(path.join(dir, source, 'index.html'), 'utf8');
    assert.ok(html.includes('id="' + decodeURIComponent(id) + '"'), source + '#' + id);
  }
  fs.writeFileSync(home, current.replace(block, 'manual edit'));
  run(['--check'], /最新动态已过期/);
  run([]);
  assert.equal(read(), current);
  const before = snapshot();
  run([]);
  assert.deepEqual(snapshot(), before);
  console.log('PASS: five local targets, drift rejected without writes, exact repair and unchanged repeat mtime.');

  // Mixed, unsorted inputs. No sitemap, RSS, works page or wall-clock fallback.
  const base = current.match(/<link rel="canonical" href="([^"]+)"/)[1];
  function page(source, body) {
    const head = '<title>Test</title><meta name="description" content="Test"><link rel="canonical" href="' + base + source + '/">';
    fs.writeFileSync(path.join(dir, source, 'index.html'), head + body);
  }
  const log = ['2025-06-04', '2025-06-05', '2025-06-04', '2025-06-02', '2025-06-01'].map((date, i) =>
    '<article id="c' + i + '"><time datetime="' + date + '"></time><h3>Title ' + i + '</h3><p>Text</p></article>').join('');
  page('changelog', log);
  const cards = '<article id="tool"><h2>A &amp; &lt;B&gt;</h2><code>v1</code><p>Test</p></article>' +
    '<article id="next"><h2>Next</h2><code>v2</code><time datetime="2025-06-04"></time><p>Test</p></article>';
  page('releases', cards);
  const phases = '<tr><th>A &amp; &lt;B&gt;</th><td><span class="version">v1</span>' +
    '发布包日期为 <time datetime="2025-06-06"></time></td></tr>';
  fs.writeFileSync(path.join(dir, 'pcm26/phases/index.html'), phases);
  const ids = () => [...read().split(start)[1].split(end)[0].matchAll(/href="\.\/\w+\/#([^"]+)"/g)].map(m => m[1]);
  for (const eol of ['\n', '\r\n']) {
    const input = current.replace(/\r?\n/g, eol);
    fs.writeFileSync(home, input);
    run(['--check'], /最新动态已过期/);
    run([]);
    assert.deepEqual(outside(read()), outside(input));
    assert.deepEqual(ids(), ['tool', 'c1', 'c0', 'c2', 'next']);
    assert.ok(read().includes('<span>发布</span><a href="./releases/#tool">A &amp; &lt;B&gt; v1</a>'));
    assert.ok(!read().replaceAll(eol, '').includes('\n'));
    run(['--check']);
  }
  page('releases', cards.replace('v1', 'v3'));
  run(['--check'], /最新动态已过期/);
  run([]);
  assert.deepEqual(ids(), ['c1', 'c0', 'c2', 'next', 'c3']);
  console.log('PASS: both sources, package version matching, ties, cutoff, escaping and unchanged LF/CRLF surroundings.');

  page('changelog', log.replace('2025-06-01', '2025-02-29'));
  run([], /Invalid publication date/);
  page('changelog', log.split('</article>')[0] + '</article>');
  run([], /不足 5 条/);
  page('changelog', log);
  const reversed = current.replace(start + block + end, end + block + start);
  for (const bad of [current.replace(start, ''), current + end, reversed, current.replace(end, '') + end]) {
    fs.writeFileSync(home, bad);
    run([], /site-news/);
    run(['--check'], /site-news/);
  }
  console.log('PASS: invalid dates, too few records and unsafe markers fail without writing.');
} finally {
  assert.equal(path.dirname(dir), __dirname);
  fs.rmSync(dir, { recursive: true, force: true });
}
