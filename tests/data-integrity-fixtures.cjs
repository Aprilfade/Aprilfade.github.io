'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = process.cwd();
const cases = [
  {
    name: 'reject evidence status escalation',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-index.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.records.find(item => item.id === 'staff-hire-fire-flow').status = 'partial';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /verified status exceeds supporting record status/
  },
  {
    name: 'reject dangling graph endpoints',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-graph.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].from = 'missing-fixture-entity';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /missing source entity missing-fixture-entity/
  },
  {
    name: 'reject graph relationship without a type',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-graph.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].type = '';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /graph relationship rel-coach-team: missing type/
  },
  {
    name: 'reject graph self-loop direction',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-graph.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].to = data.relationships[0].from;
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /source and target entities must differ/
  },
  {
    name: 'reject bounded-negative record used as positive graph evidence',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-graph.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].record = 'phase-110-method-table-scan';
      data.relationships[0].status = 'partial';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /bounded-negative record cannot support a positive relationship/
  },
  {
    name: 'reject stale evidence-review projections',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'evidence-review.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.items.find(item => item.type === 'research_record').summary = 'stale fixture summary';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /stale derived summary/
  },
  {
    name: 'reject task metadata drift',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-tasks.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.tasks[0].sourceStatus = 'partial';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /sourceStatus differs from research record status/
  },

  {
    name: 'reject dangling function-field cross references',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'function-field-links.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].fieldId = '0xDEAD';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /references missing database field 0xDEAD/
  },
  {
    name: 'reject function-field evidence provenance mismatch',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'function-field-links.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.relationships[0].record = 'phase-130-vm-stack-count';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /cited record must match at least one linked source record/
  },
  {
    name: 'reject checkpoint as technical evidence',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'function-index.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.functions[0].record = 'phase-157-handoff';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /cannot use handoff\/checkpoint record as technical evidence/
  },
  {
    name: 'reject malformed revision commit SHA',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-history.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.records[0].commits[0].sha = 'not-a-real-commit';
      data.records[0].commits[0].url = 'https://github.com/Aprilfade/Aprilfade.github.io/commit/not-a-real-commit';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /invalid commit SHA/
  },
  {
    name: 'reject revision commit linked to wrong detail page',
    mutate(temp) {
      const file = path.join(temp, 'pcm26', 'data', 'research-history.json');
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      data.records[0].path = 'pcm26/records/nonexistent-record/index.html';
      fs.writeFileSync(file, JSON.stringify(data));
    },
    expected: /invalid detail-page path/
  }
];

for (const testCase of cases) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcm26-integrity-'));
  try {
    fs.cpSync(path.join(root, 'pcm26'), path.join(temp, 'pcm26'), { recursive: true });
    fs.mkdirSync(path.join(temp, 'tests'), { recursive: true });
    fs.copyFileSync(path.join(root, 'tests', 'data-integrity.cjs'), path.join(temp, 'tests', 'data-integrity.cjs'));
    fs.copyFileSync(path.join(root, 'tests', 'research-history-integrity.cjs'), path.join(temp, 'tests', 'research-history-integrity.cjs'));
    testCase.mutate(temp);
    const command = testCase.name.includes('revision') ? 'tests/research-history-integrity.cjs' : 'tests/data-integrity.cjs';
    const result = spawnSync(process.execPath, [command], {
      cwd: temp,
      encoding: 'utf8',
      env: { ...process.env, PCM26_HISTORY_SKIP_GIT: '1' }
    });
    const output = (result.stdout || '') + (result.stderr || '');
    assert.notEqual(result.status, 0, testCase.name + ': invalid fixture unexpectedly passed');
    assert.match(output, testCase.expected, testCase.name + ': expected validation error was not reported');
    process.stdout.write('PASS ' + testCase.name + '\\n');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

console.log('PCM26 negative integrity fixtures passed: ' + cases.length + ' invalid states rejected.');
