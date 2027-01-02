'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(file, 'utf8');
const index = read('pcm26/index.html');
const sitemap = read('sitemap.xml');
const phases = read('pcm26/phases/index.html');
const mods = read('pcm26/mods/index.html');

function contains(text, terms, label) {
  for (const term of terms) assert.ok(text.includes(term), label + ' missing ' + term);
}

for (const [slug, html] of Object.entries({ phases, mods })) {
  const url = 'https://aprilfade.github.io/pcm26/' + slug + '/';
  contains(index, ['href="' + slug + '/"'], 'archive');
  contains(sitemap, ['<loc>' + url + '</loc>'], 'sitemap');
  contains(html, ['rel="canonical" href="' + url + '"', 'href="../"', 'project-notes.css'], slug);
  const article = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(article, slug + ' missing JSON-LD');
  assert.equal(JSON.parse(article[1])['@type'], 'Article');
  assert.doesNotMatch(html.replace(article[0], ''), /<script\b|(?:src|href)="[^"]*\.json"|\b[A-Z]:[\\/]|file:\/\//i);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, slug + ' duplicate ID');
  for (const [, id] of html.matchAll(/(?:aria-labelledby|for)="([^"]+)"/g)) assert.ok(ids.includes(id), id);
}

const handover = [
  ['zh-snapshot', 'v0.8.6-preview', '5435/5563', '97.7%'],
  ['nego-snapshot', 'nego-mod', 'v1.3.0', '已发布'],
  ['challenge-snapshot', 'challenge-mod', 'v2.0.0', '已发布'],
  ['super-snapshot', '阶段 G', '规划中'],
];
for (const [id, ...terms] of handover) {
  const row = phases.match(new RegExp('<tr id="' + id + '">[\\s\\S]*?</tr>'));
  assert.ok(row, id);
  contains(row[0], terms, id);
}
contains(phases, ['v0.8.7-preview', '5560', 'v1.4.0', 'v0.1.0', '尚未公开发布', '仍需复验',
  'Phase 157', '实机修正', '阶段 A–G'], 'phases');
contains(mods, ['PCM.cxe', 'EXT 908', 'GameManager_SignContract', 'DialBoxReturn',
  'New_Main_Page_Dashboard', 'wrap', 'replace', 'BuildComponentFromFile', '只读原生数据',
  '不会因此自动回滚', '未发布实验'], 'mods');
console.log('PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.');

// Optional local audit. The public site and ordinary regression suite need no source checkout.
const source = process.argv[2];
if (source) {
  const original = file => read(path.join(source, file));
  const evidence = {
    'HANDOVER.md': ['2027-01-01 04:25', 'v0.8.6-preview', '5435/5563', 'nego-v1.3.0', 'challenge-v2.0.0', '阶段 G', '规划中'],
    'CHANGELOG.md': ['2026-11-28', '5560', 'v0.8.7-preview', '游戏内显示待验证'],
    'README.md': ['2026-12-07', 'nego-v1.4.0'],
    'nego-mod/README.md': ['EXT 908', 'DialBoxReturn', '2027-01-01'],
    'challenge-mod/README.md': ['New_Main_Page_Dashboard', '年度哨兵'],
    'supermod/README.md': ['wrap', 'replace', 'v0.1.0'],
    'docs/SUPERMOD_USAGE.md': ['尚未发布 GitHub Release'],
    'docs/SUPERMOD_ACCEPTANCE.md': ['同包复验待证'],
    'native-ui/README.md': ['v0.9.0', '不写存档', 'BuildComponentFromFile'],
    'docs/NATIVE_RESEARCH_DIGEST.md': ['2026-12-30', '挂载晚于脚本加载'],
    'build/CODEX_HANDOFF_Phase157.md': ['2026-12-15', '不实现车手解约'],
  };
  for (const phase of [40, 53, 135]) evidence['build/PDB_Phase' + phase + '_Report.md'] = ['2026-12-13'];
  for (const [file, terms] of Object.entries(evidence)) contains(original(file), terms, file);

  const dates = [...phases.matchAll(/\bdatetime="(\d{4}-\d\d-\d\d)/g)].map(m => m[1]);
  const documented = new Set(Object.values(evidence).flat());
  for (const date of dates) assert.ok([...documented].some(term => term.startsWith(date)), date);
  const preset = JSON.parse(original('challenge-mod/presets/standard.json'));
  assert.equal(preset.challenges.length, 9);
  assert.equal(preset.settle_month, 12);
  assert.equal(preset.penalty, 500000);
  let total = 0;
  for (const {target, reward} of preset.challenges.find(c => c.id === 'wins').tiers) {
    total += reward;
    contains(mods, ['id="wins' + target + '"', '+' + reward / 10000 + ' 万', '<strong>' + total / 10000 + ' 万</strong>'], 'wins');
  }
  console.log('Source audit passed: ' + Object.keys(evidence).length + ' documents, dated events and standard rewards.');
}
