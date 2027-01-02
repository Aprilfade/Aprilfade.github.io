'use strict';

// node scripts/build-feeds.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = dir => fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8');

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', mdash: '—', ndash: '–', hellip: '…' };
function plain(html) {
  return html.replace(/<br\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, name) => {
      if (name[0] !== '#') return Object.hasOwn(entities, name) ? entities[name] : raw;
      return String.fromCodePoint(Number(name.slice(1).replace(/^x/i, '0x')));
    }).replace(/\s+/g, ' ').trim();
}

function xml(text) {
  if (/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(text)) {
    throw new Error('Invalid XML character');
  }
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function field(html, pattern) {
  const value = plain(html.match(pattern)?.[1] || '');
  if (!value) throw new Error('Missing feed field: ' + pattern);
  return value;
}

function pubDate(day) {
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new Error('Invalid publication date: ' + day);
  }
  return date.toUTCString();
}

// Only use an explicit package date for the exact product and version.
// The handover date and dates of game tests are unrelated to publication.
function packageDates() {
  const dates = new Map();
  if (!fs.existsSync(path.join(root, 'pcm26/phases/index.html'))) return dates;
  for (const [row] of read('pcm26/phases').matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const day = row.match(/发布包日期为\s*<time\b[^>]*\sdatetime="([^"]+)"/)?.[1];
    if (!day) continue;
    const product = field(row, /<th\b[^>]*>([\s\S]*?)(?:<small>|<\/th>)/);
    const version = field(row, /<span class="version">([^<]+)<\/span>/);
    dates.set(product + ' ' + version, day);
  }
  return dates;
}

function catalogue(dir, home) {
  const html = read(dir).replace(/<!--[\s\S]*?-->/g, '');
  const url = field(html, /<link rel="canonical" href="([^"]+)"/);
  if (url !== new URL(dir + '/', home).href) throw new Error('Unexpected canonical URL in ' + dir);
  const title = field(html, /<title>([\s\S]*?)<\/title>/);
  const description = field(html, /<meta name="description" content="([^"]+)"/);
  const releases = dir === 'releases';
  const dates = releases && packageDates();
  const notes = html.match(/<aside\b[^>]*>[\s\S]*?<\/aside>/)?.[0] || '';
  // gallery.js selects the model at the same index as the matching tab.
  const works = dir === 'works';
  const tabs = [...html.matchAll(/<button\b[^>]*\sdata-work="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  const items = [];

  for (const [, attrs, article] of html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)) {
    const id = works ? tabs[items.length] : field(attrs, /\sid="([^"]+)"/);
    if (works && (!id || !/\sdata-model="/.test(attrs))) throw new Error('Missing work tab or model');
    if (seen.has(id)) throw new Error('Duplicate article: ' + id);
    seen.add(id);
    const body = article.split(/<details\b/i, 1)[0];
    const link = new URL('#' + encodeURIComponent(id), url).href;
    let guid = link;
    let heading = field(body, dir === 'changelog' ? /<h3\b[^>]*>([\s\S]*?)<\/h3>/ : /<h2\b[^>]*>([\s\S]*?)<\/h2>/);
    let summary = field(body, works ? /<p class="story">([\s\S]*?)<\/p>/ : /<p\b[^>]*>([\s\S]*?)<\/p>/);
    let day = body.match(/<time\b[^>]*\sdatetime="([^"]+)"/)?.[1];

    if (releases) {
      const version = field(body, /(?:<code>|<span class="status">)([^<]+)</);
      heading += ' ' + version;
      day ??= dates.get(heading);
      // A version change on a permanent card should reach existing subscribers.
      guid += '@' + encodeURIComponent(version);
      const label = { zh: '汉化', 'nego-mod': 'nego' }[id];
      for (const [note, name, later] of notes.matchAll(/<p>\s*<a\b[^>]*>([^<]+?)[ -](v[^<]+)<\/a>[\s\S]*?<\/p>/g)) {
        if (name !== label) continue;
        summary += ' 后续版本：' + plain(note);
        guid += '@' + encodeURIComponent(later);
      }
    } else if (!works) {
      const version = body.match(/<b>(v\d[^<]*)<\/b>/)?.[1];
      if (version) heading = plain(version) + ' ' + heading;
    }

    items.push({ heading, link, guid, summary, day });
  }
  if (!items.length || items.length !== html.match(/<article\b/gi).length || (works && items.length !== tabs.length)) {
    throw new Error('Incomplete article list in ' + dir);
  }
  return { dir, title, url, description, items };
}

