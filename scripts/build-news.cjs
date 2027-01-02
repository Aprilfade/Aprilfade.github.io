'use strict';

// node scripts/build-news.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const { catalogues, pubDate, xml } = require('./build-feeds.cjs');
const file = path.join(__dirname, '..', 'index.html');
const start = '<!-- site-news:start -->';
const end = '<!-- site-news:end -->';

function latest(home) {
  const sources = { changelog: '更新志', releases: '发布' };
  const { pages } = catalogues(home, Object.keys(sources));
  const records = [];
  for (const { dir, items } of pages) {
    for (const { day, heading, link } of items) {
      if (day === undefined) continue;
      pubDate(day); // Reject invalid calendar dates even below the cutoff.
      records.push({ day, heading, source: sources[dir], href: './' + dir + '/' + new URL(link).hash });
    }
  }
  // Stable sort keeps changelog before releases and source order within each day.
  records.sort((a, b) => a.day === b.day ? 0 : a.day > b.day ? -1 : 1);
  if (records.length < 5) throw new Error('更新志和发布记录中有明确日期的条目不足 5 条');
  return records.slice(0, 5);
}

function build(home) {
  const nav = home.match(/<nav\b[^>]*aria-label="站点更新"[^>]*>[\s\S]*?<\/nav>/);
  const from = home.indexOf(start);
  const to = home.indexOf(end);
  if (!nav || from < nav.index || to < from || to >= nav.index + nav[0].length ||
      from !== home.lastIndexOf(start) || to !== home.lastIndexOf(end)) {
    throw new Error('index.html 的站点更新导航内应有唯一且有序的 site-news 起止标记');
  }
  const rows = latest(home).map(({ day, heading, source, href }) =>
    '          <li><time datetime="' + day + '">' + day + '</time><span>' + source +
    '</span><a href="' + xml(href) + '">' + xml(heading) + '</a></li>');
  const newline = home.includes('\r\n') ? '\r\n' : '\n';
  const block = ['', '        <ol>', ...rows, '        </ol>', '        '].join(newline);
  return home.slice(0, from + start.length) + block + home.slice(to);
}

function main(args) {
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    throw new Error('用法：node scripts/build-news.cjs [--check]');
  }
  const home = fs.readFileSync(file, 'utf8');
  const expected = build(home);
  if (home === expected) return console.log('首页最新动态与来源一致（5 条）。');
  if (args.length) throw new Error('index.html 最新动态已过期，请运行 node scripts/build-news.cjs');
  fs.writeFileSync(file, expected);
  console.log('已更新首页最新动态（5 条）。');
}

try { main(process.argv.slice(2)); }
catch (error) { console.error('build-news: ' + error.message); process.exitCode = 1; }
