'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { scan } = require('../scripts/build-notice.cjs');
const root = path.resolve(__dirname, '..');
const entries = scan();

function serve(req, res) {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const name = pathname.slice(1) + (pathname.endsWith('/') ? 'index.html' : '');
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.md': 'text/markdown', '.png': 'image/png' };
  const type = mime[path.extname(name)];
  if (!type || !/^(?:(?:colophon|notice|assets|site)\/[\w.-]+|favicon\.png)$/.test(name) || !fs.existsSync(path.join(root, name))) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': type });
  res.end(fs.readFileSync(path.join(root, name)));
}

async function test(browser, origin, width, javaScriptEnabled) {
  const page = await browser.newPage({ javaScriptEnabled, viewport: { width, height: 800 }, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(url => url.origin !== origin, route => {
    errors.push('unexpected external request');
    return route.abort();
  });
  await page.goto(origin + '/colophon/');
  await page.locator('a[href="../notice/"]').click();
  await page.waitForURL(origin + '/notice/');
  page.on('response', res => { if (!res.ok()) errors.push(res.status()); });
  const rows = page.locator('#credits li:visible');
  const query = page.getByRole('searchbox');
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await rows.count(), entries.length);
  assert.equal(await query.isVisible(), javaScriptEnabled);
  await fits();
  await rows.first().locator('summary').press('Enter');
  assert.ok(await rows.first().locator('a[href$="LICENSE"]').isVisible());
  await fits();
  if (javaScriptEnabled) {
    await query.fill('THREE mit');
    assert.equal(await rows.count(), entries.filter(r => r.name.startsWith('Three.js')).length);
    await page.getByLabel('许可证').selectOption({ label: '待核' });
    assert.equal(await rows.count(), 0);
    assert.match(await page.getByRole('status').textContent(), /没有匹配项/);
    await query.fill('');
    assert.equal(await rows.count(), entries.filter(r => r.license === '待核').length);
    await page.getByLabel('用途').selectOption({ label: '字体与图标' });
    await query.fill('fonts.loli.net');
    assert.deepEqual(await rows.locator('h2').allTextContents(), ['Noto Serif SC']);
    await page.getByRole('button', { name: '清空筛选' }).click();
    await page.waitForFunction(n => document.querySelectorAll('#credits li:not([hidden])').length === n, entries.length);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[download]').click()]);
    assert.equal(download.suggestedFilename(), 'NOTICE.md');
    assert.ok(fs.readFileSync(await download.path()).equals(fs.readFileSync(path.join(root, 'site/NOTICE.md'))));
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS: ' + width + 'px, JS ' + (javaScriptEnabled ? 'on, filters, empty state, reset and download' : 'off, static list and license link') + '.');
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.MATRIX_CHANNEL });
  const server = http.createServer(serve);
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    await test(browser, origin, 360, true);
    await test(browser, origin, 1280, true);
    await test(browser, origin, 360, false);
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
