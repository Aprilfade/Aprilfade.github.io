'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/';

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [width, height, dpr, expected] of [
      [390, 844, 2, 'lumine-561.webp'],
      [390, 844, 3, 'lumine.webp'],
      [1440, 900, 1, 'lumine-561.webp'],
      [1440, 900, 2, 'lumine.webp'],
      [1920, 1080, 1, 'lumine-561.webp'],
      [3840, 2160, 1, 'lumine.webp'],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height }, deviceScaleFactor: dpr, isMobile: width < 641,
      });
      const images = [];
      page.on('request', r => {
        if (r.resourceType() === 'image') images.push(new URL(r.url()).pathname);
      });
      await page.goto(new URL('/', base).href);
      const result = await page.evaluate(async () => {
        const hero = document.querySelector('img.lumine');
        const badge = document.querySelector('#paimon');
        const companion = document.querySelector('#paimonCompanion img');
        const preload = document.querySelector('link[rel="preload"][as="image"]');
        await Promise.all([hero.decode(), badge.decode()]);
        return {
          selected: new URL(hero.currentSrc).pathname,
          preloadMatches: preload.imageSrcset === hero.srcset && preload.imageSizes === hero.sizes,
          initiator: performance.getEntriesByName(hero.currentSrc)[0]?.initiatorType,
          sharedBadge: badge.src === companion.src && companion.loading === 'lazy',
        };
      });
      const label = width + 'x' + height + ' @' + dpr;
      assert.deepEqual(result, {
        selected: '/assets/' + expected, preloadMatches: true, initiator: 'link', sharedBadge: true,
      }, label);
      // 首页资料区带一张头像（主站改版后新增），它按 loading=lazy 可能随首屏附近一起加载。
      const loaded = [...new Set(images)].sort();
      assert.deepEqual(loaded.filter(src => src !== '/avatar.jpg'), [result.selected, '/assets/paimon-badge.webp'].sort(), label);
      assert.ok(loaded.every(src => src === '/avatar.jpg' || src === result.selected || src === '/assets/paimon-badge.webp'), label);
      await page.close();
    }
    console.log('Homepage image selection, preload reuse and shared badge passed at six screen settings.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
