'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const index = JSON.parse(fs.readFileSync(path.join(root, 'pcm26/data/research-index.json'), 'utf8'));
const errors = [];
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const extract = (html, pattern) => {
  const match = html.match(pattern);
  return match ? match[1] : null;
};
const records = Array.isArray(index.records) ? index.records : [];
for (const record of records) {
  const file = path.join(root, 'pcm26', 'records', record.id, 'index.html');
  if (!fs.existsSync(file)) {
    errors.push('research record ' + record.id + ': missing static detail page');
    continue;
  }
  const html = fs.readFileSync(file, 'utf8');
  const expected = [
    ['title', extract(html, /<title>([\\s\\S]*?)<\\/title>/), record.title + ' · PCM26 Research Archive'],
    ['H1', extract(html, /<h1>([\\s\\S]*?)<\\/h1>/), record.title],
    ['record ID', extract(html, /记录 ID：<code>([\\s\\S]*?)<\\/code>/), record.id],
    ['meta description', extract(html, /<meta name="description" content="([^"]*)">/), record.summary],
    ['summary', extract(html, /<section class="hero">[\\s\\S]*?<p>([\\s\\S]*?)<\\/p>/), record.summary],
    ['evidence', extract(html, /<h2>研究结论与直接证据<\\/h2><p>([\\s\\S]*?)<\\/p>/), record.evidence],
    ['boundary', extract(html, /<h2>验证边界与未解决问题<\\/h2><div class="callout">([\\s\\S]*?)<\\/div>/), record.boundary]
  ];
  for (const [label, actual, value] of expected) {
    if (actual !== escapeHtml(value)) {
      errors.push('research record ' + record.id + ': static page ' + label + ' differs from canonical research-index.json');
    }
  }
}
if (errors.length) {
  console.error('Canonical research/detail-page synchronization failed:\\n' + errors.map((item, i) => (i + 1) + '. ' + item).join('\\n'));
  process.exit(1);
}
console.log('Canonical research/detail-page synchronization passed: ' + records.length + ' records; title, ID, summary, evidence and boundary match.');
