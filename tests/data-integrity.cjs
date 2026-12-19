'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const fail = [];
const read = (name) => {
  const file = path.join(root, 'pcm26', 'data', name);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { fail.push(name + ': unable to read valid JSON (' + error.message + ')'); return null; }
};
const unique = (items, label) => {
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'string') { fail.push(label + ': empty or invalid ID'); continue; }
    if (seen.has(item)) fail.push(label + ': duplicate ID ' + item);
    seen.add(item);
  }
  return seen;
};
const research = read('research-index.json');
const functions = read('function-index.json');
const fields = read('database-field-index.json');
const graph = read('research-graph.json');
const history = read('research-history.json');
const tasks = read('research-tasks.json');
const review = read('evidence-review.json');
const functionFieldLinks = read('function-field-links.json');
const records = research?.records || [];
const recordIds = unique(records.map(x => x.id), 'research record');
const functionIds = unique((functions?.functions || []).map(x => x.id), 'function');
const fieldIds = unique((fields?.fields || []).map(x => x.id), 'database field');
const entityIds = unique((graph?.entities || []).map(x => x.id), 'graph entity');
const relationIds = unique((graph?.relationships || []).map(x => x.id), 'graph relationship');
for (const [label, items, required] of [
  ['research record', records, ['id', 'title', 'summary', 'evidence', 'boundary', 'status']],
  ['function', functions?.functions || [], ['id', 'summary', 'evidence', 'boundary', 'status']],
  ['database field', fields?.fields || [], ['id', 'label', 'evidence', 'boundary', 'status']],
]) {
  for (const item of items) {
    for (const key of required) {
      if (item[key] === undefined || item[key] === null || item[key] === '') fail.push(label + ' ' + (item.id || '(unknown)') + ': missing ' + key);
    }
    if (item.record && !recordIds.has(item.record)) fail.push(label + ' ' + item.id + ': references missing research record ' + item.record);
  }
}
const recordsById = new Map(records.map(item => [item.id, item]));
const assertEvidenceStatus = (label, item) => {
  const source = recordsById.get(item.record);
  if (!source) return;
  if (source.kind === 'checkpoint' || source.status === 'handoff') {
    fail.push(label + ' ' + item.id + ': cannot use handoff/checkpoint record as technical evidence');
  }
  if (item.status === 'verified' && source.status !== 'verified') {
    fail.push(label + ' ' + item.id + ': verified status exceeds supporting record status ' + source.status);
  }
};
for (const item of functions?.functions || []) assertEvidenceStatus('function', item);
for (const item of fields?.fields || []) assertEvidenceStatus('database field', item);
const graphEdgesById = new Map((graph?.relationships || []).map(edge => [edge.id, edge]));
for (const task of tasks?.tasks || []) {
  for (const relation of task.relationships || []) {
    const edge = graphEdgesById.get(relation.id);
    if (!edge) fail.push('research task ' + task.id + ': references missing graph relationship ' + relation.id);
    else {
      if (edge.record !== task.recordId) fail.push('research task ' + task.id + ': graph relationship ' + relation.id + ' belongs to a different research record');
      if (edge.status !== relation.status) fail.push('research task ' + task.id + ': graph relationship status is stale for ' + relation.id);
    }
  }
}
for (const edge of graph?.relationships || []) {
  const source = recordsById.get(edge.record);
  for (const key of ['id', 'from', 'to', 'type', 'label', 'record', 'status', 'note']) {
    if (edge[key] === undefined || edge[key] === null || edge[key] === '') {
      fail.push('graph relationship ' + (edge.id || '(unknown)') + ': missing ' + key);
    }
  }
  if (edge.from && edge.to && edge.from === edge.to) {
    fail.push('graph relationship ' + edge.id + ': source and target entities must differ');
  }
  if (edge.type && !/^[a-z][a-z0-9-]*$/.test(edge.type)) {
    fail.push('graph relationship ' + edge.id + ': invalid relationship type ' + edge.type);
  }
  if (!['verified', 'partial'].includes(edge.status)) {
    fail.push('graph relationship ' + edge.id + ': invalid evidence status ' + edge.status);
  }
  if (source && (source.kind === 'checkpoint' || source.status === 'handoff')) {
    fail.push('graph relationship ' + edge.id + ': cannot use a handoff/checkpoint as technical evidence');
  }
  if (source && source.status === 'bounded-negative') {
    fail.push('graph relationship ' + edge.id + ': bounded-negative record cannot support a positive relationship');
  }
  if (edge.status === 'verified' && source && source.status !== 'verified') {
    fail.push('graph relationship ' + edge.id + ': verified status exceeds supporting record status ' + source.status);
  }
}
for (const item of records) {
  const detail = path.join(root, 'pcm26', 'records', item.id, 'index.html');
  if (!fs.existsSync(detail)) fail.push('research record ' + item.id + ': missing detail page');
}
for (const edge of graph?.relationships || []) {
  if (!entityIds.has(edge.from)) fail.push('graph relationship ' + edge.id + ': missing source entity ' + edge.from);
  if (!entityIds.has(edge.to)) fail.push('graph relationship ' + edge.id + ': missing target entity ' + edge.to);
  if (!recordIds.has(edge.record)) fail.push('graph relationship ' + edge.id + ': missing research record ' + edge.record);
}
const taskIds = unique((tasks?.tasks || []).map(x => x.id), 'research task');
for (const task of tasks?.tasks || []) {
  if (!recordIds.has(task.recordId)) fail.push('research task ' + task.id + ': references missing research record ' + task.recordId);
  if (!task.description) fail.push('research task ' + task.id + ': missing source boundary description');
  if (!['open', 'in_progress', 'blocked', 'done'].includes(task.status)) fail.push('research task ' + task.id + ': invalid initial status');
  if (!['untriaged', 'high', 'medium', 'low'].includes(task.priority)) fail.push('research task ' + task.id + ': invalid initial priority');
}
const reviewIds = unique((review?.items || []).map(x => x.id), 'evidence review item');
for (const item of review?.items || []) {
  if (item.type === 'research_record' && !recordIds.has(item.record || item.id.replace('record:', ''))) fail.push('evidence review item ' + item.id + ': references missing research record');
  if (item.type === 'function' && !(functions?.functions || []).some(x => x.id === item.label)) fail.push('evidence review item ' + item.id + ': references missing function');
  if (item.type === 'database_field' && !(fields?.fields || []).some(x => x.id === item.id.replace('field:', ''))) fail.push('evidence review item ' + item.id + ': references missing database field');
  if (!item.evidence || !item.boundary) fail.push('evidence review item ' + item.id + ': missing evidence or boundary text');
}
const historyIds = unique((history?.records || []).map(x => x.record), 'history record');
for (const id of recordIds) if (!historyIds.has(id)) fail.push('research record ' + id + ': missing revision history entry');
for (const id of historyIds) if (!recordIds.has(id)) fail.push('revision history references unknown research record ' + id);
for (const route of ['progress', 'issues', 'timeline', 'history', 'graph', 'functions', 'fields', 'workbench', 'review']) {
  if (!fs.existsSync(path.join(root, 'pcm26', route, 'index.html'))) fail.push('missing PCM26 route: /pcm26/' + route + '/');
}


