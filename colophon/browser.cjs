'use strict';
// node colophon/browser.cjs. Set MATRIX_CHANNEL=chrome for system Chrome.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.xml': 'application/xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2'
};
const server = http.createServer((req, res) => {
  let file = new URL(req.url, 'http://localhost').pathname;
  if (file.endsWith('/')) file += 'index.html';
  const type = types[path.extname(file)];
  if (!type || !/^\/[\w/-]+\.\w+$/.test(file)) return res.writeHead(404).end();
  fs.readFile(path.join(__dirname, '..', file), (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': type }).end(data);
  });
});

(async () => {
  let browser;
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const home = 'http://127.0.0.1:' + server.address().port + '/';
    const url = home + 'colophon/';
    const failures = [];
    browser = await chromium.launch({ channel: process.env.MATRIX_CHANNEL });
    async function open(options) {
      const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block', ...options });
      page.setDefaultTimeout(10000);
      page.on('pageerror', err => failures.push(err.name));
      page.on('response', r => { if (r.status() >= 400) failures.push(r.status() + ' ' + new URL(r.url()).pathname); });
      await page.route(u => u.origin !== new URL(home).origin, route => route.abort());
      return page;
    }

    for (const width of [360, 1440]) {
      const page = await open({ viewport: { width, height: 900 }, hasTouch: width < 640 });
      await page.goto(home);
      const link = page.locator('#archive a[href="./colophon/"]');
      if (width < 640) await link.tap();
      else await link.click();
      await page.waitForURL(url);
      await page.getByRole('heading', { name: '这座站怎么搭的', exact: true }).waitFor();
      await page.locator('.example a').click();
      const first = page.locator('#results a').first();
      await first.waitFor();
      assert.equal(await first.getAttribute('href'), '/colophon/#search-index');
      await first.click();
      await page.waitForURL(url + '#search-index');
      assert.equal(await page.locator('section:target').getAttribute('id'), 'search-index');
      await page.locator('footer a[href="../#archive"]').click();
      await page.waitForURL(home + '#archive');
      await page.close();
      console.log('PASS: homepage, search result, section and return at ' + width + 'px.');
    }

    const page = await open({ javaScriptEnabled: false });
    await page.goto(url);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForURL(url + '#structure');
    const contents = page.locator('.contents a');
    for (const item of await contents.all()) {
      await item.click();
      assert.equal('#' + await page.locator('section:target').getAttribute('id'), await item.getAttribute('href'));
    }
    await page.reload();
    assert.equal(await page.locator('section:target').getAttribute('id'), 'directory');
    const urls = await page.locator('a:not([href^="#"])').evaluateAll(nodes => nodes.map(a => a.href));
    for (const target of new Set(urls)) {
      assert.ok(target.startsWith(home));
      const response = await page.request.get(target, { maxRedirects: 0 });
      assert.equal(response.status(), 200, new URL(target).pathname);
      await response.dispose();
    }
    const widths = [320, 360, 390, 640, 641, 768, 850, 851, 1024, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const issues = await page.evaluate(() => {
        const errors = [];
        for (const el of document.querySelectorAll('html, header, nav, main, section, pre, dd, .portals a')) {
          if (el.scrollWidth > el.clientWidth + 1) errors.push(el.id || el.tagName);
        }
        for (const a of document.querySelectorAll('header a, .contents a, .portals a, footer a')) {
          if (a.getBoundingClientRect().height < 44) errors.push(a.textContent);
        }
        return errors;
      });
      assert.deepEqual(issues, [], width + 'px: ' + issues.join(', '));
    }
    await page.locator('footer a[href="#page-top"]').click();
    await page.waitForURL(url + '#page-top');
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.deepEqual(failures, []);
    console.log('PASS: no JS, keyboard, ' + await contents.count() + ' anchors, ' +
      new Set(urls).size + ' local destinations and ' + widths.length + ' widths (320-1920px).');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
