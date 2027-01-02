'use strict';
// Serve the repository root on port 8765 or set SITE_BASE_URL.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = new URL('teyvat/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const errors = [], json = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {
      const url = new URL(r.url());
      if (url.origin !== base.origin) errors.push(url.href);
      if (url.pathname.endsWith('.json')) json.push(url.pathname.split('/').pop());
    });
    page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()); });
    async function ready() {
      await page.locator('#status[hidden]').waitFor({ state: 'attached' });
    }
    async function open(path, files) {
      json.length = 0;
      await page.goto(new URL(path, base).href);
      await ready();
      assert.deepEqual(json, ['catalog.json', ...files], path + ' should only fetch its own data');
    }
    for (const [path, files] of [
      ['', []], ['chapters.html', []], ['entries.html', ['terms.json']],
      ['entries.html?name=世界树', ['terms.json']], ['act.html?id=507699', ['volume-7.json']],
    ]) {
      await open(path, files);
      for (const width of [320, 390, 610, 768, 980, 1440, 1920]) {
        await page.setViewportSize({ width, height: 860 });
        const issues = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > innerWidth;
          const clipped = Array.from(document.querySelectorAll('main a, nav a, .stage, .stop small, td, h1, h2'))
            .filter(n => n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0)
            .map(n => n.innerText);
          return overflow ? ['document', ...clipped] : clipped;
        });
        assert.deepEqual(issues, [], path + ' at ' + width);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await open('', []);
    assert.equal(await page.locator('.stop').count(), 50);
    assert.equal(await page.locator('.volume').count(), 8);
    assert.equal(await page.locator('.interlude').count(), 4);
    await page.locator('.volumes a[href="#v7"]').click();
    assert(await page.locator('#v7').evaluate(el => el.getBoundingClientRect().top < 50));
    await page.locator('a[href="./act.html?id=508772"]').click();
    await ready();
    assert.equal(await page.textContent('h1'), '道成千壑，因果异灭');
    await page.locator('.next').click();
    await ready();
    assert.equal(await page.textContent('h1'), '虚空劫灰往世书');
    await page.getByRole('link', { name: '世界树' }).click();
    await ready();
    assert.equal(await page.textContent('.term-name'), '世界树');
    await page.locator('.related a[href="./act.html?id=5778"]').click();
    await ready();
    assert.equal(await page.textContent('h1'), '虚空鼓动，劫火高扬');
    await page.locator('.crumb a').first().click();
    await ready();
    assert(await page.locator('#v4').evaluate(el => el.getBoundingClientRect().top < 50));

    await open('chapters.html', []);
    assert.equal(await page.locator('tbody tr').count(), 51);
    await page.locator('select').selectOption('间章');
    assert.equal(await page.locator('tbody tr').count(), 4);
    await page.fill('input', '层岩巨渊');
    assert.equal(await page.textContent('tbody a'), '危途疑踪');
    await page.reload();
    await ready();
    assert.equal(await page.locator('tbody tr').count(), 1);
    await page.fill('input', '未知词条');
    assert.equal(await page.locator('tbody tr').count(), 0);
    await page.locator('button').click();
    assert.equal(await page.locator('tbody tr').count(), 51);
    await open('entries.html', ['terms.json']);
    assert.equal(await page.locator('.card').count(), 51);
    await page.locator('select').selectOption('世界观');
    assert.equal(await page.locator('.card').count(), 19);
    await page.locator('select').selectOption('人物');
    await page.fill('input', '摩拉克斯');
    assert.equal(await page.textContent('.card strong'), '钟离');

    await open('act.html?id=2589', ['volume-3.json']);
    assert.match(await page.textContent('.notice'), /没有逐句对白/);
    await open('act.html?id=501207', ['volume-1.json']);
    assert.equal(await page.locator('.steps a').count(), 1);
    await open('act.html?id=509534', ['volume-8.json']);
    assert.equal(await page.locator('.next').count(), 0);
    assert.match(await page.textContent('.notice'), /第三–六幕/);
    await open('act.html?id=none', []);
    assert.equal(await page.locator('.empty a').count(), 1);
    await open('entries.html?name=不存在', ['terms.json']);
    assert.equal(await page.locator('.empty a').count(), 1);
    assert.deepEqual(errors, []);
    await page.route('**/volume-1.json', route => route.abort(), { times: 1 });
    await page.goto(new URL('act.html?id=399', base).href);
    await page.getByText('重新加载').click();
    await ready();
    assert.equal(await page.textContent('h1'), '捕风的异乡人');
    console.log('PASS 提瓦特 · 7 种宽度、按页取数、跨幕阅读、双向词条、筛选、待补、错链和失败重试');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
