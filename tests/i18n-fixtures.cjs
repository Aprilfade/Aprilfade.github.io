'use strict';

const assert = require('node:assert/strict');
const { audit } = require('../scripts/audit-i18n.cjs');
const { origin } = require('../scripts/audit-html.cjs');

const page = (lang, head = '', body = '') =>
  '<!doctype html>\n<HTML data-label="a > b" DIR=ltr LANG="' + lang + '"><head>' + head +
  '</head><body>' + body + '</body></HTML>';
const zh = "<link href='./' hreflang='zh-CN' rel='alternate'>";
const en = '<LINK REL="ALTERNATE" HREFLANG=en href="./en/index.html">';
const rss = '<link rel=alternate type="application/rss+xml" href="feed.xml">';
const home = page('zh-CN', zh + en + rss);
const englishHead = zh.replace('./', '../') + en.replace('./en/index.html', origin + '/en/');
const english = page('en', englishHead);
const pair = (a, b) => ({ 'index.html': a, 'en/index.html': b });
let count = 0;
function check(files, ...expected) {
  const issues = audit(new Map(Object.entries(files)));
  assert.deepEqual(issues.map(i => i.file + ':' + i.rule), expected);
  count++;
}

check(pair(home, english));
check({ '404.html': page('zh-CN', rss), 'english/notes.htm': page('zh-CN') });
check({ 'index.html': '<!-- <html lang="zh-CN" dir=ltr> --><body></body>' }, 'index.html:html-root');
check({ 'index.html': '<html data-lang="zh-CN" data-dir="ltr">' }, 'index.html:html-lang', 'index.html:html-dir');
check({ 'page.html': '<html lang="" dir="rtl">' }, 'page.html:html-lang', 'page.html:html-dir');
check(pair(home.replace('zh-CN', 'en'), english.replace('LANG="en"', 'LANG="zh-CN"')),
  'index.html:html-lang', 'en/index.html:html-lang');
check({ 'en/guide/index.html': page('en') }, 'en/guide/index.html:missing-counterpart');
check(pair(home.replace(en, ''), english), 'index.html:missing-alternate');
check(pair(home, english.replace("href='../'", "href='./'")),
  'en/index.html:alternate-href', 'en/index.html:missing-alternate');
check(pair(home, english.replace('HREFLANG=en', '')),
  'en/index.html:hreflang', 'en/index.html:missing-alternate');
check(pair(home.replace(zh, zh + zh), english), 'index.html:duplicate-hreflang');
check(pair(home.replace('./en/index.html', 'https://example.org/en/'), english),
  'index.html:alternate-href', 'index.html:missing-alternate');
check(pair(home.replace('./en/index.html', '/%xx'), english),
  'index.html:alternate-href', 'index.html:missing-alternate');
check(pair(home.replace(en, en.replace('ALTERNATE', 'canonical')), english),
  'index.html:alternate-link', 'index.html:missing-alternate');
check(pair(page('zh-CN', zh, en), english), 'index.html:alternate-link', 'index.html:missing-alternate');
check(pair(home.replace(zh, zh + zh.replace('zh-CN', 'x-default')), english));
check(pair(page('zh-CN', zh + rss + '<!-- ' + en + ' --><script>' + en + '</script><template>' +
  en + '</template><style>' + en + '</style>'), english), 'index.html:missing-alternate');

const toEn = '<a href="/en/" hreflang="en">English</a>';
const toZh = '<a href="../" rel="alternate">Chinese</a>';
check(pair(page('zh-CN', rss, toEn), page('en', '', toZh)));
check(pair(page('zh-CN', rss, toEn), page('en')), 'en/index.html:missing-link');
check(pair(page('zh-CN', '', '<div hidden>' + toEn + '</div>'), page('en', '', toZh)), 'index.html:missing-link');
const search = '<a href="../search.html" hreflang="zh-CN">Search</a>';
check({ ...pair(home, page('en', englishHead, search)), 'search.html': page('zh-CN') });
check({ ...pair(home, page('en', englishHead, search.replace('zh-CN', 'en'))), 'search.html': page('zh-CN') },
  'en/index.html:anchor-hreflang');
check({ ...pair(page('zh-CN', rss, toEn), page('en', '', search)), 'search.html': page('zh-CN') },
  'en/index.html:missing-link');
check(pair(home, page('en', '<base href="/en/">' + englishHead)));
check(pair(home, page('en', '<base href="https://example.org/">' + englishHead)),
  'en/index.html:alternate-href', 'en/index.html:missing-alternate');
check(pair(home, page('en', englishHead.replace('zh-CN', 'zh'))),
  'en/index.html:hreflang', 'en/index.html:missing-alternate');
check(pair(page('zh-CN', rss), page('en', rss)), 'en/index.html:missing-link', 'index.html:missing-link');

const guide = '<link rel=alternate hreflang=zh-CN href="/guide/">' +
  '<link rel=alternate hreflang=en href="/en/guide/">';
check({ 'guide/index.html': page('zh-CN', guide), 'en/guide/index.html': page('en', guide) });
check({ 'guide/index.html': page('zh-CN', guide), 'en/guide/index.html': page('en', guide.replace('/guide/', '/')),
  'index.html': page('zh-CN') }, 'en/guide/index.html:alternate-href', 'en/guide/index.html:missing-alternate');
check({ 'guide/start.htm': page('zh-CN', '', toEn.replace('/en/', '../en/guide/start.htm')),
  'en/guide/start.htm': page('en', '', toZh.replace('../', '../../guide/start.htm')) });
const external = '<a hreflang="fr" href="https://example.org/guide/">Guide</a>';
check({ 'index.html': page('zh-CN', '', external) });
check(pair(page('zh-CN', '', external), page('en', '', toZh)), 'index.html:missing-link');
console.log('i18n fixtures passed:', count);
