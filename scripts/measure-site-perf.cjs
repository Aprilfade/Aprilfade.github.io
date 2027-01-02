'use strict';

// Start a static server at the repository root and set SITE_BASE_URL if needed.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { origin } = new URL(process.env.SITE_BASE_URL || 'http://127.0.0.1:8765');
const runs = Number(process.env.PERF_RUNS || 5);
assert.ok(Number.isInteger(runs) && runs > 0, 'PERF_RUNS must be a positive integer');
const routes = process.argv.length > 2 ? process.argv.slice(2) : [
  '/', '/pcm26/', '/pcm26/search/', '/pcm26/workbench/', '/pcm26/review/',
  '/pcm26/traceability/', '/pcm26/records/phase-40-pak-index/',
];

async function sample(browser, route, width, height, dpr) {
  const page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: dpr, isMobile: width < 641,
  });
  try {
    const errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()); });
    page.on('requestfailed', r => {
      if (new URL(r.url()).origin === origin) errors.push(r.url());
    });
    // The optional desktop font is remote. Record attempts separately from local bytes.
    await page.route(url => url.origin !== origin, r => {
      external.push(new URL(r.request().url()).hostname);
      return r.abort();
    });
    await page.goto(new URL(route, origin).href, { waitUntil: 'networkidle' });
    if (route === '/') {
      // 首页已改版：核心脚本为 integration.js 与 site.js（均带版本查询串）。
      await page.waitForFunction(() => performance.getEntriesByType('resource')
        .some(e => /\/assets\/(?:integration|site)\.js$/.test(new URL(e.name).pathname)));
    }
    const result = await page.evaluate(() => {
      const [nav] = performance.getEntriesByType('navigation');
      const files = [nav, ...performance.getEntriesByType('resource')]
        .filter(e => new URL(e.name).origin === location.origin)
        .map(e => [new URL(e.name).pathname, e.encodedBodySize])
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return { files, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd };
    });
    assert.deepEqual(errors, [], route + ' failed to load: ' + errors.join(', '));
    return { ...result, external };
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const route of routes) {
      const screens = [[1440, 900, 1]];
      if (route === '/') screens.push([390, 844, 2], [390, 844, 3], [1440, 900, 2]);
      for (const [width, height, dpr] of screens) {
        const samples = [];
        for (let i = 0; i < runs; i++) samples.push(await sample(browser, route, width, height, dpr));
        const { files, external } = samples[0];
        for (const s of samples) assert.deepEqual(s.files, files, route + ' payload changed between runs');
        const median = key => {
          const values = samples.map(s => s[key]).sort((a, b) => a - b);
          return Math.round((values[Math.floor((runs - 1) / 2)] + values[Math.floor(runs / 2)]) / 2);
        };
        const bytes = files.reduce((n, [, size]) => n + size, 0);
        console.log(JSON.stringify({ route, width, height, dpr, runs, requests: files.length, bytes,
          dcl: median('dcl'), load: median('load'), files, external }));
      }
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
