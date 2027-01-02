'use strict';
// Serve the site root on port 8765 or set SITE_BASE_URL.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const home = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const catalogue = new URL('releases/', home);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 1101, 1440, 1920]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 }, reducedMotion: 'reduce', hasTouch: width < 641,
      });
      page.setDefaultTimeout(10000);
      await page.goto(home.href);
      const entry = page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '发布 / 下载' });
      assert.equal(await entry.count(), 1);
      if (width < 641) await entry.tap();
      else await entry.click();
      await page.waitForURL(catalogue.href);
      await page.locator('footer a[href="../"]').click();
      await page.waitForURL(home.href);
      await page.close();
    }

    const page = await browser.newPage({ javaScriptEnabled: false });
    const failed = [];
    page.on('response', response => {
      if (!response.ok() || new URL(response.url()).origin !== home.origin) failed.push(response.url());
    });
    await page.goto(catalogue.href);
    await page.locator('main img').evaluate(img => img.decode());
    assert.equal(await page.getByRole('article').count(), 5);
    assert.equal(await page.locator('#supermod a').count(), 1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForURL(catalogue.href + '#catalog');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), 'https://github.com/Aprilfade/pcm2026-zh/releases');
    await page.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('details a[href$="nego-v1.4.0"]').isVisible());

    for (const width of [320, 390, 435, 436, 640, 760, 761, 840, 841, 920, 921, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const issues = await page.evaluate(() => {
        const errors = [];
        for (const node of document.querySelectorAll('html, article, .actions, details, footer')) {
          if (node.scrollWidth > node.clientWidth + 1) errors.push(node.id || node.tagName);
        }
        for (const link of document.querySelectorAll('article a')) {
          const box = link.getBoundingClientRect();
          const card = link.closest('article').getBoundingClientRect();
          if (box.height < 44 || box.left < card.left || box.right > card.right) errors.push(link.textContent);
        }
        return errors;
      });
      assert.deepEqual(issues, [], 'Layout at ' + width + 'px');
    }
    assert.deepEqual(failed, []);
    console.log('PASS releases: homepage round trips, touch, keyboard, no JS and 13 widths.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
