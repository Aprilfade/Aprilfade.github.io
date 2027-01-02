'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const url = path => new URL(path, base).href;
const indexed = new Set(require('../search-index.json').map(entry => entry.url));

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.setDefaultTimeout(8000);
    const errors = [];
    let loads = 0;
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (request.url() === url('/search-index.json')) loads++; });
    await page.route(u => u.origin !== base.origin, route => {
      errors.push('外站请求');
      return route.abort();
    });

    // Python http.server has its own error body. Keep the missing URL and status like GitHub Pages.
    const template = await page.request.get(url('/404.html'));
    assert.equal(template.status(), 200);
    const links = page.locator('#results a');
    async function visit(path) {
      const before = loads;
      const address = new URL(path, base);
      await page.route(u => u.href === address.href.split('#')[0], async route => {
        const response = await route.fetch({ maxRedirects: 0 });
        if (response.status() !== 404) return route.fulfill({ response });
        return route.fulfill({ response: template, status: 404 });
      }, { times: 1 });
      const response = await page.goto(address.href);
      assert.equal(response.status(), 404, path);
      assert.equal(page.url(), address.href);
      await page.locator('#suggestions[aria-busy="false"]').waitFor();
      assert.equal(loads, before + 1, path);
      assert.ok(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--accent').trim()));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
    }

    for (const [width, path, target] of [
      [1440, '/pcm26/records/phase-53-vm-lost/', '/pcm26/records/phase-53-vm-loader/'],
      [320, '/teyvat/chapters-old.html', '/teyvat/chapters.html'],
      [320, '/old/v2/PCM26/func/HireStaff.html', '/pcm26/functions/#fn-HireStaff'],
      [1440, '/teyvat/' + encodeURIComponent('温迪') + '/', '/teyvat/entries.html?name=' + encodeURIComponent('温迪')]
    ]) {
      await page.setViewportSize({ width, height: 850 });
      await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' });
      await visit(path);
      const hrefs = await links.evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
      assert.equal(hrefs.length, 5);
      assert.equal(new Set(hrefs).size, 5);
      assert.equal(hrefs[0], target);
      assert.ok(hrefs.every(href => indexed.has(href) && new URL(href, base).origin === base.origin));
      assert.ok(await page.locator('#fallback').isHidden());
      for (const link of await links.all()) {
        assert.ok(await link.isVisible());
        await link.click({ trial: true });
      }
      await links.first().click();
      await page.waitForURL(url(target));
      if (target.includes('#')) await page.locator(new URL(target, base).hash).waitFor();
      console.log(width + 'px ' + path + ' → ' + target + ' (5)');
    }

    await page.route(url('/search-index.json'), route => route.fulfill({ json: [
      null, { url: '//example.invalid/atlas/', title: 'Atlas' },
      { url: '/atlas/', title: 'Atlas <b>指南</b>' }, { url: '/atlas/', title: '重复' }
    ] }), { times: 1 });
    await visit('/deep/%ZZ/atlasx/');
    assert.equal(await links.count(), 1);
    assert.equal(await links.first().getAttribute('href'), '/atlas/');
    assert.equal(await links.locator('strong').innerText(), 'Atlas <b>指南</b>');
    console.log('部分匹配、错误转义、重复和站外地址过滤通过。');

    async function fallback(path) {
      await visit(path);
      assert.equal(await links.count(), 0);
      for (const href of ['/', '/search.html']) {
        assert.ok(await page.locator('#fallback a[href="' + href + '"]').isVisible());
      }
    }
    await fallback('/this-page-does-not-exist.html');
    await fallback('/zzzzqzz/zzzq/?q=pcm26#teyvat');
    await page.locator('#fallback a[href="/"]').click();
    await page.waitForURL(base.href);
    await page.route(url('/search-index.json'), route => route.fulfill({ status: 503 }), { times: 1 });
    await fallback('/pcm26/missing/');
    await page.locator('#fallback a[href="/search.html"]').click();
    await page.waitForURL(url('/search.html'));
    await page.locator('#results a').first().waitFor();
    await page.route(url('/search-index.json'), route => route.fulfill({ json: {} }), { times: 1 });
    await fallback('/old/teyvat/chapters/');
    await page.getByRole('searchbox').fill('HireStaff');
    await page.getByRole('button', { name: '搜索' }).click();
    await page.waitForURL(url('/search.html?q=HireStaff'));
    await page.locator('#results a').first().waitFor();
    await page.close();
    assert.deepEqual(errors, []);
    console.log('404 无匹配、索引失败和格式异常均可回到首页或搜索，未请求外站。');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
