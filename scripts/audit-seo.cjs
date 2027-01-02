'use strict';

// Run node scripts/audit-seo.cjs. Inspect static metadata and all inline JSON-LD.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://aprilfade.github.io';
const maxDescription = 160;
const apps = new Set(['/bililive/', '/ds-proxy/', '/exesystem/', '/qqbot/']);
const articles = /^\/(?:ai|pcm26\/(?:checkpoint|database|flow|gui|mods|phases|staff|vm|records\/[^/]+))\/$/;
// Same public directories as build-sitemap.cjs, including noindex and error pages.
const excluded = new Set(['node_modules', 'vendor', 'tests', 'scripts', 'artifacts', 'shots',
  'coverage', 'playwright-report', 'test-results', 'tmp', 'temp', 'dist', 'build']);

function* pages(dir = '') {
  for (const item of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (/^[._]/.test(item.name) || excluded.has(item.name)) continue;
    const file = dir + item.name;
    if (item.isDirectory()) yield* pages(file + '/');
    else if (item.isFile() && /\.html?$/i.test(file)) yield file;
  }
}

function fileURL(file) {
  return origin + '/' + file.split('/').map(encodeURIComponent).join('/');
}

const files = [...pages()].sort();
const targets = new Set(files.map(fileURL));
const byText = { title: new Map(), description: new Map() };
const totals = { duplicateTitles: 0, duplicateDescriptions: 0, longDescriptions: 0,
  brokenOgImages: 0, brokenCanonicals: 0, invalidJsonLd: 0 };

// Resolve only the file here. The canonical itself must still match the exact URL.
function hasPage(value, base) {
  try {
    const target = new URL(value, base);
    return targets.has(target.origin + target.pathname.replace(/\/$/, '/index.html'));
  } catch {
    return false;
  }
}

// Decode once before comparing text or counting Unicode code points.
const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', middot: '·', hellip: '…' };
function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (raw, code) => {
    const key = code.toLowerCase();
    if (key[0] !== '#') return Object.hasOwn(named, key) ? named[key] : raw;
    const n = Number(code.slice(1).replace(/^x/i, '0x'));
    return n && n <= 0x10ffff ? String.fromCodePoint(n) : '\uFFFD';
  });
}

// Check the published spelling even on case-insensitive filesystems. Do not follow symlinks.
function localImage(value) {
  if (!value.startsWith(origin + '/')) return false;
  let parts;
  try {
    parts = value.slice(origin.length + 1).split('/').map(decodeURIComponent);
  } catch {
    return false;
  }
  if (!/\.(?:jpe?g|png|webp|gif)$/i.test(parts.at(-1))) return false;
  let dir = root;
  for (const [i, part] of parts.entries()) {
    if (!part || /^[._]|[/\\]/.test(part)) return false;
    const item = fs.readdirSync(dir, { withFileTypes: true }).find(x => x.name === part);
    if (i === parts.length - 1) return item?.isFile() && fs.statSync(path.join(dir, part)).size > 0;
    if (!item?.isDirectory()) return false;
    dir = path.join(dir, part);
  }
}

function attributes(tag) {
  const attrs = Object.create(null);
  for (const [, name, double, single, bare] of tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    attrs[name.toLowerCase()] = (double ?? single ?? bare).trim();
  }
  return attrs;
}