const functionsById = new Map((functions?.functions || []).map(item => [item.id, item]));
const fieldsById = new Map((fields?.fields || []).map(item => [item.id, item]));
const linkIds = unique((functionFieldLinks?.relationships || []).map(item => item.id), 'function-field relationship');
for (const link of functionFieldLinks?.relationships || []) {
  const fn = functionsById.get(link.functionId);
  const field = fieldsById.get(link.fieldId);
  const source = recordsById.get(link.record);
  if (!fn) fail.push('function-field relationship ' + link.id + ': references missing function ' + link.functionId);
  if (!field) fail.push('function-field relationship ' + link.id + ': references missing database field ' + link.fieldId);
  if (!source) fail.push('function-field relationship ' + link.id + ': references missing research record ' + link.record);
  if (fn && field && link.record !== fn.record && link.record !== field.record) fail.push('function-field relationship ' + link.id + ': cited record must match at least one linked source record');
  if (link.status === 'verified' && source && source.status !== 'verified') {
    fail.push('function-field relationship ' + link.id + ': verified status exceeds supporting record status ' + source.status);
  }
  if (!['verified', 'partial', 'bounded-negative'].includes(link.status)) {
    fail.push('function-field relationship ' + link.id + ': invalid evidence status ' + link.status);
  }
  if (!link.note) fail.push('function-field relationship ' + link.id + ': missing evidence note');
}

