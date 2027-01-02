'use strict';

// node scripts/audit-html.cjs — inspect source before a browser repairs its DOM.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://aprilfade.github.io';
const excluded = new Set(['node_modules', 'vendor', 'tests', 'scripts', 'artifacts', 'shots',
  'coverage', 'playwright-report', 'test-results', 'tmp', 'temp', 'dist', 'build']);

function htmlFiles(dir = '') {
  const files = [];
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (/^[._]|^playwright[_-]/.test(entry.name) || excluded.has(entry.name)) continue;
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...htmlFiles(file));
    else if (entry.isFile() && /\.html?$/i.test(file)) files.push(file);
  }
  return files.sort();
}

const rules = ['unclosed', 'nesting', 'duplicate-id', 'img-size', 'external-noopener',
  'form-name', 'iframe-title', 'viewport-missing', 'viewport-duplicate', 'doctype-missing'];
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const rawText = new Set('script style textarea title iframe xmp noembed noframes'.split(' '));
const blocks = /^(address|article|aside|blockquote|details|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|main|menu|nav|ol|p|pre|search|section|table|ul)$/;
// Optional end tags. A new sibling can close several levels, e.g. td, tr, tbody.
const closeBefore = {
  head: /^body$/, p: blocks, li: /^li$/, dt: /^(dt|dd)$/, dd: /^(dt|dd)$/,
  rt: /^(rt|rp)$/, rp: /^(rt|rp)$/, option: /^(option|optgroup|hr)$/, optgroup: /^optgroup$/,
  colgroup: /^(thead|tbody|tfoot|tr)$/, thead: /^(tbody|tfoot)$/, tbody: /^(tbody|tfoot)$/,
  tr: /^(tr|tbody|tfoot)$/, td: /^(th|td|tr|tbody|tfoot)$/, th: /^(th|td|tr|tbody|tfoot)$/,
};
const optionalEnd = new Set(['html', 'body', 'tfoot', ...Object.keys(closeBefore)]);
const parents = {
  li: /^(ol|ul|menu)$/, dt: /^(dl|div)$/, dd: /^(dl|div)$/, optgroup: /^select$/,
  thead: /^table$/, tbody: /^table$/, tfoot: /^table$/, caption: /^table$/, colgroup: /^table$/,
  tr: /^(table|thead|tbody|tfoot)$/, th: /^tr$/, td: /^tr$/, col: /^(table|colgroup)$/,
};
function invalidChild(parent, name) {
  if (name === 'script' || name === 'template') return false;
  if (/^(ul|ol|menu)$/.test(parent)) return name !== 'li';
  if (parent === 'table') return !/^(caption|colgroup|col|thead|tbody|tfoot|tr)$/.test(name);
  if (/^(thead|tbody|tfoot)$/.test(parent)) return name !== 'tr';
  if (parent === 'tr') return name !== 'td' && name !== 'th';
  return blocks.test(name) && /^(span|em|strong|small|i|b|label|button|code|h[1-6])$/.test(parent);
}

function decode(s) {
  return s.replace(/&(?:#(x[\da-f]+|\d+)|(amp|quot|apos|lt|gt|colon|sol|Tab|NewLine));/gi,
    (ref, code, key) => {
      if (!code) return ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', colon: ':',
        sol: '/', Tab: '\t', NewLine: '\n' })[key] ?? ref;
      const n = Number(code.replace(/^x/i, '0x'));
      return n <= 0x10ffff ? String.fromCodePoint(n) : ref;
    });
}

