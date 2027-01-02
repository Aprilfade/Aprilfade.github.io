'use strict';

// Run with Node alone, or add --browser against the site's Playwright preview.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('index.html');
const home = read('../index.html');
const archive = home.match(/<section\b[^>]*id="archive"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
assert.equal((archive.match(/href="\.\/bililive\/"/g) || []).length, 1, 'Homepage project link');
assert.match(html, /href="\.\.\/#archive"/);
assert.match(html, /rel="canonical" href="https:\/\/aprilfade\.github\.io\/bililive\/"/);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate ID');
for (const [, id] of html.matchAll(/(?:aria-labelledby="|href="#)([^"]+)"/g)) {
  assert.ok(ids.includes(id), 'Missing target ' + id);
}
const links = [...html.matchAll(/href="(https:[^"]+)"/g)].map(match => match[1]);
for (const url of [
  'https://github.com/Aprilfade/biliLive-tools',
  'https://github.com/renmu123/biliLive-tools',
  'https://github.com/renmu123/biliLive-tools/releases',
  'https://docs.irenmu.com/guide/installation.html',
  'https://github.com/Aprilfade/biliLive-tools/blob/HEAD/OPTIMIZATION.md'
]) assert.ok(links.includes(url), url);

for (const file of ['index.html', 'mark.svg', 'preview.js', 'project.css']) {
  const body = read(file);
  assert.doesNotMatch(body, /(?:\b[A-Za-z]:[\\/](?!\/)|file:|\/(?:home|Users)\/|-----BEGIN .*PRIVATE KEY|(?:password|api[_-]?key|access[_-]?token|cookie)\s*[:=])/i, file);
}
for (const term of ['GPL-3.0-only', '斗鱼', '虎牙', 'B 站', '抖音', '小红书', 'TikTok',
  'XML', 'ASS', '压制', '切片', '上传', 'Webhook', 'pnpm monorepo', 'TypeScript',
  'Vitest', 'FFmpeg', 'NVENC', '原音轨', '3.02 秒，未启用并行']) {
  assert.ok(html.includes(term), term);
}

// OPTIMIZATION.md §4. Check each sample separately so the two baselines cannot be swapped.
const samples = html.split('<div class="sample">').slice(1);
assert.equal(samples.length, 2);
for (const [index, label, workers, baseline, parallel] of [
  [0, '合成样本', 10, 30.57, 8.51],
  [1, '真实片段', 5, 3.25, 2.44]
]) {
  const sample = samples[index].split('</figure>')[0];
  assert.ok(sample.includes(label) && sample.includes(workers + ' 路'), label);
  assert.ok(sample.includes((baseline / parallel).toFixed(2) + '×'), 'Speedup for ' + label);
  const rows = [...sample.matchAll(/<meter .*?max="([\d.]+)" value="([\d.]+)".*?<\/meter>([\d.]+) 秒/g)];
  assert.deepEqual(rows.map(m => m.slice(1).map(Number)), [
    [baseline, baseline, baseline], [baseline, parallel, parallel]
  ]);
}
console.log('PASS biliLive-tools project entry, sources, benchmarks and public text');

async function verifyBrowser() {
  const { chromium } = require('playwright');
  const base = new URL(process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
  const url = new URL('bililive/', base).href;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.goto(base.href);
    await page.locator('#archive a[href="./bililive/"]').click();
    await page.waitForURL(url);
    await page.locator('.play').waitFor();
    assert.equal(await page.locator('h1').textContent(), 'biliLive-tools');
    for (const width of [320, 390, 768, 801, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 860 });
      assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
        [...document.images].every(img => img.naturalWidth > 0 && img.complete) &&
        [...document.querySelectorAll('.controls > *')].every(el => {
          const r = el.getBoundingClientRect();
          const panel = el.parentElement.getBoundingClientRect();
          return r.left >= panel.left && r.right <= panel.right;
        })
      ), 'Layout at ' + width);
    }
    const slider = page.getByRole('slider');
    const toggle = page.locator('.toggle');
    await slider.press('Home');
    assert.equal(await slider.inputValue(), '0');
    await page.locator('.play').press('Enter');
    await page.waitForFunction(() => document.querySelector('input').valueAsNumber > 0.2);
    await page.locator('.play').press('Space');
    assert.equal(await page.locator('.play').getAttribute('aria-label'), '播放弹幕示意');
    await toggle.click();
    assert.ok(await page.locator('.comments').isHidden());
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    await toggle.click();
    await slider.press('End');
    assert.equal(await slider.inputValue(), '30');
    await page.locator('.play').click();
    await page.waitForFunction(() => document.querySelector('input').valueAsNumber < 2);
    await page.locator('.play').click();
    for (const id of ['features', 'parallel', 'stack', 'usage']) {
      await page.locator('nav a[href="#' + id + '"]').click();
      await page.waitForURL(url + '#' + id);
    }
    await page.locator('summary').press('Enter');
    assert.ok(await page.locator('details p').first().isVisible());
    await page.locator('.back').click();
    await page.waitForURL(new URL('#archive', base).href);
    assert.deepEqual(errors, []);
    const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
    await plain.goto(url);
    assert.ok(await plain.locator('.sample').first().isVisible());
    assert.ok(await plain.locator('.controls').isHidden());
    assert.ok(await plain.locator('.comments').isVisible());
    console.log('PASS biliLive-tools navigation, layout, preview, keyboard and no-script fallback');
  } finally {
    await browser.close();
  }
}
if (process.argv.includes('--browser')) verifyBrowser().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
