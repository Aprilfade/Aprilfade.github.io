'use strict';

// node scripts/build-site.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const changelog = 'changelog/check.cjs';
const notice = 'scripts/build-notice.cjs';
const guide = 'scripts/build-site-guide.cjs';
const sitemap = 'scripts/build-sitemap.cjs';
const search = 'scripts/build-search-index.cjs';
const feeds = 'scripts/build-feeds.cjs';
const news = 'scripts/build-news.cjs';
const feedFiles = ['feed.xml', 'changelog/feed.xml', 'releases/feed.xml'];

function isFile(name) {
  return fs.statSync(path.join(root, name), { throwIfNoEntry: false })?.isFile();
}

function run(script, ...args) {
  console.log('> node ' + [script, ...args].join(' '));
  const result = spawnSync(process.execPath, [script, ...args], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(script + ' 执行失败 (' + (result.signal || result.status) + ')');
}

function compare(name, expected) {
  if (!isFile(name)) throw new Error('缺少 ' + name + '，请运行 node scripts/build-site.cjs');
  const actual = fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
  if (actual !== expected) throw new Error(name + ' 已过期，请运行 node scripts/build-site.cjs');
  console.log(name + ' 与生成结果一致。');
}

function main(args) {
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    throw new Error('用法：node scripts/build-site.cjs [--check]');
  }
  const check = args[0] === '--check';
  const scripts = [changelog, guide, sitemap, search, notice];
  // A remaining feed also indicates a missing generator in an RSS checkout.
  const hasFeeds = isFile(feeds) || feedFiles.some(isFile);
  if (hasFeeds) scripts.push(feeds, news);
  for (const script of scripts) {
    if (!isFile(script)) throw new Error('缺少脚本 ' + script);
  }

  // The changelog link check needs the RSS files even on a clean build.
  // Final generation below picks up the refreshed sitemap dates.
  if (hasFeeds && (check || !feedFiles.every(isFile))) run(feeds, ...args);
  if (hasFeeds) run(news, ...args);
  run(changelog);
  run(notice, ...args);
  // Both generators scan HTML, including the guide's output.
  run(guide, ...args);
  if (check) {
    // Neither CLI supports --check. Use their in-memory builders instead.
    compare('sitemap.xml', require(path.join(root, sitemap)).build());
    const entries = require(path.join(root, search)).build();
    if (!entries.length) throw new Error('没有找到可搜索的内容');
    compare('search-index.json', JSON.stringify(entries) + '\n');
  } else {
    run(sitemap);
    run(search);
    if (hasFeeds) run(feeds);
  }
  console.log(check ? '站点校验通过。' : '站点生成完成。');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error('build-site: ' + error.message);
  process.exitCode = 1;
}
