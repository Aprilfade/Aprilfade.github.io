'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const project = new URL('ds-proxy/', base);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 1024, 1440, 1600, 1920]) {
      const page = await browser.newPage({
        viewport: { width, height: 850 }, reducedMotion: 'reduce',
        isMobile: width <= 640, colorScheme: width === 390 || width === 1600 ? 'dark' : 'light',
      });
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route(url => url.origin !== base.origin, route => route.abort());
      await page.goto(base.href);
      if (width <= 640) await page.locator('#navMenuToggle[aria-label]').click();
      const entry = page.locator('#primaryNavLinks a[href="./ds-proxy/"]');
      assert.equal(await entry.innerText(), '鱼鱼猫场控');
      if (width >= 901) {
        const rows = await page.locator('#primaryNavLinks a').evaluateAll(links =>
          new Set(links.map(a => Math.round(a.getBoundingClientRect().top))).size);
        assert.equal(rows, 1, 'Navigation wraps at ' + width);
      }
      await entry.click();
      await page.waitForURL(project.href);
      await page.locator('main img').evaluate(img => img.decode());
      assert.equal(await page.locator('h1').innerText(), '鱼鱼猫场控');
      const allowed = ['project.css', 'demo.js', 'radio-cat.svg', '../favicon.png', '../assets/site-search-entry.js',
        '../assets/command-palette.css', '../assets/command-palette.js', '../assets/print.css']
        .map(file => new URL(file, project).href);
      const resources = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name));
      assert.ok(resources.every(url => allowed.includes(url)), 'Unexpected project resource');
      assert.equal(await page.locator('header .site-search-entry').count(), 1);

      const requests = [];
      page.on('request', request => {
        // Chrome can refresh the page icon on the #demo fragment navigation.
        if (request.resourceType() === 'other' && request.url() === new URL('favicon.png', base).href) return;
        requests.push(request.url());
      });
      page.on('websocket', socket => requests.push(socket.url()));
      await page.locator('a[href="#demo"]').click();
      const button = page.locator('#demo button');
      const guard = page.getByRole('checkbox', { name: '护主模式' });
      const reply = page.getByRole('checkbox', { name: 'AI 回复' });
      await button.press('Enter');
      assert.equal(await page.locator('#state').innerText(), '已下播');
      await guard.uncheck();
      await reply.check();
      const states = page.locator('#demo label span');
      assert.deepEqual(await states.allTextContents(), ['开播时关闭', '开播时开启']);
      await button.press('Space');
      assert.equal(await page.locator('#state').innerText(), '直播中');
      assert.deepEqual(await states.allTextContents(), ['已关闭', '运行中']);
      for (const summary of await page.locator('summary').all()) await summary.click();
      assert.equal(await page.locator('details[open]').count(), 2);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
      assert.deepEqual(requests, [], 'The interactive example should stay offline');
      await page.locator('.home').click();
      await page.waitForURL(new URL('#archive', base).href);
      assert.equal(await page.locator('#archive a[href="./ds-proxy/"]').count(), 1);
      assert.deepEqual(errors, []);
      await page.close();
    }
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(project.href);
    assert.ok(await plain.locator('#demo noscript p').isVisible());
    assert.ok(await plain.locator('#demo button').isHidden());
    assert.equal(await plain.locator('#usage li').count(), 4);
    console.log('PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
