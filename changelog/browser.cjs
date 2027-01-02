'use strict';
// Serve the site root locally, then run node changelog/browser.cjs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const home = new URL(process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const journal = new URL('changelog/', home);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 }, hasTouch: width < 640, reducedMotion: 'reduce',
      });
      page.setDefaultTimeout(10000);
      // Keep the existing homepage's optional font request offline.
      await page.route('**/*', route => new URL(route.request().url()).origin === home.origin
        ? route.continue() : route.abort());
      await page.goto(home.href);
      const link = page.locator('#archive a[href="./changelog/"]');
      assert.equal(await link.count(), 1);
      if (width < 640) await link.tap();
      else await link.click();
      await page.waitForURL(journal.href);
      await page.locator('.contents a[href="#projects"]').click();
      assert.equal(await page.locator(':target').getAttribute('id'), 'projects');
      const summary = page.locator('#projects summary').first();
      if (width < 640) await summary.tap();
      else await summary.click();
      assert.ok(await page.locator('#projects details[open] a').first().isVisible());
      await page.locator('footer a[href="../#archive"]').click();
      await page.waitForURL(home.href + '#archive');
      await page.close();
    }
    console.log('PASS: homepage round trips and disclosures at 320, 390, 768 and 1440px.');

    const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: 'reduce' });
    page.setDefaultTimeout(10000);
    const failed = [];
    page.on('request', req => {
      if (new URL(req.url()).origin !== home.origin) failed.push('external request');
    });
    page.on('response', res => { if (!res.ok()) failed.push(res.status()); });
    await page.goto(journal.href);
    assert.equal(await page.getByRole('heading', { level: 1, name: '更新志' }).count(), 1);
    assert.equal(await page.getByRole('article').count(), 18);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForURL(journal.href + '#dated');
    await page.locator('a[href="#v0.6.0"]').click();
    await page.reload();
    const entry = page.locator('article:target');
    assert.equal(await entry.getAttribute('id'), 'v0.6.0');
    await entry.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.ok(await entry.locator('small').isVisible());
    await page.keyboard.press('Space');
    assert.ok(await entry.locator('small').isHidden());

    for (const summary of await page.locator('summary').all()) await summary.click();
    assert.equal(await page.locator('details[open] small:visible').count(), 18);
    const urls = await page.locator('a:not([href^="#"])').evaluateAll(links => links.map(a => a.href));
    for (const url of new Set(urls)) {
      assert.equal(new URL(url).origin, home.origin);
      const response = await page.request.get(url, { maxRedirects: 0 });
      assert.equal(response.status(), 200, new URL(url).pathname);
      await response.dispose();
    }
    console.log('PASS: no JS, keyboard, deep link, all 18 details and ' + new Set(urls).size + ' destinations.');

    const widths = [320, 360, 390, 560, 561, 640, 760, 761, 1024, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const issues = await page.evaluate(() => {
        const errors = [];
        for (const node of document.querySelectorAll('html, header, nav, article, details, small, footer')) {
          if (node.scrollWidth > node.clientWidth + 1) errors.push(node.id || node.tagName);
        }
        for (const node of document.querySelectorAll('summary, .visit a, .contents a, header a, footer a')) {
          if (node.getBoundingClientRect().height < 44) errors.push(node.textContent);
        }
        const footerLink = document.querySelector('footer a:last-child');
        if (parseFloat(getComputedStyle(footerLink).fontSize) < 14) errors.push('small footer type');
        if (getComputedStyle(footerLink, '::after').content !== 'none') errors.push('extra arrow');
        return errors;
      });
      assert.deepEqual(issues, [], 'Layout at ' + width + 'px: ' + issues.join(', '));
    }
    await page.locator('footer a[href="#journal-top"]').click();
    await page.waitForURL(journal.href + '#journal-top');
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.deepEqual(failed, []);
    console.log('PASS: local resources and expanded layout at ' + widths.length + ' widths from 320 to 1920px.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
