'use strict';

// MATRIX_CHANNEL=chrome uses the local Chrome installation.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');
const report = require('../site/health/health.json');

const labels = { pass: '通过', warn: '告警', fail: '失败' };
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let file = new URL(req.url, 'http://localhost').pathname;
  if (file === '/site/health/') file += 'index.html';
  if (!/^\/(?:site\/health\/[\w-]+\.\w+|assets\/[\w-]+\.\w+|sitemap\.html|favicon\.png)$/.test(file)) {
    return res.writeHead(404).end();
  }
  fs.readFile(path.join(__dirname, '..', file), (err, body) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
  });
});

(async () => {
  const browser = await chromium.launch({ channel: process.env.MATRIX_CHANNEL });
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port + '/';
    const url = base + 'site/health/';
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.name));
    await page.route(u => u.origin !== new URL(base).origin, route => route.abort());

    await page.goto(base + 'sitemap.html?q=' + encodeURIComponent('站点健康'));
    await page.getByRole('link', { name: /^站点健康/ }).click();
    await page.waitForURL(url);
    const cards = page.locator('#cards article:visible');
    const filter = key => page.locator('#filters button[value="' + key + '"]');
    await filter('all').waitFor();
    assert.equal(await cards.count(), 5);
    assert.equal(await page.locator('time').getAttribute('datetime'), report.generatedAt);
    assert.deepEqual(await cards.locator('h2').allTextContents(), report.checks.map(x => x.label));
    assert.deepEqual(await cards.locator('.badge').allTextContents(), report.checks.map(x => labels[x.status]));
    assert.deepEqual(await cards.locator(':scope > p').allTextContents(), report.checks.map(x => x.result));
    assert.deepEqual(await cards.locator('code').allTextContents(), report.checks.map(x => 'node ' + x.script));
    assert.deepEqual(await cards.locator('li').allTextContents(), report.checks.flatMap(x => x.info));
    for (const key of Object.keys(labels)) {
      await filter(key).press('Enter');
      assert.equal(await filter(key).getAttribute('aria-pressed'), 'true');
      assert.equal(await cards.count(), report.summary[key]);
      assert.equal(await page.locator('article:visible[data-status="' + key + '"]').count(), report.summary[key]);
      if (!report.summary[key]) assert.match(await page.locator('#selection').textContent(), /没有/);
    }
    await filter('all').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
    assert.equal(download.suggestedFilename(), 'health.json');
    assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(), 'utf8')), report);

    for (const detail of await cards.locator('summary').all()) await detail.press('Enter');
    assert.equal(await page.locator('article code:visible').count(), 5);
    await page.locator('.guide summary').click();
    const widths = [1440, 1153, 1024, 768, 560, 390, 320];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 850 });
      const problems = await page.evaluate(() => {
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth) issues.push('overflow');
        for (const el of document.querySelectorAll('article, button:not([hidden]), summary, code')) {
          const box = el.getBoundingClientRect();
          if (box.left < 0 || box.right > innerWidth + 1) issues.push('clipped ' + el.localName);
        }
        const coast = document.querySelector('.coast').getBoundingClientRect();
        const intro = document.querySelector('#overview').getBoundingClientRect();
        if (coast.width && coast.x < intro.right && coast.bottom > intro.top) issues.push('cover overlap');
        if ([...document.querySelectorAll('article use')].some(el => !el.getBBox().width)) issues.push('missing icon');
        return issues;
      });
      assert.deepEqual(problems, [], 'layout at ' + width + ': ' + problems.join(', '));
    }
    console.log('PASS: guide, live snapshot, filters, keyboard, details, download and layout at ' + widths.join('/') + ' px.');

    const sample = structuredClone(report);
    const states = ['pass', 'warn', 'fail', 'pass', 'pass'];
    sample.checks.forEach((item, i) => Object.assign(item, { status: states[i], exitCode: states[i] === 'fail' ? 1 : 0 }));
    sample.summary = { total: 5, pass: 3, warn: 1, fail: 1 };
    sample.status = 'fail';
    sample.checks[1].result = '<b>warning sample</b>';
    await page.route(url + 'health.json', route => route.fulfill({ json: sample }), { times: 1 });
    await page.reload();
    await filter('warn').click();
    assert.equal(await cards.count(), 1);
    assert.equal(await cards.locator('.badge').textContent(), '告警');
    assert.equal(await cards.locator('p').first().textContent(), sample.checks[1].result);
    assert.equal(await cards.locator('b').count(), 0);
    for (const response of [{ status: 503 }, { body: '{' }, { json: { ...sample, checks: [] } }]) {
      await page.route(url + 'health.json', route => route.fulfill(response), { times: 1 });
      await page.reload();
      await page.locator('#retry').waitFor();
      assert.equal(await cards.count(), 0);
      assert.match(await page.locator('#overview').textContent(), /无法读取/);
    }
    await page.locator('#retry').press('Enter');
    await filter('all').waitFor();
    assert.equal(await cards.count(), 5);
    assert.ok(await filter('all').evaluate(el => document.activeElement === el));
    assert.deepEqual(errors, []);
    console.log('PASS: warning fixture, plain text, HTTP error, bad JSON, incomplete report and keyboard retry. No page errors.');
  } finally {
    server.close();
    await browser.close();
  }
})().catch(error => {
  const line = error.stack?.match(/site-health-browser\.cjs:\d+/)?.[0];
  console.error(line, error.name, error.message.split('\n')[0]);
  process.exitCode = 1;
});
