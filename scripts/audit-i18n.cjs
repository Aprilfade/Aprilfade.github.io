'use strict';

// node scripts/audit-i18n.cjs — check the published HTML, including noindex pages.
const fs = require('node:fs');
const path = require('node:path');
const { htmlFiles, origin } = require('./audit-html.cjs');
const { parse } = require('./audit-a11y.cjs');

const language = file => file.startsWith('en/') ? 'en' : 'zh-CN';
const counterpart = file => file.startsWith('en/') ? file.slice(3) : 'en/' + file;

function destination(href, base, pages) {
  if (!href?.trim()) return;
  try {
    const url = new URL(href, base);
    // External links cannot serve as local versions. Their content is out of scope.
    if (url.origin !== origin) return null;
    const file = decodeURIComponent(url.pathname.slice(1));
    if (pages.has(file)) return file;
    const index = path.posix.join(file, 'index.html');
    if (pages.has(index)) return index;
  } catch {
    // Report a bad URL at its tag and continue checking the other pages.
  }
}

function audit(pages) {
  const issues = [];
  const metadata = new Map();
  for (const [file, html] of pages) {
    const nodes = parse(html);
    const root = nodes[0];
    const head = nodes.find(n => n.name === 'head');
    const peer = counterpart(file);
    function report(node, rule, detail) {
      const line = html.slice(0, node?.offset ?? 0).split('\n').length;
      issues.push({ file, line, rule, detail });
    }
    if (root?.name !== 'html') {
      report(null, 'html-root', 'missing <html>');
    } else {
      if (root.attrs.lang !== language(file)) report(root, 'html-lang', 'expected ' + language(file));
      if (root.attrs.dir !== 'ltr') report(root, 'html-dir', 'expected ltr');
    }

    let base = new URL('/' + file.split('/').map(encodeURIComponent).join('/'), origin);
    const baseTag = head?.children.find(n => n.name === 'base' && 'href' in n.attrs);
    if (baseTag) {
      try { base = new URL(baseTag.attrs.href, base); }
      catch { report(baseTag, 'base-url', 'invalid base href'); }
    }
    const alternates = new Set();
    let switchLink = false;
    for (const node of nodes) {
      const { name, attrs } = node;
      if (name !== 'link' && name !== 'a') continue;
      const alternate = attrs.rel?.toLowerCase().split(/\s+/).includes('alternate');
      const lang = attrs.hreflang;
      if (!alternate && lang === undefined) continue;
      // RSS, Atom and other representations are not translations.
      if (attrs.type && !/^text\/html(?:;|$)/i.test(attrs.type)) continue;
      const target = destination(attrs.href, base, pages);
      if (name === 'a') {
        // A language hint on a normal link (e.g. to Chinese search) is not a translation.
        if (target === null) continue;
        if (lang !== undefined && (!target || lang !== language(target))) {
          report(node, 'anchor-hreflang', 'expected a matching local page and language');
        } else if (target === peer && !node.hidden) {
          switchLink = true;
        }
        continue;
      }
      if (!alternate || !head?.children.includes(node)) {
        report(node, 'alternate-link', 'expected <link rel="alternate"> in <head>');
        continue;
      }
      const expected = lang === 'x-default' ? [file, peer] : [lang === language(file) ? file : peer];
      if (lang !== 'zh-CN' && lang !== 'en' && lang !== 'x-default') {
        report(node, 'hreflang', 'expected zh-CN, en or x-default');
      } else if (!expected.includes(target)) {
        report(node, 'alternate-href', lang + ' must point to ' + expected.join(' or '));
      } else if (alternates.has(lang)) {
        report(node, 'duplicate-hreflang', lang);
      } else {
        alternates.add(lang);
      }
    }
    metadata.set(file, { alternates, switchLink, report, head });
  }

  // Each /en/ page needs a Chinese original. A Chinese-only page needs no alternate.
  for (const [en, english] of metadata) {
    if (language(en) !== 'en') continue;
    const zh = counterpart(en);
    const chinese = metadata.get(zh);
    if (!chinese || language(zh) !== 'zh-CN') {
      english.report(english.head, 'missing-counterpart', 'expected ' + zh);
      continue;
    }
    // With HTML alternates, both heads must list the same set, including themselves.
    // Pairs without head metadata can instead use reciprocal language switch links.
    const useHead = english.alternates.size || chinese.alternates.size;
    for (const [file, page] of [[en, english], [zh, chinese]]) {
      if (useHead) {
        for (const target of [zh, en]) {
          if (!page.alternates.has(language(target))) {
            page.report(page.head, 'missing-alternate', language(target) + ' -> ' + target);
          }
        }
      } else if (!page.switchLink) {
        page.report(page.head, 'missing-link', 'expected language link to ' + counterpart(file));
      }
    }
  }
  return issues;
}

if (require.main === module) {
  const files = htmlFiles();
  const pages = new Map(files.map(file => [file, fs.readFileSync(path.join(__dirname, '..', file), 'utf8')]));
  const issues = audit(pages);
  for (const { file, line, rule, detail } of issues) console.log(file + ':' + line, rule, detail);
  console.log('i18n audit:', files.length, 'pages,', files.filter(f => language(f) === 'en').length,
    'English,', issues.length, 'issues');
  if (!files.length || issues.length) process.exitCode = 1;
}

module.exports = { audit };
