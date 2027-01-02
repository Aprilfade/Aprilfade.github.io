'use strict';

// Exercise the CLI without changing any audit scripts or the published snapshot.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(root, '.health-test-'));
const builder = 'scripts/build-site-health.cjs';
const file = path.join(temp, 'site/health/health.json');
const read = () => fs.readFileSync(file, 'utf8');
function invoke(code, ...args) {
  const child = spawnSync(process.execPath, [path.join(temp, builder), ...args], {
    cwd: path.join(temp, 'tests'), encoding: 'utf8', windowsHide: true
  });
  assert.equal(child.status, code, 'unexpected exit for ' + args.join(' '));
  assert.doesNotMatch(child.stdout + child.stderr, /fixture-private/);
}
function stub(script, body) {
  fs.writeFileSync(path.join(temp, script), body);
}

try {
  for (const dir of ['tests', 'scripts', 'site/health']) fs.mkdirSync(path.join(temp, dir), { recursive: true });
  fs.copyFileSync(path.join(root, builder), path.join(temp, builder));
  stub('tests/link-integrity.cjs', "console.error('Site link and asset integrity failed (2 issue(s)):\\nfixture-private');process.exitCode=1");
  stub('tests/site-search-integrity.cjs', "console.log('站内搜索校验通过，8 条，7 个地址，含新子站增量测试。')");
  stub('scripts/audit-a11y.cjs', "console.log('Static a11y: 12 HTML pages, 0 issues');console.warn('fixture-private')");
  stub('scripts/audit-seo.cjs', "console.log('unknown format fixture-private')");
  stub('scripts/audit-html.cjs', "console.log('form-name: 1\\n  example/index.html:4:9 <input> fixture-private\\nHTML audit: 12 pages, 1 issues');process.exitCode=1");

  invoke(2, '--bad');
  invoke(1, '--check');
  assert.ok(!fs.existsSync(file));
  invoke(0);
  const snapshot = read();
  assert.doesNotMatch(snapshot, /fixture-private/);
  const { checks, summary, status } = JSON.parse(snapshot);
  assert.equal(status, 'fail');
  assert.deepEqual(summary, { total: 5, pass: 1, warn: 2, fail: 2 });
  assert.deepEqual(checks.map(x => x.status), ['fail', 'pass', 'warn', 'warn', 'fail']);
  assert.deepEqual(checks.map(x => x.exitCode), [1, 0, 0, 0, 1]);
  assert.match(checks[0].result, /^2 /);
  assert.deepEqual(checks[4].info, ['form-name × 1', 'example/index.html:4:9']);
  const mtime = fs.statSync(file).mtimeMs;
  invoke(0, '--check');
  assert.equal(fs.statSync(file).mtimeMs, mtime);

  stub('tests/site-search-integrity.cjs', "throw Error('fixture-private')");
  invoke(1, '--check');
  assert.equal(read(), snapshot);
  invoke(0);
  assert.equal(JSON.parse(read()).checks[1].status, 'fail');
  assert.doesNotMatch(read(), /fixture-private/);
  fs.writeFileSync(file, '{');
  invoke(1, '--check');
  assert.equal(read(), '{');
  console.log('PASS: five audit results, warnings, failures, redaction and read-only checks (missing, current, stale, invalid).');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
