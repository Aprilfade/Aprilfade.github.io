'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { scan, build } = require('../scripts/build-notice.cjs');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');

const dir = fs.mkdtempSync(path.join(__dirname, '.notice-'));
function write(name, data) {
  const target = path.join(dir, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, typeof data === 'string' ? data : JSON.stringify(data));
}
try {
  write('package.json', { name: 'our-site', dependencies: { lib: '^2.0.0', missing: '~4.1.0' },
    devDependencies: { '@tools/check': '1.2.3' } });
  write('package-lock.json', { lockfileVersion: 3, packages: {
    '': { name: 'our-site' },
    'node_modules/lib': { version: '2.1.0', license: 'MIT' },
    'node_modules/lib/node_modules/extra': { version: '3.0.0' },
    'node_modules/extra': { version: '2.0.0', license: 'ISC' },
    'node_modules/@tools/check': { version: '1.2.3', dev: true }
  } });
  write('node_modules/@tools/check/package.json', { name: '@tools/check', version: '1.2.3', license: { type: 'Apache-2.0' } });
  write('node_modules/lib/node_modules/extra/package.json', { name: 'extra', version: '3.1.0', license: 'MIT' });
  write('old/package-lock.json', { dependencies: { older: { version: '0.0.1', dependencies: { inner: { version: '0.1.0' } } } } });
  write('demo/package.json', { dependencies: { simple: '1.1.0' } });
  write('demo/node_modules/simple/package.json', { name: 'simple', version: '1.1.0', license: 'ISC' });
  write('more/yarn.lock', '"@scope/sample@^1.0.0":\n  version "1.0.1"\n');
  write('other/pnpm-lock.yaml', "packages:\n  'extra-kit@2.3.4':\n    resolution: {}\n");
  write('vendor/graphic-1.0.2/index.js', '/* SPDX-License-Identifier: ISC */');
  write('vendor/unmarked.min.js', '/* no attribution */');
  write('vendor/layer/package.json', { name: 'layer', version: '0.1.2', license: 'MIT' });
  write('vendor/mixed/package.json', { name: 'mixed', version: '0.1.2', license: 'ISC' });
  write('vendor/mixed/LICENSE', 'The MIT License\n');
  write('demo/index.html', '<footer><a href="https://example.org/path?omit=1">Site</a>' +
    '<a href="https://github.com/group/example-lib/releases">Library</a><a href="../">Local</a></footer>' +
    '<!-- <footer><a href="https://skip.example/">skip</a></footer> -->' +
    '<link rel="stylesheet" href="https://fonts.example/css?family=Example+Font:wght@400">' +
    '<script src="https://cdn.example/npm/kit@1.2.0/file.js"></script>');
  write('demo/more.html', '<footer><a href="//example.org/">Site</a></footer>');
  write('playwright-artifacts-test/package.json', 'not JSON');
  write('notice/index.html', '<footer><a href="https://skip.example/">skip</a></footer>');
  const rows = scan(dir);
  const find = name => rows.find(r => r.name === name);
  assert.equal(find('lib').version, '2.1.0');
  assert.equal(find('lib').license, 'MIT');
  assert.equal(find('@tools/check').license, 'Apache-2.0');
  assert.equal(find('@tools/check').kind, '开发与测试');
  assert.equal(find('missing').version, '待核');
  assert.deepEqual(rows.filter(r => r.name === 'extra').map(r => [r.version, r.license]), [['2.0.0', 'ISC'], ['3.0.0', '待核']]);
  assert.equal(find('simple').license, 'ISC');
  assert.equal(find('inner').version, '0.1.0');
  assert.equal(find('@scope/sample').version, '1.0.1');
  assert.equal(find('extra-kit').version, '2.3.4');
  assert.equal(find('graphic').license, 'ISC');
  assert.equal(find('layer').version, '0.1.2');
  assert.equal(find('mixed').license, '待核');
  assert.match(find('mixed').note, /不一致/);
  assert.equal(find('unmarked').license, '待核');
  assert.equal(find('kit').version, '1.2.0');
  assert.equal(find('Example Font').license, '待核');
  assert.equal(find('example-lib').license, '待核');
  assert.deepEqual(find('example.org').sources, ['demo/index.html', 'demo/more.html']);
  assert.doesNotMatch(JSON.stringify(rows), /our-site|omit=|skip\.example/);
  write('scripts/build-notice.cjs', read('scripts/build-notice.cjs'));
  const run = (...args) => spawnSync(process.execPath, ['scripts/build-notice.cjs', ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(run('--check').status, 1);
  assert.equal(fs.existsSync(path.join(dir, 'site/NOTICE.md')), false);
  assert.equal(run().status, 0);
  const before = build(dir);
  assert.equal(run('--check').status, 0);
  for (const [file, original] of Object.entries(before)) {
    write(file, 'outdated');
    assert.equal(run('--check').status, 1);
    assert.equal(fs.readFileSync(path.join(dir, file), 'utf8'), 'outdated');
    write(file, original);
  }
  console.log('PASS: manifests, local metadata, npm/yarn/pnpm locks, vendor, references and read-only --check.');

  // Minimal site without a changelog or feeds. Use the real generator sequence.
  for (const script of ['build-site', 'build-site-guide', 'build-sitemap', 'build-search-index']) {
    write('scripts/' + script + '.cjs', read('scripts/' + script + '.cjs'));
  }
  write('changelog/check.cjs', '// This fixture has no changelog.');
  write('index.html', '<main><h1>Home</h1></main>');
  for (const name of ['404.html', 'sitemap.html']) write(name, '<!-- site-guide:start -->\n<!-- site-guide:end -->');
  const site = (...args) => spawnSync(process.execPath, ['scripts/build-site.cjs', ...args], { cwd: dir, encoding: 'utf8' });
  write('demo/new.html', '<footer><a href="https://added.example/">New</a></footer>');
  assert.match(site('--check').stderr, /NOTICE\.md/);
  const generated = site();
  assert.equal(generated.status, 0, generated.stdout + generated.stderr);
  const check = site('--check');
  assert.equal(check.status, 0, check.stdout + check.stderr);
  for (const file of ['sitemap.html', '404.html', 'sitemap.xml', 'search-index.json']) {
    assert.ok(fs.readFileSync(path.join(dir, file), 'utf8').includes('/notice/'), file);
  }
  console.log('PASS: fixture build detected a new footer, updated notice before navigation and search, then passed --check.');
} finally {
  assert.equal(path.dirname(dir), __dirname);
  fs.rmSync(dir, { recursive: true, force: true });
}

const rows = scan();
for (const [file, output] of Object.entries(build())) assert.ok(read(file) === output, '请更新 ' + file);
assert.match(read('colophon/index.html'), /href="\.\.\/notice\/"/);
assert.equal(rows.find(r => r.name === 'Three.js').license, 'MIT');
for (const name of ['playwright', 'Noto Serif SC', 'biliLive-tools', '观测枢']) assert.ok(rows.some(r => r.name === name), name);
for (const row of rows) {
  assert.ok(row.version && row.license && row.sources.length);
  for (const file of row.sources) assert.ok(fs.existsSync(path.join(root, file)), file);
}
console.log('PASS: ' + rows.length + ' entries, ' + rows.filter(r => r.license === '待核').length + ' licenses pending, both outputs current.');
