'use strict';
// Run from the site checkout alongside the source notes. No build step.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('changelog/index.html');
const log = read('CHANGELOG.md').split(/^## \[/m).slice(1);
const capture = (text, re) => Array.from(text.matchAll(re), m => m[1]);

// Check each fact against the corresponding version section or project note.
// The first phrase of each version must also occur in CHANGELOG.md.
const versions = {
  'v0.6.0': ['PCM26', '来源记录 ID', '10 条图谱关系', 'JSON', '数组'],
  'v0.5.0': ['PCM26', '14 天', '未完成任务', '历史记录', '优先级', 'JSON'],
  'v0.4.0': ['PCM26', '研究任务工作台', '负责人', '目标日期', '证据状态', '只读'],
  'v0.3.0': ['PCM26', '数据库字段', '研究记录', '函数', '证据状态', '反查'],
  'v0.2.1': ['修复', '透明', 'Reveal', '滚动监听'],
  'v0.2.0': ['首页', '派蒙', '蒙德', '至冬', '纹样', '七元素主题'],
};
const projects = {
  sitemap: ['skeleton', '全站', '36', '43', '生成'],
  search: ['search', '全站', '空格', '子站名', '搜索条件', 'Enter', 'Esc'],
  works: ['works', '作品', '风栖屿', '花信', '双指', '回到全景', 'WebGL 2'],
  teyvat: ['teyvat', '提瓦特', '章节总表', '按章筛选', '摩拉克斯', '钟离'],
  islands: ['teyvat3d', '提瓦特', '微缩时间线', '浮岛', '左右方向键', '单幕正文'],
  phases: ['pcm26-phases', 'PCM26', '阶段进度', '原生 Mod 机制', '奖金算例', '折叠说明'],
  releases: ['releases', 'PCM26', '汉化', '派蒙助手', 'supermod', '规划中'],
  ai: ['aiworkflow', '工具', 'Codex', 'DeepSeek API', '回复弹幕', '辅助批改主观题'],
  exam: ['exesystem', '工具', '二次函数', '组卷、批改与复习', '切换截图', 'Esc'],
  qqbot: ['qqbot', '工具', '群规', '试运行', '操作审计', '入群审批'],
  live: ['dsproxy', '直播', '开播与下播演示', '护主', '场次报告', '按天存档'],
  clips: ['bililive', '直播', '录播', '转弹幕', '切片', '压制', '投稿', '弹幕布局'],
};

function evidence(id) {
  if (Object.hasOwn(versions, id)) {
    const [tag, ...facts] = versions[id];
    const section = log.find(part => part.startsWith(id.slice(1) + ']'));
    assert.ok(section?.includes(facts[0]), id + ' missing in CHANGELOG.md');
    const status = section.split(/\r?\n/)[0].split(' — ')[1];
    assert.match(status, /^(?:\d{4}-\d\d-\d\d|待正式 Release)$/);
    const date = status.startsWith('待') ? null : status;
    const files = ['CHANGELOG.md'];
    let source = section;
    if (id !== 'v0.2.1') {
      const file = 'RELEASE_NOTES_' + id + '.md';
      files.push(file);
      source = read(file);
      assert.ok(source.split(/\r?\n/)[0].endsWith(' ' + id), file);
      // The early notes have no dates. Check the dated release notes against the log.
      if (id !== 'v0.2.0' && id !== 'v0.3.0') {
        const dates = new Set(source.match(/\d{4}-\d\d-\d\d/g));
        assert.deepEqual([...dates], [date], file + ' conflicts with CHANGELOG.md');
      }
    }
    return { tag, facts, files, source, date };
  }
  assert.ok(Object.hasOwn(projects, id), 'Unknown entry ' + id);
  const [suffix, tag, ...facts] = projects[id];
  const file = 'PROGRESS-site-' + suffix + '.md';
  const source = read(file);
  // A map generation time only dates the map, never the sites it lists.
  const date = id === 'sitemap' ? source.match(/最后生成于 \*\*(\d{4}-\d\d-\d\d) /)?.[1] : null;
  if (id === 'sitemap') assert.ok(date, 'Map generation date missing');
  return { tag, facts, files: [file], source, date };
}

const ids = capture(html, /\bid="([^"]+)"/g);
assert.equal(new Set(ids).size, ids.length, 'Duplicate ID');
// The shared command palette is the only script on this otherwise static page.
assert.doesNotMatch(html.replace('<script src="../assets/command-palette.js" defer></script>', ''), /<(?:script|base|iframe)\b/i);
assert.doesNotMatch(read('changelog/changelog.css'), /@import|url\(/i);
const entries = [...html.matchAll(/<article id="([^"]+)">([\s\S]*?)<\/article>/g)];
assert.deepEqual(entries.map(m => m[1]).sort(), [...Object.keys(versions), ...Object.keys(projects)].sort());
assert.equal(entries.length, (html.match(/<article\b/g) || []).length);
let previous;
let dated = 0;
for (const [article, id, body] of entries) {
  const { tag, facts, files, source, date } = evidence(id);
  const version = Object.hasOwn(versions, id);
  const group = date ? 'dated' : version ? 'versions' : 'projects';
  assert.ok(html.split('<section id="' + group + '"')[1]?.split('</section>')[0].includes(article), id);
  assert.ok(body.includes('<span class="tag">' + tag + '</span>'), id);
  assert.ok(body.includes('<h3><a href="#' + id + '">'), id);
  assert.match(body, /<details>\s*<summary>[^<]+<\/summary>\s*<p>[^<]+<\/p>\s*<div class="visit"><a href="\.\.\//);
  assert.deepEqual(capture(body, /<code>([^<]+)<\/code>/g), files, id + ' sources');
  const copy = body.replace(/<code>[^<]+<\/code>/g, '').replace(/<[^>]+>/g, ' ');
  for (const fact of facts) {
    const matches = text => /^\d/.test(fact)
      ? new RegExp('(?<!\\d)' + fact + '(?!\\d)').test(text)
      : text.includes(fact);
    assert.ok(matches(source) && matches(copy), id + ' missing shared fact ' + fact);
  }
  assert.deepEqual(copy.match(/v\d+(?:\.\d+)+|\d+\.\d+\.\d+/gi) || [], version ? [id] : [], id);
  assert.deepEqual(copy.match(/\d{4}[-./年]\d{1,2}[-./月]\d{1,2}/g) || [], date ? [date] : [], id);
  assert.equal((body.match(/<time\b/g) || []).length, date ? 1 : 0, id);
  if (date) {
    assert.ok(body.includes('<time datetime="' + date + '">' + date + '</time>'), id);
    assert.ok(!previous || previous.date >= date, 'Out of order at ' + id);
    if (previous?.date === date && version && previous.version) {
      assert.ok(previous.id.localeCompare(id, 'en', { numeric: true }) > 0, 'Version order at ' + id);
    }
    previous = { date, id, version };
    dated++;
  }
}

const home = read('index.html').match(/<section\b[^>]*id="archive"[^>]*>[\s\S]*?<\/section>/)?.[0];
assert.equal(home?.match(/<a href="\.\/changelog\/">更新志/g)?.length, 1, 'Homepage entry');
const canonical = '<link rel="canonical" href="https://aprilfade.github.io/changelog/">';
assert.ok(html.includes(canonical), 'Changelog canonical');
const links = capture(html.replace(canonical, ''), /\b(?:href|src)\s*=\s*["']([^"']*)["']/gi);
for (const link of links) {
  assert.match(link, /^(?:\.\.?\/|#.)/, 'Only relative links allowed');
  const [file, hash] = link.split('#');
  const target = path.resolve(__dirname, file, !file || file.endsWith('/') ? 'index.html' : '');
  assert.ok(target.startsWith(path.dirname(__dirname) + path.sep) && fs.statSync(target, { throwIfNoEntry: false })?.isFile(), link);
  if (hash) {
    const targetIds = target === path.join(__dirname, 'index.html') ? ids :
      capture(fs.readFileSync(target, 'utf8'), /\sid=["']([^"']+)["']/g);
    assert.ok(targetIds.includes(hash), link);
  }
}
console.log('PASS: ' + entries.length + ' entries (' + dated + ' dated), ' + Object.keys(versions).length +
  ' versions, source notes, homepage entry and ' + links.length + ' local references.');
