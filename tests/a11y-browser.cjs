'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { htmlFiles } = require('../scripts/audit-a11y.cjs');
const base = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');

// Missing bypass links on older templates are inventoried in PROGRESS-site-a11y.md.
// Protect existing links from removal, and exercise any new ones automatically.
const expectedSkip = new Set([
  '/', '/ai/', '/bililive/', '/changelog/', '/ds-proxy/', '/exesystem/', '/pcm26/mods/',
  '/pcm26/phases/', '/qqbot/', '/releases/', '/teyvat/', '/teyvat/act.html',
  '/teyvat/chapters.html', '/teyvat/entries.html',
]);

// Keep DOM identities in the page. Repeated link text is common in the archives.
function keyboardState() {
  const skip = document.querySelector('a:is(.skip,.skip-link,.skip-to-content)');
  const stops = [];
  // Stop at the final control on short pages. Chromium can otherwise wrap straight
  // back to the first link or briefly transfer focus to the browser chrome.
  const last = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')]
    .findLast(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
      el.checkVisibility({ visibilityProperty: true }));
  const shadows = new Map();
  for (const el of document.querySelectorAll('input,select,textarea,button,[tabindex]')) {
    for (const node of [el, el.parentElement]) shadows.set(node, getComputedStyle(node).boxShadow);
  }
  function ring(el) {
    const css = getComputedStyle(el);
    return (parseFloat(css.outlineWidth) > 0 && !['none', 'hidden'].includes(css.outlineStyle) &&
      css.outlineColor !== 'rgba(0, 0, 0, 0)') ||
      (shadows.has(el) && css.boxShadow !== 'none' && css.boxShadow !== shadows.get(el));
  }
  function visible(el) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    const left = Math.max(0, r.left), right = Math.min(innerWidth, r.right);
    const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    if (left >= right || top >= bottom) return false;
    return [0.5, 0.1, 0.9].some(f => el.contains(document.elementFromPoint(
      left + (right - left) * f, top + (bottom - top) * f)));
  }
  return {
    skip: Boolean(skip),
    forward() {
      const el = document.activeElement;
      if (el === document.body) return 'lost focus before the final control';
      if (!stops.length && skip && el !== skip) return 'skip link is not the first Tab stop';
      if (stops.includes(el)) return 'repeated focus before the end of the page';
      if (stops.length && !(stops.at(-1).compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        return 'focus moved backwards in the DOM';
      }
      stops.push(el);
      return '';
    },
    atEnd() { return document.activeElement === last; },
    back(index) { return document.activeElement === stops[index]; },
    focusIssue() {
      const el = document.activeElement;
      if (el.closest('[inert],[hidden],[aria-hidden="true"]')) return 'focus in hidden content';
      const candidates = [el, el.parentElement, ...(el.labels || [])];
      if (!candidates.some(node => node && ring(node) && visible(node))) {
        return 'no visible focus indicator on ' + el.localName + (el.id ? '#' + el.id : '');
      }
      return '';
    },
    targetReached() {
      const target = document.querySelector(':target');
      if (!target || !target.closest('main') || location.hash !== skip.hash) return false;
      const r = target.getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0 &&
        (document.activeElement === document.body || target.contains(document.activeElement));
    },
    afterSkip() {
      const target = document.querySelector(':target');
      return target?.contains(document.activeElement);
    },
  };
}

async function checkPage(page, path) {
  // Archives, search and story pages insert controls after fetching local JSON.
  const response = await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' });
  assert.ok(response.ok(), 'HTTP ' + response.status());
  // Measure the resting styles before tabbing back into the autofocus search box.
  if (await page.locator('[autofocus]:focus').count()) await page.keyboard.press('Shift+Tab');
  const state = await page.evaluateHandle(keyboardState);
  const skip = await state.evaluate(s => s.skip);
  if (expectedSkip.has(path)) assert.ok(skip, 'missing skip link');
  async function checkFocus(step) {
    const issue = await state.evaluate(s => s.focusIssue());
    if (issue) {
      // Let a focus transition or browser scroll finish before reporting.
      await page.waitForFunction(s => !s.focusIssue(), state, { timeout: 1000 })
        .catch(() => assert.fail(step + ': ' + issue));
    }
  }
  let count = 0;
  while (count < 8) {
    await page.keyboard.press('Tab');
    count++;
    const problem = await state.evaluate(s => s.forward());
    assert.ok(!problem, 'Tab ' + count + ': ' + problem);
    await checkFocus('Tab ' + count);
    if (await state.evaluate(s => s.atEnd())) break;
  }
  for (let i = count - 2; i >= 0; i--) {
    await page.keyboard.press('Shift+Tab');
    assert.ok(await state.evaluate((s, index) => s.back(index), i), 'Shift+Tab missed stop ' + (i + 1));
  }
  if (skip) {
    await page.keyboard.press('Enter');
    await page.waitForFunction(s => s.targetReached(), state, { timeout: 1500 })
      .catch(() => assert.fail('Enter did not reach the skip target in main'));
    // Native fragment navigation may set only the sequential focus starting point.
    await page.keyboard.press('Tab');
    assert.ok(await state.evaluate(s => s.afterSkip()), 'Tab after skip did not enter the target');
    await checkFocus('Tab after skip');
  }
  return { count, skip };
}

(async () => {
  const paths = htmlFiles().map(file => '/' + file.replace(/(^|\/)index\.html$/, '$1'));
  assert.ok(paths.length, 'no HTML pages');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1366, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.route(url => url.origin !== base.origin, route => route.abort());
    let stops = 0, skips = 0, failures = 0;
    for (const path of paths) {
      try {
        const result = await checkPage(page, path);
        stops += result.count;
        if (result.skip) skips++;
      } catch (error) {
        console.error(path, error.message.split('\n')[0]);
        failures++;
      }
    }
    console.log('Keyboard a11y:', paths.length, 'pages,', stops, 'forward stops,', skips, 'skip links,', failures, 'failed pages');
    if (failures) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
