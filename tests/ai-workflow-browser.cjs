'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const home = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const notes = new URL('ai/', home);
const card = '#archive .archive-card:has(#aiTools)';
const entry = '#primaryNavLinks a[href="./ai/"]';
const title = 'AI 工具与自动化';

async function checkNotes(page) {
  assert.equal(await page.locator('h1').textContent(), title);
  assert.equal(await page.locator('#workflow h2').textContent(), '工作方式');
  await page.locator('main img').evaluate(image => image.decode());
  const overflow = await page.evaluate(() => [...document.querySelectorAll('html, header, main, h1, article, figure, footer')]
    .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.tagName));
  assert.deepEqual(overflow, [], 'Overflow at ' + page.viewportSize().width);
  const chart = await page.locator('figure dl > div').evaluateAll(rows => rows.map(row => {
    const value = row.querySelector('dd');
    const box = row.getBoundingClientRect();
    return {
      bytes: Number(value.textContent.replace(/[, B]/g, '')),
      ratio: parseFloat(getComputedStyle(row, '::after').width) / box.width,
      below: box.bottom - value.getBoundingClientRect().bottom >= 6,
    };
  }));
  assert.equal(chart.length, 3);
  for (const bar of chart) {
    assert.ok(bar.below && Math.abs(bar.ratio - bar.bytes / chart[0].bytes) < .002,
      'Each bar must appear below its label and reflect the download size');
  }
  for (const id of ['tools', 'workflow']) {
    const link = page.locator('nav a[href="#' + id + '"]');
    await link.press('Enter');
    await page.waitForURL(notes.href + '#' + id);
    assert.ok(await page.locator('#' + id + ' h2').evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight;
    }));
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 901, 1101, 1440, 1600, 2399, 3199]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 }, reducedMotion: 'reduce',
        isMobile: width <= 640, hasTouch: width <= 768, colorScheme: 'light',
      });
      const errors = [];
      page.setDefaultTimeout(9000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.url());
      });
      await page.route(url => url.origin !== home.origin, route => {
        if (new URL(page.url()).pathname === notes.pathname) errors.push(route.request().url());
        return route.abort();
      });
      await page.goto(home.href);
      if (width <= 640) await page.locator('#navMenuToggle[aria-label]').tap();
      const nav = page.locator(entry);
      assert.equal(await nav.innerText(), 'AI 工具');
      if (width >= 901) {
        const rows = await page.locator('#primaryNavLinks a').evaluateAll(links =>
          new Set(links.map(a => Math.round(a.getBoundingClientRect().top))).size);
        assert.equal(rows, 1, 'Navigation wraps at ' + width);
      }
      const tools = await page.locator('#aiTools strong').allTextContents();
      if (width <= 640) await nav.tap();
      else await nav.click();
      await page.waitForURL(notes.href);
      assert.deepEqual(await page.locator('#tools h3').allTextContents(), tools);
      await checkNotes(page);

      if (width === 320 || width === 1440) {
        await page.locator('header a[href="../#archive"]').click();
        await page.waitForURL(home.href + '#archive');
        const archive = page.locator(card);
        await archive.locator('summary').click();
        assert.ok(await archive.locator('#aiTools').isVisible());
        await archive.locator('[data-project="ai"]').click();
        assert.deepEqual(await page.locator('#codexModal li strong').allTextContents(), tools);
        await page.keyboard.press('Escape');
        await page.locator('#modeToggle').click();
        await archive.locator('a[href="./ai/"]').click();
        await page.waitForURL(notes.href);
        assert.equal(await page.locator('html').getAttribute('data-mode'), 'night');
        await checkNotes(page);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    const page = await browser.newPage({
      viewport: { width: 320, height: 700 }, javaScriptEnabled: false, colorScheme: 'dark',
    });
    await page.goto(notes.href);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
    await page.keyboard.press('Enter');
    await page.waitForURL(notes.href + '#main');
    await checkNotes(page);
    await page.locator('footer a[href="#top"]').click();
    await page.waitForURL(notes.href + '#top');
    console.log('PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