function attributes(text) {
  const attrs = Object.create(null);
  for (const m of text.matchAll(/([^\s=<>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    attrs[m[1].toLowerCase()] ??= decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function external(href) {
  if (!href) return false;
  try {
    const url = new URL(href, origin);
    return /^https?:$/.test(url.protocol) && url.origin !== origin;
  } catch {
    return false;
  }
}

function audit(html) {
  const issues = [];
  const stack = [];
  const ids = new Map();
  let viewport = false;
  let pastHead = false;
  function position(offset) {
    const before = html.slice(0, offset);
    return { line: before.split('\n').length, column: offset - before.lastIndexOf('\n') };
  }
  function report(rule, node, detail = '') {
    issues.push({ rule, ...position(node?.offset || 0), tag: node?.name || 'html', detail });
  }
  function check(node, a) {
    const { name } = node;
    if (a.id) {
      if (ids.has(a.id)) report('duplicate-id', node, 'first at line ' + position(ids.get(a.id)).line);
      else ids.set(a.id, node.offset);
    }
    if (name === 'img') {
      const missing = ['width', 'height'].filter(k => !/^\d+$/.test(a[k]?.trim()) || !Number(a[k]));
      if (missing.length) report('img-size', node, missing.join('+'));
    }
    if (name === 'a' && external(a.href) && !a.rel?.toLowerCase().split(/\s+/).includes('noopener')) {
      report('external-noopener', node);
    }
    const field = name === 'select' || name === 'textarea' ||
      (name === 'input' && !/^(button|submit|reset|image)$/i.test(a.type));
    if ((name === 'form' || field) && !a.name?.trim()) report('form-name', node);
    if (name === 'iframe' && !a.title?.trim()) report('iframe-title', node);
    if (name === 'meta' && a.name?.trim().toLowerCase() === 'viewport') {
      if (viewport) report('viewport-duplicate', node);
      if (!pastHead) viewport = true;
    }
  }

  const start = html.replace(/<!--[\s\S]*?-->/g, '').trimStart();
  if (!/^<!doctype\s+html(?:\s[^>]*)?>/i.test(start)) report('doctype-missing');
  // Treat quoted '>' as data. Jump over raw text so JS strings cannot open tags.
  const tokens = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<(\/?)([a-z][\w:.-]*)(?=[\s/>]|$)(?:((?:[^<>"']|"[^"]*"|'[^']*')*)>)?/gi;
  let match;
  while ((match = tokens.exec(html))) {
    const [token, closing, tag, attrs] = match;
    if (!tag) continue;
    const name = tag.toLowerCase();
    const node = { name, offset: match.index };
    if (attrs === undefined) {
      report('unclosed', node, 'missing > or unmatched quote');
      continue;
    }
    if ((closing && name === 'head') || name === 'body') pastHead = true;
    if (closing) {
      const index = stack.findLastIndex(open => open.name === name);
      if (index < 0) {
        report('nesting', node, 'unexpected </' + name + '>');
        continue;
      }
      while (stack.length > index + 1) {
        const open = stack.pop();
        if (optionalEnd.has(open.name)) continue;
        const rule = name === 'body' || name === 'html' ? 'unclosed' : 'nesting';
        report(rule, open, 'still open at </' + name + '>');
      }
      stack.pop();
      continue;
    }

    while (Object.hasOwn(closeBefore, stack.at(-1)?.name) && closeBefore[stack.at(-1).name].test(name)) {
      stack.pop();
    }
    const parent = stack.at(-1);
    const foreign = name === 'svg' || name === 'math' || (parent?.foreign && parent.name !== 'foreignobject');
    if (!foreign) {
      if (invalidChild(parent?.name, name) ||
          (Object.hasOwn(parents, name) && parent?.name !== 'template' && !parents[name].test(parent?.name))) {
        report('nesting', node, 'invalid parent <' + (parent?.name || 'document') + '>');
      }
      if (['a', 'form', 'button'].includes(name) && stack.some(open => open.name === name)) {
        report('nesting', node, 'nested <' + name + '>');
      }
    }
    // SVG IDs share the document namespace. Template content belongs to a fragment.
    if (!parent?.inert) check(node, attributes(attrs));
    if (foreign ? token.endsWith('/>') : voidTags.has(name)) continue;
    if (rawText.has(name) && !foreign) {
      const end = new RegExp('</' + name + '\\s*>', 'ig');
      end.lastIndex = tokens.lastIndex;
      if (!end.exec(html)) {
        report('unclosed', node);
        break;
      }
      tokens.lastIndex = end.lastIndex;
      continue;
    }
    stack.push({ ...node, foreign, inert: parent?.inert || name === 'template' });
  }
  for (const open of stack) if (!optionalEnd.has(open.name)) report('unclosed', open);
  if (!viewport) report('viewport-missing');
  return issues;
}

if (require.main === module) {
  const files = htmlFiles();
  const groups = new Map(rules.map(rule => [rule, []]));
  let total = 0;
  for (const file of files) {
    for (const issue of audit(fs.readFileSync(path.join(root, file), 'utf8'))) {
      groups.get(issue.rule).push(file + ':' + issue.line + ':' + issue.column +
        ' <' + issue.tag + '>' + (issue.detail ? ' ' + issue.detail : ''));
      total++;
    }
  }
  for (const [rule, entries] of groups) {
    console.log(rule + ': ' + entries.length);
    for (const entry of entries) console.log('  ' + entry);
  }
  console.log('HTML audit:', files.length, 'pages,', total, 'issues');
  if (total || !files.length) process.exitCode = 1;
}

module.exports = { audit, htmlFiles, origin };
