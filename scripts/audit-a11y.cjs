'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function htmlFiles(dir = '') {
  const files = [];
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' ||
        /^playwright[_-]/.test(entry.name)) continue;
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...htmlFiles(file));
    else if (entry.isFile() && /\.html?$/i.test(file)) files.push(file);
  }
  return files.sort();
}

const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const rawTags = new Set(['script', 'style', 'textarea', 'title', 'noscript']);

function decode(value) {
  return value.replace(/&(?:#(x[\da-f]+|\d+)|(\w+));/gi, (match, code, word) => {
    if (!code) return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[word] ?? match;
    const n = Number(code.replace(/^x/i, '0x'));
    return n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

// Tokenize the site's static markup, preserving source offsets even for minified pages.
// Keep quoted '>' inside a tag and skip JS/CSS strings and inert template contents.
function parse(html) {
  const nodes = [];
  const stack = [{ children: [] }];
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/gi;
  let match;
  while ((match = tokens.exec(html))) {
    const [token, tag] = match;
    const parent = stack.at(-1);
    if (!tag) {
      if (!token.startsWith('<')) parent.children.push(decode(token));
      continue;
    }
    const name = tag.toLowerCase();
    if (token.startsWith('</')) {
      const open = stack.findLastIndex(node => node.name === name);
      if (open > 0) stack.length = open;
      continue;
    }
    const attrs = Object.create(null);
    for (const a of token.slice(tag.length + 1, -1).matchAll(/([^\s=<>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[a[1].toLowerCase()] ??= decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    const node = { name, attrs, offset: match.index, children: [],
      hidden: parent.hidden || 'hidden' in attrs || attrs['aria-hidden'] === 'true',
      template: parent.template || parent.name === 'template' };
    parent.children.push(node);
    if (!node.template) nodes.push(node);
    if (rawTags.has(name)) {
      const close = new RegExp('</' + name + '\\s*>', 'ig');
      close.lastIndex = tokens.lastIndex;
      const end = close.exec(html);
      if (name === 'title') node.children.push(decode(html.slice(tokens.lastIndex, end?.index)));
      tokens.lastIndex = end ? close.lastIndex : html.length;
    } else if (!voidTags.has(name) && !token.endsWith('/>')) {
      stack.push(node);
    }
  }
  return nodes;
}

function audit(html) {
  const nodes = parse(html);
  const ids = new Map();
  const labels = nodes.filter(n => n.name === 'label');
  const issues = [];
  function report(node, rule, detail = '') {
    const before = html.slice(0, node?.offset || 0);
    const line = before.split('\n').length;
    const column = before.length - before.lastIndexOf('\n');
    issues.push({ line, column, rule, tag: node?.name || 'html', detail });
  }
  const doc = nodes.find(n => n.name === 'html');
  if (!doc?.attrs.lang?.trim()) report(doc, 'html-lang');
  for (const node of nodes) {
    const { id, tabindex } = node.attrs;
    if (id) {
      if (ids.has(id)) report(node, 'duplicate-id');
      else ids.set(id, node);
    }
    if (tabindex !== undefined && !/^(?:0|-1)$/.test(tabindex.trim())) report(node, 'tabindex');
    if (node.name === 'img' && !('alt' in node.attrs)) report(node, 'image-alt');
  }

  // Approximate accessible names. A directly referenced hidden label can supply text.
  function text(node, referenced = false) {
    if (typeof node === 'string') return node;
    if (node.template || (node.hidden && !referenced)) return '';
    const { name, attrs, children } = node;
    if (attrs['aria-label']?.trim()) return attrs['aria-label'];
    if (name === 'img' || name === 'area') return attrs.alt || '';
    if (['input', 'select', 'textarea'].includes(name)) return '';
    return children.map(child => text(child, referenced)).join(' ').trim() || attrs.title || '';
  }
  function hasName(node, form) {
    const a = node.attrs;
    const refs = a['aria-labelledby']?.trim().split(/\s+/).map(id => ids.get(id)).filter(Boolean);
    if (refs?.length) return refs.some(ref => readable(text(ref, ref.hidden)));
    if (a['aria-label']?.trim()) return readable(a['aria-label']);
    if (form) return labels.some(label => {
      const target = label.attrs.for;
      return (target !== undefined ? a.id && target === a.id : wraps(label, node)) && readable(text(label, label.hidden));
    });
    if (node.name === 'input') {
      if (/^(submit|reset)$/i.test(a.type) && a.value === undefined) return true;
      return readable(a.type?.toLowerCase() === 'image' ? a.alt : a.value) || readable(a.title);
    }
    return readable(text(node));
  }
  function wraps(label, control) {
    return label.children.some(child => child === control || (child.children && wraps(child, control)));
  }
  function readable(value) {
    return /[\p{L}\p{N}]/u.test(value || '');
  }

  let level = 0;
  for (const node of nodes) {
    const { name, attrs: a } = node;
    if (node.hidden) continue;
    if ('aria-labelledby' in a && a['aria-labelledby'].trim().split(/\s+/).some(id => !ids.has(id))) {
      report(node, 'labelledby-reference');
    }
    const heading = /^h[1-6]$/.test(name) ? Number(name[1]) : a.role === 'heading' && Number(a['aria-level']);
    if (heading) {
      if (heading > level + 1) report(node, 'heading-order', 'h' + level + ' -> h' + heading);
      level = heading;
    }
    const button = name === 'button' || a.role === 'button' ||
      (name === 'input' && /^(button|image|submit|reset)$/i.test(a.type));
    const link = a.role === 'link' || (['a', 'area'].includes(name) && 'href' in a);
    const form = ['select', 'textarea'].includes(name) || (name === 'input' && !/^hidden$/i.test(a.type));
    if (button || link) {
      if (!hasName(node, false)) report(node, button ? 'button-name' : 'link-name');
    } else if (form && !hasName(node, true)) report(node, 'form-label');
  }
  return issues.sort((a, b) => a.line - b.line || a.column - b.column);
}

if (require.main === module) {
  const files = htmlFiles();
  let failures = 0;
  for (const file of files) {
    const issues = audit(fs.readFileSync(path.join(root, file), 'utf8'));
    for (const { line, column, rule, tag, detail } of issues) {
      console.log(file + ':' + line + ':' + column, rule, '<' + tag + '>' + (detail ? ' ' + detail : ''));
    }
    failures += issues.length;
  }
  console.log('Static a11y:', files.length, 'HTML pages,', failures, 'issues');
  if (!files.length || failures) process.exitCode = 1;
}

module.exports = { audit, htmlFiles, parse };
