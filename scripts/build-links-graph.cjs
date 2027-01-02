'use strict';

// node scripts/build-links-graph.cjs — no packages or network access required.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = new URL('https://aprilfade.github.io');
const output = 'links-graph.html';
const excluded = /^(?:[._]|playwright[_-]|(?:node_modules|vendor|tests|scripts|artifacts|shots|coverage|test-results|tmp|temp|dist|build)$)/;

function inventory(directory, prefix = '', files = new Map()) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (excluded.test(entry.name)) continue;
    const file = path.join(directory, entry.name);
    const url = prefix + '/' + encodeURIComponent(entry.name);
    if (entry.isDirectory()) inventory(file, url, files);
    else if (entry.isFile() && url !== '/' + output) {
      // Keep extensionless assets in the lookup without reading their contents.
      if (/\.html?$/i.test(entry.name)) files.set(url, file);
      else if (!entry.name.includes('.')) files.set(url, null);
    }
  }
  return files;
}

function decode(text) {
  const entities = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", sol: '/', colon: ':',
    period: '.', num: '#', quest: '?', nbsp: ' ', ndash: '–', mdash: '—', middot: '·' };
  return text.replace(/&(?:#(x[\da-f]+|\d+)|([a-z]+));/gi, (ref, code, key) => {
    if (!code) return Object.hasOwn(entities, key.toLowerCase()) ? entities[key.toLowerCase()] : ref;
    const n = Number(code.replace(/^x/i, '0x'));
    return n <= 0x10ffff ? String.fromCodePoint(n) : ref;
  });
}

// Read only navigable tags. Skip raw text, quoted attribute contents and inert templates.
function parsePage(html) {
  const tags = /<!--[\s\S]*?-->|<\/?([a-z][\w:.-]*)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi;
  const links = [];
  let base, title, match, depth = 0;
  while ((match = tags.exec(html))) {
    if (!match[1]) continue;
    const name = match[1].toLowerCase();
    const closing = match[0].startsWith('</');
    if (name === 'template') depth = Math.max(0, depth + (closing ? -1 : 1));
    if (closing) continue;
    if (/^(script|style|textarea|title|iframe|xmp|noembed|noframes)$/.test(name)) {
      const end = new RegExp('</' + name + '\\s*>', 'ig');
      end.lastIndex = tags.lastIndex;
      const close = end.exec(html);
      if (!close) break;
      if (!depth && name === 'title' && !title) {
        title = decode(html.slice(tags.lastIndex, close.index)).replace(/\s+/g, ' ').trim();
      }
      tags.lastIndex = end.lastIndex;
    }
    if (depth || !/^(a|area|base)$/.test(name)) continue;
    for (const attr of match[2].matchAll(/([^\s=<>"/']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      if (attr[1].toLowerCase() !== 'href') continue;
      const href = decode(attr[2] ?? attr[3] ?? attr[4] ?? '');
      if (name === 'base') base ??= href;
      else links.push(href);
      break;
    }
  }
  return { title, base, links };
}

const route = file => file.replace(/\/index\.html$/, '/');

function targetOf(href, base, files) {
  const url = URL.parse(href, base);
  if (!url || !/^https?:$/.test(url.protocol) || url.host !== origin.host) return;
  // Resolve against the inventory, never against a filesystem path supplied by a link.
  const parts = url.pathname.split('/').filter(Boolean).map(part => {
    try { return decodeURIComponent(part); } catch { return part; }
  });
  if (parts.some(part => excluded.test(part))) return;
  let key = '/' + parts.map(encodeURIComponent).join('/');
  if (key === '/' + output) return;
  if (key !== '/' && url.pathname.endsWith('/')) key += '/';
  if (key.endsWith('/')) return route(key + 'index.html');
  if (files.has(key)) return files.get(key) ? route(key) : undefined;
  if (files.has(key + '/index.html')) return key + '/';
  if (/\.html?$/i.test(key)) return route(key);
  if (parts.at(-1).includes('.')) return;
  for (const ext of ['.html', '.htm']) if (files.has(key + ext)) return key + ext;
  return key;
}

function node(id, title, missing) {
  return { id, title: title || id, inDegree: 0, outDegree: 0, orphan: false, missing };
}

function build(directory = root) {
  const files = inventory(directory);
  const nodes = new Map(), edges = [];
  let brokenLinks = 0;
  for (const file of [...files.keys()].sort()) {
    if (files.get(file)) nodes.set(route(file), node(route(file), '', false));
  }
  const pages = nodes.size;
  for (const source of [...nodes.keys()].sort()) {
    const file = source.endsWith('/') ? source + 'index.html' : source;
    const page = parsePage(fs.readFileSync(files.get(file), 'utf8'));
    const from = nodes.get(source);
    from.title = page.title || source;
    const url = new URL(file, origin);
    const base = URL.parse(page.base ?? '', url) || url;
    const counts = new Map();
    for (const href of page.links) {
      const target = targetOf(href, base, files);
      if (target && source !== target) counts.set(target, (counts.get(target) || 0) + 1);
    }
    for (const target of [...counts.keys()].sort()) {
      if (!nodes.has(target)) nodes.set(target, node(target, '', true));
      const to = nodes.get(target);
      from.outDegree++;
      to.inDegree++;
      if (to.missing) brokenLinks++;
      edges.push({ source, target, count: counts.get(target), broken: to.missing });
    }
  }
  const list = [...nodes.keys()].sort().map(id => nodes.get(id));
  for (const n of list) n.orphan = !n.missing && n.inDegree === 0;
  const summary = { pages, edges: edges.length, brokenLinks, orphans: list.filter(n => n.orphan).length };
  return { summary, nodes: list, edges };
}

function render(graph) {
  const template = fs.readFileSync(path.join(__dirname, 'links-graph.html.in'), 'utf8');
  const data = JSON.stringify(graph).replace(/</g, '\\u003c');
  return template.replace('<!--GRAPH_DATA-->', () => data);
}

if (require.main === module) {
  const graph = build();
  const html = render(graph);
  fs.writeFileSync(path.join(root, 'links-graph.json'), JSON.stringify(graph, null, 2) + '\n');
  fs.writeFileSync(path.join(root, output), html);
  console.log(JSON.stringify(graph.summary));
}

module.exports = { build, render };
