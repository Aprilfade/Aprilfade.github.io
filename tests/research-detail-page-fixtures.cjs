'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = process.cwd();
const cases = [
  {
    name: 'reject canonical summary changed without static page refresh',
    mutate(temp) {
      const file = path.join(temp, 'pcm26/data/research-index.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.records[0].summary = 'stale fixture summary';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /static page meta description differs from canonical/
  },
  {
    name: 'reject static evidence changed without canonical index update',
    mutate(temp) {
      const file = path.join(temp, 'pcm26/records/phase-25-26-coach-schema/index.html');
      const html = fs.readFileSync(file, 'utf8').replace(
        '确认 DYN_coach 的 0x801 firstname',
        'FIXTURE: 确认 DYN_coach 的 0x801 firstname'
      );
      fs.writeFileSync(file, html);
    },
    expected: /static page evidence differs from canonical/
  }
];
for (const testCase of cases) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcm26-page-sync-'));
  try {
    fs.cpSync(path.join(root, 'pcm26'), path.join(temp, 'pcm26'), { recursive: true });
    fs.mkdirSync(path.join(temp, 'tests'), { recursive: true });
    fs.copyFileSync(path.join(root, 'tests/research-detail-page-integrity.cjs'),
      path.join(temp, 'tests/research-detail-page-integrity.cjs'));
    testCase.mutate(temp);
    const result = spawnSync(process.execPath, ['tests/research-detail-page-integrity.cjs'], {
      cwd: temp, encoding: 'utf8'
    });
    const output = (result.stdout || '') + (result.stderr || '');
    assert.notEqual(result.status, 0, testCase.name + ': invalid fixture unexpectedly passed');
    assert.match(output, testCase.expected, testCase.name + ': expected error not reported');
    process.stdout.write('PASS ' + testCase.name + '\\n');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
console.log('PCM26 detail-page negative fixtures passed: ' + cases.length + ' invalid states rejected.');
