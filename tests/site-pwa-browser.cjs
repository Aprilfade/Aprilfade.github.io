'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('./', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const url = file => new URL(file, base).href;

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(u => u.origin !== base.origin, route => route.abort());

    // 先在同源页面放入旧版本和另一作用域的缓存，再首次打开首页。
    await page.goto(url('favicon.png'));
    const prefix = 'home-shell:' + base.href + ':';
    const other = 'home-shell:' + url('other/') + ':v1';
    await page.evaluate(names => Promise.all(names.map(name => caches.open(name))), [prefix + 'v0', other]);
    await page.goto(base.href);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const names = await page.evaluate(() => caches.keys());
    assert.ok(names.includes(other) && !names.includes(prefix + 'v0'));
    const active = names.filter(name => name.startsWith(prefix));
    assert.equal(active.length, 1);
    const cachedUrls = () => page.evaluate(async name => {
      const cache = await caches.open(name);
      return (await cache.keys()).map(request => request.url).sort();
    }, active[0]);
    const initial = await cachedUrls();
    assert.ok(initial.includes(url('index.html')));
    assert.ok(initial.every(item => item.startsWith(base.href) && !/search|\.glb|\?/.test(item)));
    console.log('PWA install and scoped cache cleanup passed:', initial.length, 'files.');

    await page.context().setOffline(true);
    for (const path of ['', 'index.html']) {
      const enhanced = page.waitForResponse(url('assets/site-enhancements.js'));
      const response = await page.goto(url(path));
      assert.ok(response.ok() && response.fromServiceWorker());
      assert.ok((await enhanced).fromServiceWorker());
      await page.evaluate(() => Promise.all([document.querySelector('img.lumine').decode(),
        document.querySelector('#paimon').decode()]));
      assert.ok(await page.evaluate(() => Array.from(document.querySelectorAll('link[rel=stylesheet][href^="./"]'))
        .every(link => link.sheet)));
      assert.equal(await page.locator('#command-panel').count(), 1);
      const mode = page.locator('#modeToggle');
      const before = await mode.getAttribute('aria-pressed');
      await mode.click();
      assert.notEqual(await mode.getAttribute('aria-pressed'), before);
    }
    assert.equal(await page.evaluate(() => fetch('./search-index.json').then(() => true, () => false)), false);
    console.log('Offline home and index.html passed: CSS, scripts, images and theme toggle.');

    await page.context().setOffline(false);
    let loads = 0;
    await page.route(url('search-index.json'), route => route.fulfill({
      json: [{ site: 'test', title: 'Revision ' + ++loads, summary: '', keywords: '', url: '/' }],
    }));
    for (const version of [1, 2]) {
      const response = await page.goto(url('search.html?q=Revision'));
      assert.ok(!response.fromServiceWorker());
      assert.equal(await page.locator('#results strong').first().innerText(), 'Revision ' + version);
    }
    assert.deepEqual(await cachedUrls(), initial);
    assert.deepEqual(errors, []);
    console.log('Search loaded both index revisions without adding cache entries.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
