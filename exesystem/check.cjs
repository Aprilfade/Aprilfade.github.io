'use strict';

// Run with Node from the site root. Set SITE_BASE_URL to include the Playwright checks.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('index.html');
const homepage = read('../index.html');
const entry = 'a[href="./exesystem/"]';
const repo = 'https://github.com/Aprilfade/EXEsystem';
const metadata = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

assert.equal(metadata.version, '3.09');
assert.equal(metadata.codeRepository, repo);
assert.match(html, /v3\.09<\/span><time datetime="2026-03-13">/);
assert.match(homepage, /id="archive"[\s\S]*?href="\.\/exesystem\/">EXEsystem/);
assert.ok(homepage.includes('href="' + repo + '"'));
for (const text of ['智能组卷', 'AI 批改', '错题追踪', 'Spring Boot', 'Vue 3', 'MySQL', 'Redis', 'Docker Compose']) {
  assert.ok(html.includes(text), text);
}
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length);
for (const [, ref] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
  if (ref.startsWith('#')) assert.ok(ids.includes(ref.slice(1)), ref);
  else if (ref.startsWith('https:')) assert.ok(ref === metadata.url || ref.startsWith(repo), ref);
  else assert.ok(fs.existsSync(path.join(__dirname, ref.split('#')[0])), ref);
}
const shots = [...html.matchAll(/<a href="\.\/images\/(\w+\.webp)"[^>]*>\s*<img [^>]*src="\.\/images\/\1" alt="[^"]+" width="(\d+)" height="(\d+)">/g)];
assert.equal(shots.length, 4);
assert.equal(new Set(shots.map(match => match[1])).size, 4);
for (const [, file, width, height] of shots) {
  const bytes = fs.readFileSync(path.join(__dirname, 'images', file));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L');
  const size = bytes.readUInt32LE(16);
  assert.equal(20 + size + size % 2, bytes.length, 'unexpected metadata in ' + file);
  const dimensions = bytes.readUInt32LE(21);
  assert.equal((dimensions & 16383) + 1, Number(width));
  assert.equal(((dimensions >>> 14) & 16383) + 1, Number(height));
}
for (const file of ['index.html', 'project.css', 'preview.js', 'images/book.svg', 'images/exam.svg']) {
  assert.doesNotMatch(read(file), /(?:\b[a-z]:[\\/]|file:\/\/|localhost|127\.0\.0\.1|(?:api[_-]?key|password|secret|token)\s*[:=]|sk-[\w-]{16,})/i);
}
console.log('EXEsystem content, links and four lossless WebP files passed.');

async function browserChecks(base) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    const url = new URL('exesystem/', base);
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => {
      if (res.url().startsWith(url.href) && !res.ok()) errors.push(res.url());
    });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base);
      const link = page.locator('#archive ' + entry);
      await link.click();
      await page.waitForURL(url.href);
      await page.locator('.primary').click();
      await page.waitForURL(url.href + '#features');
      await page.locator('footer a').first().click();
      await page.waitForURL(new URL('#archive', base).href);
    }
    page.on('request', request => {
      if (!request.url().startsWith(base)) errors.push(request.url());
    });
    await page.goto(url.href);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('img[src]')].map(img => {
      img.loading = 'eager';
      return img.decode();
    })));
    for (const width of [320, 390, 768, 800, 801, 1024, 1280, 1600, 1920, 375]) {
      await page.setViewportSize({ width, height: 900 });
      const desktop = width > 800;
      await page.waitForFunction(wide => document.querySelector('.gallery').classList.contains('interactive') === wide, desktop);
      assert.equal(await page.locator('figure:visible').count(), desktop ? 1 : 4);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('html, main, header, footer, .topic, .actions, .diagram, figcaption')]
        .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)), [], 'overflow at ' + width);
      // Arrows extend beyond a node. Only its labels must fit inside the node.
      assert.ok(await page.locator('.diagram b, .diagram span').evaluateAll(labels => labels.every(label => {
        const box = label.parentElement.getBoundingClientRect();
        const text = label.getBoundingClientRect();
        return text.left >= box.left && text.right <= box.right && label.scrollWidth <= label.clientWidth + 1;
      })), 'architecture labels at ' + width);
      for (const [i, [, file]] of shots.entries()) {
        const article = page.locator('article').nth(i);
        if (desktop) {
          const button = article.locator('button');
          if (width === 1280) await article.locator('.topic').click();
          else await button.press('Enter');
          assert.equal(await button.getAttribute('aria-pressed'), 'true');
          assert.equal(await page.locator('.topic.selected').count(), 1);
          assert.equal(await button.getAttribute('aria-controls'), await article.locator('figure').getAttribute('id'));
        }
        const link = article.locator('figure a');
        assert.ok(await link.isVisible());
        if (width === 390 || width === 1280) await link.click();
        else await link.press('Enter');
        await page.locator('dialog[open]').waitFor();
        assert.ok((await page.locator('dialog img').getAttribute('src')).endsWith('/' + file));
        await page.locator('dialog img').evaluate(img => img.decode());
        if (width === 390) {
          assert.ok(await page.locator('.canvas').evaluate(el => el.scrollWidth > el.clientWidth));
        }
        if (i % 2) await page.locator('dialog button').click();
        else await page.keyboard.press('Escape');
        assert.ok(await link.evaluate(el => document.activeElement === el));
      }
    }
    assert.deepEqual(errors, []);
    const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
    await plain.goto(url.href);
    assert.equal(await plain.locator('figure:visible').count(), 4);
    await plain.locator('figure a').last().click();
    assert.ok(plain.url().endsWith('review.webp'));
    console.log('Homepage, gallery, keyboard, resizing and no-script checks passed.');
  } finally {
    await browser.close();
  }
}

if (process.env.SITE_BASE_URL) {
  browserChecks(process.env.SITE_BASE_URL).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
