'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/';
const project = new URL('qqbot/', base).href;

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 1280, 1600, 1920]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 }, reducedMotion: 'reduce', isMobile: width < 641,
      });
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.url().startsWith(base) && response.status() >= 400) errors.push(response.url());
      });
      await page.goto(base);
      if (width < 641) await page.locator('#navMenuToggle').click();
      const entry = page.locator('#primaryNavLinks a[href="./qqbot/"]');
      assert.ok(await entry.isVisible(), 'Missing nav link at ' + width);
      if (width >= 901) {
        const rows = await page.locator('#primaryNavLinks a').evaluateAll(links =>
          new Set(links.map(link => Math.round(link.getBoundingClientRect().top))).size);
        assert.equal(rows, 1, 'Desktop navigation wraps at ' + width);
      }
      await entry.click();
      await page.waitForURL(project);
      await page.locator('.primary').click();
      assert.equal(new URL(page.url()).hash, '#preview');
      // Hidden lazy screenshots can only finish decoding once their tab is selected.
      await page.locator('img:visible').evaluateAll(images => Promise.all(images.map(img => img.decode())));
      const buttons = page.locator('.switch button');
      for (const button of await buttons.all()) {
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        const current = page.locator('figure:visible');
        assert.equal(await current.getAttribute('id'), await button.getAttribute('aria-controls'));
        await current.locator('img').evaluate(img => img.decode());
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const link = current.locator('a');
        await link.focus();
        await page.keyboard.press('Enter');
        await page.locator('dialog[open]').waitFor();
        assert.equal(await page.locator('dialog img').getAttribute('src'), await link.getAttribute('href'));
        await page.locator('dialog img').evaluate(img => img.decode());
        const viewport = page.locator('dialog .original');
        const overflow = await viewport.evaluate(el => el.scrollWidth > el.clientWidth);
        assert.equal(await page.locator('.pan-hint').isVisible(), overflow);
        if (overflow && await current.getAttribute('id') === 'login') {
          assert.ok(await viewport.evaluate(el => el.scrollLeft > 0), 'Login form should be in view');
        }
        await page.keyboard.press('Escape');
        await page.locator('dialog').waitFor({ state: 'hidden' });
        assert.ok(await link.evaluate(a => a === document.activeElement));
      }
      await page.locator('nav a[href="#deploy"]').click();
      assert.equal(new URL(page.url()).hash, '#deploy');
      await page.locator('footer a[href="../#archive"]').click();
      await page.waitForURL(new URL('#archive', base).href);
      await page.locator('#archive a[href="./qqbot/"]').click();
      await page.waitForURL(project);
      assert.deepEqual(errors, []);
      await page.close();
    }
    const fallback = await browser.newPage({ javaScriptEnabled: false });
    await fallback.goto(project);
    assert.equal(await fallback.locator('figure:visible a').count(), 3);
    assert.equal(await fallback.locator('.switch:visible').count(), 0);
    console.log('PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
