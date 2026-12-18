const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const cases = [
    { name: 'desktop', viewport: { width: 1440, height: 900 }, mobile: false },
    { name: 'mobile', viewport: { width: 390, height: 844 }, mobile: true },
  ];

  try {
    for (const testCase of cases) {
      const context = await browser.newContext({
        viewport: testCase.viewport,
        isMobile: testCase.mobile,
        hasTouch: testCase.mobile,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));

      const response = await page.goto('http://127.0.0.1:8765/', { waitUntil: 'networkidle' });
      assert.equal(response && response.ok(), true, 'homepage should return HTTP 200');

      const lumine = page.locator('img.lumine');
      await lumine.evaluate(image => image.decode());
      assert.equal(await lumine.evaluate(image => image.naturalWidth > 0), true, 'Lumine hero image should load');

      await page.locator('#modeToggle').click();
      assert.equal(await page.locator('body').getAttribute('data-mode'), 'night', 'night mode should activate');

      await page.locator('.element-btn[data-theme="hydro"]').click();
      assert.equal(await page.locator('body').getAttribute('data-element'), 'hydro');
      assert.equal(await page.locator('.element-btn[data-theme="hydro"]').getAttribute('aria-pressed'), 'true');

      // The nation selector intentionally lives inside the collapsible waypoint atlas.
      const waypointTrigger = page.locator('#waypointTrigger');
      await waypointTrigger.click();
      assert.equal(await waypointTrigger.getAttribute('aria-expanded'), 'true', 'waypoint atlas should open');
      await page.locator('#waypointPanel').waitFor({ state: 'visible' });
      await page.locator('.region-choice[data-region-choice="liyue"]').click();
      assert.equal(await page.locator('body').getAttribute('data-region'), 'liyue');
      assert.equal(await page.locator('.region-choice[data-region-choice="liyue"]').getAttribute('aria-pressed'), 'true');

      const paimon = page.locator('#paimon');
      await paimon.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => {
        const bubble = document.querySelector('#bubble');
        return bubble && bubble.classList.contains('show') && bubble.textContent.trim().length > 0;
      });
      assert.equal(await paimon.getAttribute('aria-expanded'), 'true', 'keyboard activation should announce expanded state');
      assert.equal(await page.locator('#bubble').evaluate(element => getComputedStyle(element).display !== 'none'), true);

      if (testCase.mobile) {
        const bubbleBox = await page.locator('#bubble').boundingBox();
        assert.ok(bubbleBox && bubbleBox.width <= testCase.viewport.width, 'mobile Paimon speech card should fit viewport width');
        assert.ok(await page.locator('#bubble').evaluate(element => Number.parseFloat(getComputedStyle(element).maxHeight) > 0), 'mobile speech card should have a height cap');
      }

      assert.deepEqual(pageErrors, [], 'page should not emit uncaught JavaScript errors');
      console.log('PASS:', testCase.name, 'layout and interactions');
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
