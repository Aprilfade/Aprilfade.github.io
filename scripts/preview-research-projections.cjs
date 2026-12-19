'use strict';
// Read-only maintenance preview. Never writes source or browser workspace data.
const fs = require('node:fs');
const path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'pcm26/data', name), 'utf8'));
const map = items => new Map(items.map(x => [x.id, x]));
const records = map(read('research-index.json').records);
const functions = map(read('function-index.json').functions);
const fields = map(read('database-field-index.json').fields);
const changes = [];
function compare(file, item, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (JSON.stringify(item[key] ?? null) !== JSON.stringify(value ?? null)) {
      changes.push({file, id: item.id, field: key, current: item[key] ?? null, expected: value ?? null});
    }
  }
}
function pick(source, keys) {
  return Object.fromEntries(keys.map(key => [key, source[key]]));
}
for (const item of read('evidence-review.json').items) {
  let source, expected;
  if (item.type === 'research_record') {
    source = records.get(item.record || item.id.replace('record:', ''));
    if (source) expected = {label: source.title, ...pick(source, ['status','summary','evidence','boundary','phase'])};
  } else if (item.type === 'function') {
    source = functions.get(item.label);
    if (source) expected = pick(source, ['status','summary','evidence','boundary','record','phase']);
  } else if (item.type === 'database_field') {
    source = fields.get(item.id.replace('field:', ''));
    if (source) expected = {label: source.id + ' · ' + source.table + '.' + source.column, summary: source.label, ...pick(source, ['status','evidence','boundary','record'])};
  }
  if (!source) throw new Error('Missing or unsupported review source: ' + item.id);
  compare('evidence-review.json', item, expected);
}
for (const task of read('research-tasks.json').tasks) {
  const source = records.get(task.recordId);
  if (!source) throw new Error('Missing task source: ' + task.id);
  compare('research-tasks.json', task, {sourceStatus: source.status, description: source.boundary, phase: source.phase});
}
console.log(JSON.stringify({mode:'read-only', changes}, null, 2));
if (process.argv.includes('--check') && changes.length) process.exitCode = 1;
