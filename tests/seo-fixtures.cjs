'use strict';

// Run the real CLI against a small, isolated site, never the published pages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = fs.mkdtempSync(path.join(__dirname, '.seo-'));
const origin = 'https://aprilfade.github.io';
const script = 'scripts/audit-seo.cjs';
const limit = '文'.repeat(158) + '🌍&amp;';
function jsonLd(fields) {
  const data = JSON.stringify({ '@context': 'https://schema.org', ...fields });
  return '<script type="application/ld+json">' + data + '</script>';
}
const json = jsonLd();

function page(route, title, description) {
  return `<html><head><title>${title}</title>
    <meta content="${description}" name="description">
    <link rel="canonical" href="${origin}${route}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${origin}${route}">
    <meta property="og:title" content="Shared">
    <meta property="og:description" content="Shared">
    <meta property="og:site_name" content="Site">
    <meta property="og:locale" content="zh_CN">
    <meta property="og:image" content="${origin}/card.png">
    <meta property="og:image:alt" content="Card">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="Shared">
    <meta name="twitter:description" content="Shared">
    <meta name="twitter:image" content="${origin}/card.png">
    <meta name="twitter:image:alt" content="Card">
    ${json}</head><body><!-- ${json.replace('{', 'x')} --></body></html>`;
}

const failures = [];
let passed = 0;
function check(label, html, ...expected) {
  fs.writeFileSync(path.join(root, 'about.html'), html);
  const run = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (run.error) throw run.error;
  const output = run.stdout + run.stderr;
  if (run.status === (expected.length ? 1 : 0) && expected.every(pattern => pattern.test(output))) {
    passed++;
  } else {
    failures.push(label);
    console.error(label + ' (exit ' + run.status + '): ' + output.trim());
  }
  return run;
}

try {
  for (const dir of ['scripts', 'guide', 'pcm26/flow']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.copyFileSync(path.join(__dirname, '..', script), path.join(root, script));
  fs.writeFileSync(path.join(root, 'card.png'), 'nonempty');
  fs.writeFileSync(path.join(root, 'empty.png'), '');
  fs.writeFileSync(path.join(root, 'guide/index.html'), page('/guide/', 'A &amp; B', '甲 乙'));
  const good = page('/about.html', 'About', limit);
  check('160 code points and shared social text', good);
  check('duplicate title', good.replace('About', ' a  &#38; B '),
    /about\.html: .*duplicate title.*guide\/index\.html/, /failed: 2 of 2/);
  check('duplicate description', good.replace(limit, '甲&nbsp; 乙'),
    /about\.html: .*duplicate description.*guide\/index\.html/, /failed: 2 of 2/);
  check('two title tags', good.replace('</title>', '</title><title>Second</title>'), /about\.html: .*duplicate title/);
  check('two descriptions', good.replace('</head>', '<meta name=description content=another></head>'),
    /about\.html: .*duplicate description/);
  check('161 code points', good.replace(limit, limit + '字'), /description length 161 > 160/);
  check('missing image', good.replace('card.png', 'gone.png'), /about\.html: .*og:image.*existing site image/);
  check('wrong image case', good.replace('card.png', 'Card.png'), /about\.html: .*og:image.*existing site image/);
  check('missing canonical target', good.replace('/about.html', '/gone/'),
    /about\.html: .*canonical target does not exist/, /canonical must be/);
  check('existing but wrong canonical', good.replace('/about.html', '/guide/'), /about\.html: canonical must be [^;\n]+$/m);
  check('noncanonical query', good.replace('/about.html', '/about.html?view=all#top'),
    /about\.html: canonical must be [^;\n]+$/m, /brokenCanonicals=0/);
  check('directory without index', good.replace('/about.html', '/pcm26/'), /canonical target does not exist/);
  check('bad second JSON-LD', good.replace('</head>', json.replace('{', 'x') + '</head>'), /about\.html: .*invalid JSON-LD/);
  check('bad body JSON-LD', good.replace('</body>', '<script TYPE="application/ld+json; charset=utf-8">{</script></body>'),
    /about\.html: .*invalid JSON-LD/);
  check('truncated JSON-LD', good.replace('</body></html>', '<script type=application/ld+json>{'),
    /invalid JSON-LD \(block 2\)/);
  check('empty image', good.replace('card.png', 'empty.png'), /og:image.*existing site image/);
  const broken = page('/about.html', 'A &amp; B', '甲 乙')
    .replace('og:description" content="Shared', 'og:description" content="' + limit + '字')
    .replace('card.png', 'gone.png').replace('/about.html', '/gone/').replace(json, json.replace('{', 'x'));
  const result = check('all six rules', broken, /duplicateTitles=1, duplicateDescriptions=1, longDescriptions=1/,
    /brokenOgImages=1, brokenCanonicals=1, invalidJsonLd=1/, /failed: 2 of 2/);
  console.log('Broken fixture (exit ' + result.status + '): ' + result.stdout.trim());

  const flow = page('/pcm26/flow/', 'Flow', 'Steps').replace('website', 'article');
  const article = jsonLd({ '@type': 'Article', headline: 'Flow', url: origin + '/pcm26/flow/' });
  const file = path.join(root, 'pcm26/flow/index.html');
  fs.writeFileSync(file, flow);
  check('required flow schema', good, /pcm26\/flow\/index\.html: .*missing or incomplete JSON-LD Article/);
  fs.writeFileSync(file, flow.replace(json, article).replace('article', 'website'));
  check('required flow type', good, /pcm26\/flow\/index\.html: .*unexpected og:type/);
  fs.writeFileSync(file, flow.replace(json, article));
  check('valid flow article', good);
  console.log('SEO fixtures: ' + passed + ' passed, ' + failures.length + ' failed.');
  assert.equal(failures.length, 0, failures.join(', '));
} finally {
  assert.equal(path.dirname(root), __dirname);
  fs.rmSync(root, { recursive: true, force: true });
}