function render({ dir, title, url, description, items }) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>' + xml(title) + '</title>',
    '    <link>' + xml(url) + '</link>',
    '    <description>' + xml(description) + '</description>',
    '    <language>zh-CN</language>',
    '    <atom:link rel="self" type="application/rss+xml" href="' + xml(new URL('feed.xml', url).href) + '"/>',
  ];
  for (const { heading, link, guid, summary, day, category } of items) {
    lines.push('    <item>',
      '      <title>' + xml(heading) + '</title>',
      '      <link>' + xml(link) + '</link>',
      '      <guid isPermaLink="false">' + xml(guid) + '</guid>',
      '      <description>' + xml(summary) + '</description>');
    if (category) lines.push('      <category>' + xml(category) + '</category>');
    if (day) lines.push('      <pubDate>' + pubDate(day) + '</pubDate>');
    lines.push('    </item>');
  }
  lines.push('  </channel>', '</rss>', '');
  return { file: dir ? dir + '/feed.xml' : 'feed.xml', content: lines.join('\n'), count: items.length };
}

// The homepage also needs the original dates, before RSS fills in page dates.
function catalogues(home, dirs) {
  const url = field(home, /<link rel="canonical" href="([^"]+)"/);
  return { url, pages: dirs.map(dir => catalogue(dir, url)) };
}

function build() {
  const home = read('');
  const title = field(home, /<title>([\s\S]*?)<\/title>/) + ' · 全站更新';
  const description = '站点更新志、PCM26 发布与下载和微缩图鉴作品。';
  const categories = { changelog: '更新志', releases: '发布', works: '作品' };
  const { url, pages } = catalogues(home, Object.keys(categories));
  const sitemap = path.join(root, 'sitemap.xml');
  const source = fs.existsSync(sitemap) ? fs.readFileSync(sitemap, 'utf8') : '';
  const modified = new Map([...source.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
    .map(([, link, date]) => [link, date]));

  // Prefer the checked-in lastmod. On a first build use build-sitemap's UTC rule.
  const items = pages.flatMap(page => {
    const updated = modified.get(page.url) ??
      fs.statSync(path.join(root, page.dir, 'index.html')).mtime.toISOString().slice(0, 10);
    return page.items.map(item => ({
      ...item, category: categories[page.dir], day: item.day ?? updated,
      summary: item.day ? item.summary : item.summary + '（原文未注明日期，采用页面更新日。）'
    }));
  });
  items.sort((a, b) => b.day.localeCompare(a.day));
  return [render({ title, url, description, items }),
    ...pages.filter(page => page.dir !== 'works').map(render)];
}

function main(args) {
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    throw new Error('用法：node scripts/build-feeds.cjs [--check]');
  }
  for (const { file, content, count } of build()) {
    const target = path.join(root, file);
    const current = fs.existsSync(target) && fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
    if (current !== content) {
      if (args.length) throw new Error(file + ' 缺失或过期，请运行 node scripts/build-feeds.cjs');
      fs.writeFileSync(target, content);
    }
    console.log(file + ': ' + count + (args.length ? ' items, up to date' : ' items'));
  }
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error('build-feeds: ' + error.message); process.exitCode = 1; }
}
module.exports = { build, catalogues, pubDate, xml };