const sameArray = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
const compareDerived = (label, derived, source, keys) => {
  if (!source) return;
  for (const key of keys) {
    if (JSON.stringify(derived[key] ?? null) !== JSON.stringify(source[key] ?? null)) {
      fail.push(label + ' ' + derived.id + ': stale derived ' + key + ' differs from its source');
    }
  }
};

// The evidence-review queue is a read-only projection, not an independent source of truth.
for (const item of review?.items || []) {
  if (item.type === 'research_record') {
    const source = recordsById.get(item.record || item.id.replace('record:', ''));
    if (source) {
      if (item.label !== source.title) fail.push('evidence review record ' + item.id + ': label differs from source title');
      compareDerived('evidence review record', item, source,
        ['status', 'summary', 'evidence', 'boundary', 'phase']);
    }
  } else if (item.type === 'function') {
    const source = functionsById.get(item.label);
    if (source) compareDerived('evidence review function', item, source,
      ['status', 'summary', 'evidence', 'boundary', 'record', 'phase']);
  } else if (item.type === 'database_field') {
    const source = fieldsById.get(item.id.replace('field:', ''));
    if (source) {
      const expectedLabel = source.id + ' · ' + source.table + '.' + source.column;
      if (item.label !== expectedLabel) fail.push('evidence review field ' + item.id + ': label differs from source table/column identity');
      if (item.summary !== source.label) fail.push('evidence review field ' + item.id + ': summary differs from source field label');
      compareDerived('evidence review field', item, source,
        ['status', 'evidence', 'boundary', 'record']);
    }
  }
}

// A task tracks work about a source record; it must never silently drift from
// that record's current status, boundary or Phase metadata.
for (const task of tasks?.tasks || []) {
  const source = recordsById.get(task.recordId);
  if (!source) continue;
  if (task.sourceStatus !== source.status) {
    fail.push('research task ' + task.id + ': sourceStatus differs from research record status');
  }
  if (task.description !== source.boundary) {
    fail.push('research task ' + task.id + ': description differs from source evidence boundary');
  }
  if (!sameArray(task.phase, source.phase)) {
    fail.push('research task ' + task.id + ': Phase metadata differs from source research record');
  }
  for (const ref of task.references || []) {
    if (ref.type === 'function' && !functionIds.has(ref.id)) {
      fail.push('research task ' + task.id + ': references missing function ' + ref.id);
    }
    if (ref.type === 'field' && !fieldIds.has(ref.id)) {
      fail.push('research task ' + task.id + ': references missing database field ' + ref.id);
    }
  }
}

if (fail.length) {
  console.error('PCM26 knowledge-base integrity check failed:');
  console.error(fail.map((item, i) => (i + 1) + '. ' + item).join('\n'));
  process.exit(1);
}
console.log('PCM26 knowledge-base integrity passed: ' + records.length + ' research records, ' +
  (functions?.functions || []).length + ' functions, ' + (fields?.fields || []).length +
  ' database fields, ' + entityIds.size + ' graph entities, ' + relationIds.size +
  ' graph relationships, ' + historyIds.size + ' revision-history records and ' + reviewIds.size + ' evidence-review items.');
