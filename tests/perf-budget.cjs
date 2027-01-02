'use strict';

// node tests/perf-budget.cjs
// Limits in tests/perf-budget.json are inclusive, keyed by repository-relative HTML
// path. Edit just the approved fields. For a new page, copy its row from
// node tests/perf-budget.cjs --suggest (measured bytes + 5%, exact request count).
// Suggestions go to stdout only. Normal runs never update the checked limits.
//
// Cold, per-page inventory: include HTML, print/lazy assets, all srcset candidates
// and literal module imports (even on demand). Count each URL once, ignoring hash.
// Gzip each text response separately, keep binary images at their on-disk size.
// No HTTP headers, runtime-generated URLs, data fetches or service worker precache.
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { htmlFiles } = require('../scripts/audit-html.cjs');

const root = path.resolve(__dirname, '..');
const origin = 'https://aprilfade.github.io';
const asset = /\.(?:css|m?js|svg|png|jpe?g|webp|gif|ico|avif|bmp|apng|jxl)$/i;
const metrics = ['rawBytes', 'gzipBytes', 'requests', 'largestBytes'];
const cache = new Map();
const failures = [];

function read(file) {
  if (cache.has(file)) return cache.get(file);
  const full = path.join(root, file);
  if (!fs.existsSync(full) || !fs.realpathSync(full).startsWith(root + path.sep) ||
      !fs.statSync(full).isFile()) throw Error('missing or unsafe resource ' + file);
  const data = fs.readFileSync(full);
  const text = /\.(?:html?|css|m?js|svg)$/i.test(file);
  const result = {
    rawBytes: data.length,
    gzipBytes: text ? gzipSync(data, { level: 6 }).length : data.length,
    source: text ? data.toString('utf8') : '',
  };
  cache.set(file, result);
  return result;
}

