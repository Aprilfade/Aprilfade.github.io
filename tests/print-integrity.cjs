'use strict';

// node tests/print-integrity.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { htmlFiles } = require('../scripts/audit-html.cjs');

const root = path.resolve(__dirname, '..');
const sheet = path.join(root, 'assets/print.css');
assert.ok(fs.existsSync(sheet), 'Missing assets/print.css');
const css = fs.readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
assert.match(css, /^@media\s+print\s*\{(?:[^{}]|\{[^{}]*\})*\}$/, 'Keep all rules in @media print');

// Match declarations on the actual selector, including comma-separated groups.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, group, body]) => ({
  selectors: group.split(',').map(s => s.trim()), body
}));
function check(selectors, declaration) {
  for (const selector of selectors.split(' ')) {
    assert.ok(rules.some(r => r.selectors.includes(selector) && declaration.test(r.body)),
      'Missing ' + declaration + ' for ' + selector);
  }
}
check('body', /\bbackground:\s*#fff\b/);
check('*', /\bcolor:\s*#000\b/);
check('nav footer button dialog .site-nav .codex-modal .waypoint-bar .intro-screen .starfield canvas #stage .viewer',
  /\bdisplay:\s*none\b/);
check('*', /\banimation:\s*none\b/);
check('.reveal', /\bopacity:\s*1\b/);
check('#archive #chronicle details::details-content', /\bcontent-visibility:\s*visible\b/);
check('h1 h2 h3 h4 h5 h6', /\bbreak-after:\s*avoid\b/);
check('table tr figure', /\bbreak-inside:\s*avoid\b/);
check('thead', /\bdisplay:\s*table-header-group\b/);
check('.table-wrap', /\boverflow:\s*visible\b/);
assert.ok(rules.some(r => r.selectors.some(s => s.startsWith('a[href]') &&
  s.includes(':not([href^="#"])') && s.endsWith('::after')) &&
  /content:[^;]*attr\(href\)/.test(r.body)), 'Print link destinations except fragments');

const pages = htmlFiles();
const site = 'https://site.invalid/';
assert.ok(pages.includes('index.html') && pages.some(file => file.startsWith('pcm26/records/')));
for (const file of pages) {
  const html = fs.readFileSync(path.join(root, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const links = head.match(/<link\b[^>]*\bprint\.css\b[^>]*>/gi) || [];
  assert.equal(links.length, 1, file + ' needs one print stylesheet in <head>');
  assert.match(links[0], /\brel=["']stylesheet["']/i, file);
  assert.match(links[0], /\bmedia=["']print["']/i, file);
  const href = links[0].match(/\bhref=["']([^"']+)["']/i)?.[1];
  assert.equal(new URL(href, site + file).href, site + 'assets/print.css', file + ' has a broken print path');
}
console.log('PASS print CSS rules and media="print" links on ' + pages.length + ' pages.');
