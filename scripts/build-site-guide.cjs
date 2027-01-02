'use strict';

// node scripts/build-site-guide.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const { build: scan } = require('./build-sitemap.cjs');
const root = path.resolve(__dirname, '..');

// First matching section wins. A new site is visible even before it has a topic.
const sections = [
  ['teyvat', '提瓦特纪行', '沿主线重温旅途，也可以从章节、人物或时间线找故事。', /^\/teyvat\//],
  ['pcm26', 'PCM26 项目', '从研究档案入门，查看汉化进展、Mod 机制和可下载的版本。', /^\/(?:releases\/|pcm26\/(?:$|(?:mods|phases)\/))/],
  ['live', '直播与社群', '从录播切片到弹幕管理和群聊机器人，挑选适合的工具。', /^\/(?:bililive|ds-proxy|qqbot)\//],
  ['tools', '作品与工具', '把玩代码搭建的微缩模型，了解 AI 工作流和在线教学工具。', /^\/(?:works|ai|exesystem)\//],
  ['topics', 'PCM26 专题索引', '按系统查找数据库、脚本和界面资料，交叉核对函数与字段。', /^\/pcm26\/(?:database|staff|vm|gui|functions|fields|cross-references|graph)\//],
  ['records', 'PCM26 研究记录', '逐篇阅读实验过程，回看每次定位问题的线索与结论。', /^\/pcm26\/records\//],
  ['progress', 'PCM26 研究进度', '查找研究任务，追踪待解问题、证据审阅和交接进度。', /^\/pcm26\//],
  ['site', '站点服务', '回到旅者档案，搜索站内内容，了解建站方式和最近的更新。', /^\/(?:[^/]*$|(?:changelog|colophon|notice)\/)/],
  ['more', '更多板块', '浏览新开放的子站和其他独立页面。', /^\//]
];

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', mdash: '—', ndash: '–' };
function plain(markup = '') {
  return markup.replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, code) => {
    if (!code.startsWith('#')) return Object.hasOwn(entities, code) ? entities[code] : raw;
    const n = Number(code.slice(1).replace(/^x/i, '0x'));
    return n && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }).replace(/\s+/g, ' ').trim();
}

function escape(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function readPage(directory, href) {
  const route = decodeURIComponent(href);
  const file = route.slice(1) + (route.endsWith('/') ? 'index.html' : '');
  const html = fs.readFileSync(path.join(directory, file), 'utf8')
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|template|small)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const heading = plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const title = plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
  const name = heading || title || route;
  // Keep short project names on the 404 page and explain them in the guide.
  const labels = {
    '/': '首页 · 旅者档案',
    '/teyvat/timeline3d.html': '3D 微缩时间线',
    '/releases/': '发布与下载',
    '/bililive/': name + ' · 直播录制与切片',
    '/ds-proxy/': name + ' · 弹幕机器人',
    '/qqbot/': name + ' · QQ 群机器人',
    '/works/': name + ' · 代码建模作品',
    '/exesystem/': name + ' · 在线考试与学习'
  };
  return { href, name, label: labels[href] || name, title };
}

function build(directory = root) {
  const groups = sections.map(([id, title, intro, pattern]) => ({ id, title, intro, pattern, pages: [] }));
  // The XML builder returns a string in memory. Never read or rewrite sitemap.xml.
  for (const [, url] of scan(directory).matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const href = new URL(url).pathname;
    if (href === '/sitemap.html' || href === '/en/') continue;
    const group = groups.find(g => g.pattern.test(href));
    group.pages.push(readPage(directory, href));
  }
  return groups.filter(g => g.pages.length);
}

function render(groups) {
  const pages = groups.flatMap(g => g.pages);
  const sites = pages.filter(p => /^\/[^/]+\/$/.test(p.href));
  const short = { '/teyvat/': '提瓦特纪行', '/releases/': '发布与下载' };
  const links = sites.map(p => '      <a href="' + p.href + '">' + escape(short[p.href] || p.name) + '</a>');
  const guide = [
    '    <p id="status" role="status" aria-atomic="true">' + groups.length + ' 个板块 · ' + pages.length + ' 个页面</p>',
    '    <div class="guide">',
    '      <nav aria-label="跳转到板块">',
    ...groups.map(g => '        <a href="#' + g.id + '">' + g.title + '<span>' + g.pages.length + '</span></a>'),
    '      </nav>',
    '      <div id="sections">'
  ];
  for (const g of groups) {
    guide.push(
      '        <section id="' + g.id + '" tabindex="-1" aria-labelledby="' + g.id + '-title">',
      '          <h2 id="' + g.id + '-title">' + g.title + '<small>' + g.pages.length + ' 项</small></h2>',
      '          <p>' + g.intro + '</p>',
      '          <ul>',
      ...g.pages.map(p => {
        const extra = p.title && p.title !== p.label ? ' data-title="' + escape(p.title) + '"' : '';
        return '            <li><a href="' + p.href + '"' + extra + '>' + escape(p.label) + '</a></li>';
      }),
      '          </ul>',
      '          <a class="back" href="#top">返回顶部 ↑</a>',
      '        </section>'
    );
  }
  guide.push('      </div>', '    </div>');
  return { 'sitemap.html': guide, '404.html': links };
}

function main(check) {
  const groups = build();
  const blocks = render(groups);
  const updates = [];
  for (const [name, lines] of Object.entries(blocks)) {
    const file = path.join(root, name);
    const source = fs.readFileSync(file, 'utf8');
    const marker = /(<!-- site-guide:start -->)[\s\S]*?(\r?\n *<!-- site-guide:end -->)/;
    if (!marker.test(source)) throw new Error(name + ' 缺少生成区域标记');
    const html = source.replace(marker, (_, start, end) =>
      start + [ '', ...lines ].join(source.includes('\r\n') ? '\r\n' : '\n') + end);
    if (html !== source) updates.push({ file, name, html });
  }
  console.log('全站导览 ' + groups.length + ' 个板块，' + groups.flatMap(g => g.pages).length +
    ' 个页面，404 含 ' + blocks['404.html'].length + ' 个子站。');
  if (check && updates.length) {
    console.error('需要重新生成 ' + updates.map(u => u.name).join('、'));
    process.exitCode = 1;
    return;
  }
  for (const { file, html } of updates) fs.writeFileSync(file, html);
  console.log(updates.length ? '已更新 ' + updates.map(u => u.name).join('、') : '两页与磁盘一致。');
}

if (require.main === module) main(process.argv.includes('--check'));
module.exports = { build, render };
