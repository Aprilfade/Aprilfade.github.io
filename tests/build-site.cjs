'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const script = 'scripts/build-site.cjs';
const run = (dir, ...args) => spawnSync(process.execPath, [path.join(dir, script), ...args],
  { cwd: __dirname, encoding: 'utf8' });

function snapshot() {
  const names = ['index.html', 'changelog/index.html', 'sitemap.html', '404.html', 'sitemap.xml', 'search-index.json',
    'feed.xml', 'changelog/feed.xml', 'releases/feed.xml', 'site/NOTICE.md', 'notice/index.html'];
  return names.map(name => {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) return null;
    return [fs.statSync(file, { bigint: true }).mtimeNs, fs.readFileSync(file)];
  });
}

// Omit the search generator in a private copy. Never rename a real script.
const fixture = fs.mkdtempSync(path.join(__dirname, '.build-site-'));
try {
  for (const file of [script, 'changelog/check.cjs', 'scripts/build-site-guide.cjs', 'scripts/build-sitemap.cjs']) {
    const target = path.join(fixture, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, file), target);
  }
  for (const args of [['--check'], []]) {
    const missing = run(fixture, ...args);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /缺少脚本 scripts\/build-search-index\.cjs/);
    assert.equal(missing.stdout, '', 'A step ran before the missing script was detected');
    console.log('PASS: ' + (args[0] || 'build') + ' stopped before running any step. ' + missing.stderr.trim());
  }
} finally {
  assert.equal(path.dirname(fixture), __dirname);
  fs.rmSync(fixture, { recursive: true, force: true });
}

const before = snapshot();
const check = run(root, '--check');
assert.deepEqual(snapshot(), before, '--check changed site files');
assert.equal(check.status, 0, check.stdout + check.stderr);
console.log('PASS: --check left ' + before.filter(Boolean).length + ' files and their timestamps unchanged.');
