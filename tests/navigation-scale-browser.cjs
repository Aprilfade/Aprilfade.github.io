const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const siteUrl = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/').toString();
const viewports = [1600, 1920, 2560, 3840];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of viewports) {
      const page = await browser.newPage({ viewport: { width, height: 1080 }, reducedMotion: 'reduce' });
      await page.goto(siteUrl, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => {
        const fontSize = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
        const nav = document.querySelector('.site-nav').getBoundingClientRect();
        const frame = document.querySelector('.frame').getBoundingClientRect();
        const links = document.querySelector('.nav-links').getBoundingClientRect();
        const actions = document.querySelector('.nav-actions').getBoundingClientRect();
        return {
          brand: fontSize('.nav-brand'),
          link: fontSize('.nav-links a'),
          control: fontSize('.mode-toggle'),
          navRight: nav.right,
          frameRight: frame.right,
          linksRight: links.right,
          actionsRight: actions.right,
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
        };
      });
      assert.ok(metrics.brand >= 12 && metrics.brand <= 14, 'brand scale should stay within 12–14px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.link >= 13 && metrics.link <= 16, 'navigation links should scale within 13–16px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.control >= 12 && metrics.control <= 14, 'navigation controls should stay within 12–14px at ' + width + 'px: ' + JSON.stringify(metrics));
      assert.ok(metrics.linksRight <= metrics.actionsRight + 1, 'navigation links should remain inside the actions row at ' + width + 'px');
      assert.ok(metrics.actionsRight <= metrics.frameRight + 1, 'navigation controls should remain inside the page frame at ' + width + 'px');
      assert.ok(metrics.document <= metrics.viewport, 'desktop page should not gain horizontal overflow at ' + width + 'px: ' + JSON.stringify(metrics));
      await page.close();
    }
    console.log('PASS: desktop navigation scale and frame fit at 1600, 1920, 2560 and 3840px');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