function cssRefs(css, add) {
  // @import "..." and @import url(...) both resolve against the importing sheet.
  const refs = /\/\*[\s\S]*?\*\/|(?:@import\s*(?=["'])|\burl\(\s*)(?:"([^"]+)"|'([^']+)'|([^\s)'";]+))/gi;
  for (const [, double, single, bare] of css.matchAll(refs)) {
    add(double || single || bare);
  }
}

function jsRefs(js, add, addToDocument) {
  // Match complete literals so a quoted code example or "//" in a URL doesn't
  // create a dependency or hide the next import. Never execute page scripts.
  const tokens = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|`(?:\\[\s\S]|[^`\\])*`/g;
  let end = 0;
  for (const match of js.matchAll(tokens)) {
    const token = match[0];
    const prefix = js.slice(end, match.index);
    end = match.index + token.length;
    if (token.startsWith('/') || token.includes('${')) continue;
    const ref = token.slice(1, -1);
    if (/\b(?:from|import\s*\(?)\s*$/.test(prefix) ||
        (/\bnew\s+URL\s*\(\s*$/.test(prefix) && /^\s*,\s*import\.meta\.url\s*\)/.test(js.slice(end)))) {
      add(ref);
    } else if (/(?:\.src\s*=|\bserviceWorker\.register\s*\()\s*$/.test(prefix)) {
      // DOM assignments and worker registration resolve against the document.
      addToDocument(ref);
    }
  }
}

function htmlRefs(html, add, setBase) {
  // Skip comments and consume script/style bodies so JS strings aren't HTML.
  const tags = /<!--[\s\S]*?-->|<([a-z][\w:-]*)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi;
  let match;
  while ((match = tags.exec(html))) {
    const [, tag, attrs] = match;
    if (!tag) continue;
    const name = tag.toLowerCase();
    const a = Object.create(null);
    for (const [, key, d, s, u] of attrs.matchAll(/([^\s=<>/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      a[key.toLowerCase()] = (d ?? s ?? u).replace(/&amp;/gi, '&');
    }
    if (name === 'base' && a.href) setBase(a.href);
    if (a.style) cssRefs(a.style, add);
    if (/^(script|style|textarea|title)$/.test(name)) {
      const end = new RegExp('</' + name + '\\s*>', 'ig');
      end.lastIndex = tags.lastIndex;
      const close = end.exec(html);
      const body = html.slice(tags.lastIndex, close ? close.index : html.length);
      tags.lastIndex = close ? end.lastIndex : html.length;
      if (name === 'style') cssRefs(body, add);
      if (name === 'script' && !a.src && !/json/i.test(a.type)) jsRefs(body, add, add);
    }
    if (name === 'script' || name === 'img' || name === 'source' ||
        (name === 'input' && a.type === 'image')) add(a.src);
    if (name === 'image' || name === 'use') add(a.href || a['xlink:href']);
    if (name === 'video') add(a.poster);
    if (name === 'object') add(a.data);
    if (name === 'link' && /\b(?:stylesheet|icon|preload|modulepreload)\b/i.test(a.rel)) add(a.href);
    const srcset = a.srcset || a.imagesrcset || '';
    for (const [, ref] of srcset.matchAll(/(?:^|,)\s*(data:\S+|[^,\s]+)[^,]*/gi)) add(ref);
  }
}

function measure(page) {
  const document = new URL('/' + page.split('/').map(encodeURIComponent).join('/'), origin);
  let baseURL = document;
  const seen = new Set();
  const row = { page, rawBytes: 0, gzipBytes: 0, requests: 0, largestBytes: 0, largest: '' };

  function visit(url, file) {
    const key = url.pathname + url.search;
    if (seen.has(key)) return;
    seen.add(key);
    const { rawBytes, gzipBytes, source } = read(file);
    row.rawBytes += rawBytes;
    row.gzipBytes += gzipBytes;
    row.requests++;
    if (rawBytes > row.largestBytes) {
      row.largestBytes = rawBytes;
      row.largest = file;
    }
    function add(ref, base = url) {
      if (!ref || !ref.trim() || ref.trim().startsWith('#')) return;
      const next = new URL(ref, base);
      if (next.protocol !== 'https:' || next.origin !== origin) return;
      const local = decodeURIComponent(next.pathname.slice(1));
      if (!asset.test(local)) return;
      if (/[\\:\0]|(?:^|\/)\.|^playwright[_-]/i.test(local)) throw Error('unsafe asset path');
      visit(next, local);
    }
    const addToDocument = ref => add(ref, baseURL);
    if (file === page) htmlRefs(source, addToDocument, href => { baseURL = new URL(href, document); });
    else if (/\.css$/i.test(file)) cssRefs(source, add);
    else if (/\.m?js$/i.test(file)) jsRefs(source, add, addToDocument);
  }

  visit(document, page);
  return row;
}

function check(rows, limits, pages) {
  for (const page of Object.keys(limits)) {
    if (!pages.includes(page)) failures.push(page + ' has a budget but no HTML page');
  }
  for (const row of rows) {
    const budget = limits[row.page];
    if (!budget) {
      failures.push(row.page + ' missing budget (see --suggest)');
      continue;
    }
    for (const key of metrics) {
      const limit = budget[key];
      if (!Number.isSafeInteger(limit) || limit < 0) {
        failures.push(row.page + ' invalid limit for ' + key);
      } else if (row[key] > limit) {
        const detail = key === 'largestBytes' ? ' (' + row.largest + ')' : '';
        failures.push(`${row.page} ${key}: ${row[key]} > ${limit} (+${row[key] - limit})${detail}`);
      }
    }
  }
}

function suggest(rows) {
  const lines = rows.map(row => {
    const limits = {};
    for (const key of metrics) {
      limits[key] = key === 'requests' ? row[key] : Math.ceil(row[key] * 1.05);
    }
    return '  ' + JSON.stringify(row.page) + ': ' + JSON.stringify(limits);
  });
  console.log('{\n' + lines.join(',\n') + '\n}');
}

function table(rows) {
  const width = Math.max(4, ...rows.map(row => row.page.length));
  console.log('page'.padEnd(width), '   raw(B)   gzip(B)  req    max(B)  largest (raw)');
  for (const row of rows) {
    console.log(row.page.padEnd(width), ...metrics.map(key => String(row[key]).padStart(key === 'requests' ? 4 : 9)),
      ' ' + row.largest);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--suggest')) {
    console.error('Usage: node tests/perf-budget.cjs [--suggest]');
    process.exitCode = 2;
    return;
  }
  const rows = [];
  const pages = htmlFiles();
  if (!pages.length) failures.push('no HTML pages found');
  for (const page of pages) {
    try {
      rows.push(measure(page));
    } catch (err) {
      failures.push(page + ': ' + err.message);
    }
  }
  if (args[0] === '--suggest') {
    if (!failures.length) suggest(rows);
  } else {
    table(rows);
    check(rows, require('./perf-budget.json'), pages);
  }
  if (failures.length) {
    for (const failure of failures) console.error('FAIL ' + failure);
    console.error(`Performance budget: ${pages.length} pages, ${failures.length} issues`);
    process.exitCode = 1;
  } else if (!args.length) {
    console.log(`PASS performance budget: ${rows.length} pages, 0 issues`);
  }
}

main();
