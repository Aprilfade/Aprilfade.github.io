'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = process.cwd();
const historyPath = path.join(root, 'pcm26', 'data', 'research-history.json');
const history = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
const errors = [];
const shaPattern = /^[0-9a-f]{40}$/;
const isoPattern = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?Z$/;
const repoUrl = 'https://github.com/Aprilfade/Aprilfade.github.io/commit/';
if (!Array.isArray(history.records) || !history.records.length) errors.push('history must contain records');
const seenRecords = new Set();
for (const entry of history.records || []) {
  if (!entry || typeof entry.record !== 'string' || !entry.record) { errors.push('history entry has no record ID'); continue; }
  if (seenRecords.has(entry.record)) errors.push('duplicate history record ' + entry.record);
  seenRecords.add(entry.record);
  if (typeof entry.path !== 'string' || !/^pcm26\\/records\\/[a-z0-9-]+\\/index\\.html$/.test(entry.path)) {
    errors.push('history record ' + entry.record + ': invalid detail-page path');
    continue;
  }
  if (!Array.isArray(entry.commits) || !entry.commits.length) { errors.push('history record ' + entry.record + ': no revision entries'); continue; }
  const seenCommits = new Set();
  for (const revision of entry.commits) {
    if (!revision || !shaPattern.test(revision.sha || '')) { errors.push('history record ' + entry.record + ': invalid commit SHA'); continue; }
    if (seenCommits.has(revision.sha)) errors.push('history record ' + entry.record + ': duplicate commit ' + revision.sha);
    seenCommits.add(revision.sha);
    if (!isoPattern.test(revision.date || '') || !Number.isFinite(Date.parse(revision.date))) errors.push('history record ' + entry.record + ': invalid UTC commit date for ' + revision.sha);
    if (typeof revision.message !== 'string' || !revision.message.trim()) errors.push('history record ' + entry.record + ': missing commit message for ' + revision.sha);
    if (typeof revision.author !== 'string' || !revision.author.trim()) errors.push('history record ' + entry.record + ': missing author for ' + revision.sha);
    if (revision.url !== repoUrl + revision.sha) errors.push('history record ' + entry.record + ': commit URL does not match SHA ' + revision.sha);
    if (process.env.PCM26_HISTORY_SKIP_GIT === '1') continue;
    const exists = spawnSync('git', ['cat-file', '-e', revision.sha + '^{commit}'], { cwd: root, encoding: 'utf8' });
    if (exists.status !== 0) { errors.push('history record ' + entry.record + ': commit does not exist in repository: ' + revision.sha); continue; }
    const changed = spawnSync('git', ['diff-tree', '--no-commit-id', '--name-only', '-r', revision.sha], { cwd: root, encoding: 'utf8' });
    if (changed.status !== 0) { errors.push('history record ' + entry.record + ': cannot inspect commit ' + revision.sha); continue; }
    if (!changed.stdout.split(/\\r?\\n/).includes(entry.path)) {
      errors.push('history record ' + entry.record + ': cited commit did not modify ' + entry.path + ' (' + revision.sha + ')');
    }
    const actualDate = spawnSync('git', ['show', '-s', '--format=%cI', revision.sha], { cwd: root, encoding: 'utf8' });
    if (actualDate.status === 0 && Date.parse(actualDate.stdout.trim()) !== Date.parse(revision.date)) {
      errors.push('history record ' + entry.record + ': commit date differs from Git metadata for ' + revision.sha);
    }
  }
}
if (errors.length) {
  console.error('Research revision history validation failed:\\n' + errors.map((item, i) => (i + 1) + '. ' + item).join('\\n'));
  process.exit(1);
}
console.log('Research revision history validated: ' + seenRecords.size + ' records; all listed commits exist and modify their cited detail pages.');