function audit(file) {
  const url = fileURL(file).replace(/\/index\.html$/, '/');
  const route = url.slice(origin.length);
  const expected = route === '/' ? 'WebSite' : apps.has(route) ? 'SoftwareApplication' :
    articles.test(route) ? 'Article' : null;
  const errors = [];
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i);
  const entities = [];
  const blocks = /<!--[\s\S]*?(?:-->|$)|<(script|style|template|noscript|textarea)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)(?:<\/\1\s*>|$)/gi;
  let block = 0;
  for (const match of html.matchAll(blocks)) {
    const [, tag, attrs, body] = match;
    if (tag?.toLowerCase() !== 'script' || !/^application\/ld\+json(?:\s*;|$)/i.test(attributes(attrs).type)) continue;
    block++;
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      totals.invalidJsonLd++;
      errors.push('invalid JSON-LD (block ' + block + ')');
      continue;
    }
    // Body scripts must parse, but cannot replace a required entity in the head.
    if (!head || match.index < head.index || match.index >= head.index + head[0].length) continue;
    if (data?.['@context'] !== 'https://schema.org') errors.push('expected schema.org JSON-LD context');
    const graph = data?.['@graph'] ?? [data];
    if (!Array.isArray(graph)) errors.push('invalid JSON-LD @graph');
    else for (const item of graph) entities.push(item);
  }
  if (!head?.[1]) return [...errors, 'missing head'];
  const markup = head[1].replace(blocks, '');
  const fields = [];
  function add(name, value) {
    if (fields.some(([key]) => key === name)) errors.push('duplicate ' + name);
    if (value && (name === 'title' || name.endsWith('description'))) value = decode(value);
    fields.push([name, value]);
  }
  for (const [, title] of markup.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/gi)) add('title', title.trim());
  for (const [tag, kind] of markup.matchAll(/<(meta|link)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const a = attributes(tag);
    if (kind.toLowerCase() === 'link') {
      if (a.rel?.toLowerCase().split(/\s+/).includes('canonical')) add('canonical', a.href);
    } else {
      const name = a.name?.toLowerCase();
      const property = a.property?.toLowerCase();
      if (name === 'description' || name?.startsWith('twitter:')) add(name, a.content);
      if (property?.startsWith('og:')) add(property, a.content);
    }
  }

  const required = ['title', 'description', 'canonical', 'og:type', 'og:title', 'og:description',
    'og:url', 'og:site_name', 'og:locale', 'og:image', 'og:image:alt', 'twitter:card',
    'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'];
  const missing = required.filter(name => !fields.some(([key, value]) => key === name && value?.trim()));
  if (missing.length) errors.push('missing ' + missing.join(', '));
  for (const [name, value] of fields) {
    if (!value) continue;
    if (name === 'title' || name === 'description') {
      const key = value.normalize().trim().replace(/\s+/g, ' ').toLowerCase();
      if (!key) continue;
      const groups = byText[name];
      if (!groups.has(key)) groups.set(key, new Set());
      groups.get(key).add(file);
    }
    if (name.endsWith('description')) {
      const length = [...value].length;
      if (length > maxDescription) {
        totals.longDescriptions++;
        errors.push(name + ' length ' + length + ' > ' + maxDescription);
      }
    }
    if (name === 'canonical' && !hasPage(value, url)) {
      totals.brokenCanonicals++;
      errors.push('canonical target does not exist in published HTML');
    }
    if ((name === 'canonical' || name === 'og:url') && value !== url) errors.push(name + ' must be ' + url);
    if ((name === 'og:image' || name === 'twitter:image') && !localImage(value)) {
      if (name === 'og:image') totals.brokenOgImages++;
      errors.push(name + ' must point to an existing site image');
    }
    if (name === 'twitter:card' && !['summary', 'summary_large_image'].includes(value)) errors.push('invalid twitter:card');
    if (name === 'og:type' && value !== (expected === 'Article' ? 'article' : 'website')) errors.push('unexpected og:type');
  }
  if (expected && !entities.some(item => {
    const label = item?.[expected === 'Article' ? 'headline' : 'name'];
    return typeof label === 'string' && label.trim() && item.url === url &&
      [item['@type']].flat().includes(expected);
  })) {
    errors.push('missing or incomplete JSON-LD ' + expected);
  }
  return errors;
}

const results = new Map(files.map(file => [file, audit(file)]));
for (const [name, groups] of Object.entries(byText)) {
  for (const group of groups.values()) {
    if (group.size < 2) continue;
    if (name === 'title') totals.duplicateTitles++;
    else totals.duplicateDescriptions++;
    const [first, second] = group;
    for (const file of group) {
      results.get(file).push('duplicate ' + name + ' with ' + (file === first ? second : first));
    }
  }
}

const count = files.length;
let failed = 0;
for (const [file, errors] of results) {
  if (errors.length) {
    failed++;
    console.error(file + ': ' + errors.join('; '));
  }
}
console.log('SEO checks: ' + Object.entries(totals).map(([key, n]) => key + '=' + n).join(', '));
if (failed || !count) {
  console.error('SEO audit failed: ' + failed + ' of ' + count + ' HTML pages with errors.');
  process.exitCode = 1;
} else {
  console.log('SEO audit passed: ' + count + ' HTML pages, descriptions <= ' + maxDescription +
    ' characters, canonical URLs, OG/Twitter images and JSON-LD checked.');
}
