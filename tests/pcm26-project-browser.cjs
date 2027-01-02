'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = new URL('/pcm26/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const widths = [320, 390, 480, 481, 760, 761, 900, 901, 1280, 1440];

(async () => {
  const browser = await chromium.launch({headless: true});
  try {
    const page = await browser.newPage({javaScriptEnabled: false});
    const errors = [];
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    page.on('requestfailed', r => errors.push(r.url()));
    page.on('request', r => {
      if (['script', 'xhr', 'fetch'].includes(r.resourceType()) || new URL(r.url()).origin !== base.origin) {
        errors.push('Unexpected dependency ' + r.url());
      }
    });

    for (const slug of ['phases', 'mods']) {
      await page.goto(base.href);
      await page.locator('header a[href="' + slug + '/"]').click();
      await page.waitForURL(new URL(slug + '/', base).href);
      await page.waitForLoadState('load');
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('[aria-current="page"]').count(), 1);
      assert.ok(await page.locator('img').evaluate(el => el.naturalWidth > 0));
      for (const summary of await page.locator('summary').all()) {
        await summary.focus();
        await page.keyboard.press('Enter');
        assert.ok(await summary.evaluate(el => el.parentElement.open));
      }
      for (const width of widths) {
        await page.setViewportSize({width, height: 820});
        const overflow = await page.evaluate(() =>
          [...document.querySelectorAll('html, header, nav, section, article, tr, td, figure, fieldset, details')]
            .filter(el => el.scrollWidth > el.clientWidth + 1 && el.clientWidth)
            .map(el => el.id || el.tagName));
        assert.deepEqual(overflow, [], slug + ' overflow at ' + width + 'px');
      }
      await page.setViewportSize({width: 320, height: 750});
      for (const link of await page.locator('.jump a').all()) {
        const hash = await link.getAttribute('href');
        await link.click();
        assert.equal(new URL(page.url()).hash, hash);
        const target = await page.locator(hash).boundingBox();
        assert.ok(target && target.y >= 0 && target.y < 750, hash);
      }
      if (slug === 'phases') {
        assert.equal(await page.getByRole('columnheader').count(), 4);
        assert.equal(await page.getByRole('rowheader').count(), 5);
        assert.equal(await page.getByRole('progressbar').evaluate(el => el.position), 5435 / 5563);
      }
    }

    const amount = page.locator('.totals p:visible strong');
    assert.equal(await amount.innerText(), '120 万');
    await page.locator('label[for="wins10"]').click();
    assert.equal(await amount.innerText(), '320 万');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await amount.innerText(), '120 万');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await amount.innerText(), '40 万');

    for (const [href, target] of [
      ['../phases/#supermod', '#supermod'],
      ['../mods/#assembly', '#assembly'],
      ['../', 'main'],
    ]) {
      const destination = new URL(href, page.url());
      await page.locator('a[href="' + href + '"]').first().click();
      await page.waitForURL(destination.href);
      await page.locator(target).waitFor();
    }
    assert.equal(page.url(), base.href);
    assert.deepEqual(errors, []);
    console.log('PCM26 project pages passed without JS: both entries, links, keyboard, rewards and ' + widths.length + ' widths.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
