'use strict';

// Run node scripts/build-sitemap.cjs from any directory. No build step or packages.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const origin = 'https://aprilfade.github.io';
const excluded = new Set(['node_modules', 'vendor', 'tests', 'scripts', 'artifacts', 'shots',
  'coverage', 'playwright-report', 'test-results', 'tmp', 'temp', 'dist', 'build']);

function indexable(html) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  // The story reader shows an error without an act ID.
  if (/<body\b[^>]*\sdata-page=["']act["']/i.test(markup)) return false;
  for (const [tag] of markup.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/\sname\s*=\s*["']?robots\b/i.test(tag)) continue;
    const directives = tag.match(/\scontent\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i)?.[1] || '';
    if (/\b(?:noindex|none)\b/i.test(directives)) return false;
  }
  return true;
}

function scan(dir, prefix, pages) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    if (/^[._]/.test(name) || excluded.has(name)) continue;
    const file = path.join(dir, name);
    if (entry.isDirectory()) {
      scan(file, prefix + encodeURIComponent(name) + '/', pages);
    } else if (entry.isFile() && /\.html?$/i.test(name) && name !== '404.html') {
      if (!indexable(fs.readFileSync(file, 'utf8'))) continue;
      const route = name === 'index.html' ? prefix : prefix + encodeURIComponent(name);
      pages.set(route, fs.statSync(file).mtime.toISOString().slice(0, 10));
    }
  }
}

function build(directory = root) {
  const pages = new Map();
  scan(directory, '/', pages);
  if (!pages.has('/')) throw new Error('Missing indexable home page');
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const route of [...pages.keys()].sort()) {
    const freq = route === '/' || route === '/pcm26/' ? 'weekly' : 'monthly';
    const priority = route === '/' ? '1.0' : route === '/pcm26/' ? '0.9' :
      /^\/[^/]+\/$/.test(route) ? '0.8' : route.startsWith('/pcm26/records/') ? '0.4' : '0.6';
    lines.push('  <url><loc>' + origin + route + '</loc><lastmod>' + pages.get(route) +
      '</lastmod><changefreq>' + freq + '</changefreq><priority>' + priority + '</priority></url>');
  }
  return lines.join('\n') + '\n</urlset>\n';
}

if (require.main === module) {
  const started = new Date().toISOString();
  const xml = build();
  fs.writeFileSync(path.join(root, 'sitemap.xml'), xml);
  console.log('sitemap.xml: ' + xml.match(/<url>/g).length + ' URLs, scan started ' + started);
}

module.exports = { build };
