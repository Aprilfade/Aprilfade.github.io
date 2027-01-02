'use strict';
// Use the site's static server and SITE_BASE_URL, like tests/teyvat3d-browser.cjs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL('works/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.WORKS_BROWSER || undefined, args: ['--enable-unsafe-swiftshader'],
  });
  const errors = [], external = [];
  async function open(width, height, options = {}) {
    const page = await browser.newPage({
      viewport: { width, height }, reducedMotion: 'reduce', ...options,
    });
    page.setDefaultTimeout(18000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.route(u => u.origin !== url.origin, route => {
      external.push(route.request().resourceType());
      return route.abort();
    });
    return page;
  }
  async function ready(page, name) {
    // A history navigation can resolve before the hashchange handler runs.
    await page.getByRole('heading', { name, exact: true }).waitFor();
    await page.waitForSelector('#stage.ready');
    assert.equal(await page.locator('article:visible h2').innerText(), name);
    assert.equal(await page.locator('#model').getAttribute('aria-label'), name + '三维模型');
    assert.equal(await page.locator('#reset').innerText(), '100%');
    assert(await page.isHidden('#loading'));
    assert(await page.isHidden('#poster'));
    assert(await page.locator('article:visible').evaluate(article =>
      article.querySelector('.source[download]').getAttribute('href') === article.dataset.model));
    assert.deepEqual(await page.locator('.views button').allTextContents(),
      name === '公路车' ? ['全景', '传动', '车把'] : ['全景', '风车', '俯瞰']);
    assert.equal(await page.locator('article:visible .shots a').count(), 3);
    await page.locator('article:visible img').evaluateAll(images => Promise.all(images.map(i => i.decode())));
    assert(await page.evaluate(() => {
      const views = document.querySelector('.views').getBoundingClientRect();
      const zoom = document.querySelector('.zoom').getBoundingClientRect();
      const stage = document.querySelector('#stage').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && views.right <= zoom.left &&
        views.left >= stage.left && zoom.right <= stage.right;
    }), 'Page or toolbar overflow');
  }
  try {
    const home = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await home.route(u => u.origin !== url.origin, route => route.abort());
    await home.goto(new URL('../#archive', url).href);
    const entry = home.locator('#archive a[href="./works/"]');
    assert.equal(await entry.count(), 1);
    await entry.click();
    await home.waitForURL(url.href);
    await home.close();
    console.log('PASS: homepage project link opens works/');

    const catalog = await open(390, 844, { colorScheme: 'dark' });
    const listing = new URL('catalog.html', url).href;
    const downloads = [];
    catalog.on('request', r => {
      if (r.url().endsWith('.glb')) downloads.push(r.url().split('/').pop());
    });
    await catalog.goto(new URL('../#archive', url).href);
    await catalog.locator('#archive a[href="./works/catalog.html"]').click();
    await catalog.waitForURL(listing);
    const cards = catalog.locator('.cards article');
    assert.equal(await cards.count(), 3);
    await cards.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    assert.equal(await catalog.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
    for (const width of [320, 768, 1024, 1440]) {
      await catalog.setViewportSize({ width, height: 900 });
      assert(await catalog.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const rows = await cards.evaluateAll(items => new Set(items.map(item => item.offsetTop)).size);
      assert.equal(rows, width >= 1024 ? 1 : 3);
    }
    assert.deepEqual(downloads, []);
    for (const card of await cards.all()) {
      const key = await card.getAttribute('id');
      const title = await card.locator('h2').textContent();
      await card.locator('a').click();
      await catalog.waitForURL(url.href + '#' + key);
      await ready(catalog, title);
      assert.equal(downloads.at(-1), (await catalog.locator('article:visible').getAttribute('data-model')).split('/').pop());
      await catalog.locator('a[href="./catalog.html"]').click();
      await catalog.waitForURL(listing);
    }
    assert.equal(downloads.length, 3);
    await catalog.locator('header a[href="../search.html"]').click();
    await catalog.locator('#q').fill('作品目录');
    await catalog.locator('#results a').first().click();
    await catalog.waitForURL(listing);
    await catalog.close();
    console.log('PASS: responsive dark catalog, three previews, each selected GLB, gallery return and search result');

    const page = await open(1440, 900);
    const models = [];
    page.on('request', r => {
      if (r.url().endsWith('.glb')) models.push(r.url().split('/').pop());
    });
    await page.goto(url.href);
    const canvas = page.locator('#model');
    // Compare just the model area. Focus rings, hover and the zoom readout
    // change independently of the pixels rendered by Three.js.
    const snap = async (target = page) => {
      const { x, y, width, height } = await target.locator('#model').boundingBox();
      const clip = {
        x: Math.floor(x + width * .25), y: Math.floor(y + height * .15),
        width: Math.floor(width * .5), height: Math.floor(height * .7),
      };
      // The WebGL frame can reach the compositor after the controls have updated.
      let last = await target.screenshot({ clip });
      // On a busy software renderer several intermediate wheel frames can be queued.
      for (let i = 0; i < 9; i++) {
        const next = await target.screenshot({ clip });
        if (next.equals(last)) return next;
        last = next;
      }
      assert.fail('Model pixels did not settle');
    };
    for (const [key, title] of [['windrest', '风栖屿'], ['blossom', '花信'], ['strada', '公路车']]) {
      if (key !== 'windrest') await page.click('[data-work="' + key + '"]');
      await ready(page, title);
      if (key === 'windrest') assert.deepEqual(models, ['windrest.glb']);
      if (key === 'blossom') assert.deepEqual(models, ['windrest.glb', 'blossom.glb']);
      assert.equal(await page.getAttribute('[data-work="' + key + '"]', 'aria-pressed'), 'true');
      const original = await snap();
      const r = await canvas.boundingBox();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 110, y + 50, { steps: 4 });
      await page.mouse.up();
      const rotated = await snap();
      assert(!original.equals(rotated), 'Drag must change the rendered scene');
      await page.mouse.wheel(0, -240);
      await page.waitForFunction(() => parseInt(document.querySelector('#reset').textContent) > 100);
      assert(!rotated.equals(await snap()), 'Wheel must change the rendered scene');
      await page.click('#reset');
      assert(original.equals(await snap()), 'Reset must restore the original scene');
      await canvas.press('ArrowLeft');
      assert(!original.equals(await snap()));
      for (const view of [1, 2]) {
        await page.click('[data-view="' + view + '"]');
        assert(!original.equals(await snap()));
      }
      await canvas.press('r');
      assert(original.equals(await snap()));
      for (const link of await page.locator('article:visible .shots a').all()) {
        await link.click();
        await page.locator('dialog[open] img').evaluate(img => img.decode());
        assert.equal(await page.locator('#caption').innerText(), await link.locator('img').getAttribute('alt'));
        await page.keyboard.press('Escape');
      }
      console.log('PASS:', key, 'render, drag, wheel, reset, keyboard, presets and three screenshots');
    }
    await page.goBack();
    await ready(page, '花信');
    await page.goBack();
    await ready(page, '风栖屿');
    assert.deepEqual(models, ['windrest.glb', 'blossom.glb', 'strada-26.glb']);
    if (await page.isVisible('#fullscreen')) {
      await page.click('#fullscreen');
      await page.waitForSelector('#stage:fullscreen');
      await page.click('#fullscreen');
      await page.waitForSelector('#stage:not(:fullscreen)');
    }
    await page.close();

    const phone = await open(320, 700, { isMobile: true, hasTouch: true });
    const phoneModels = [];
    phone.on('request', r => {
      if (r.url().endsWith('.glb')) phoneModels.push(r.url().split('/').pop());
    });
    await phone.goto(url.href + '#strada');
    await ready(phone, '公路车');
    assert.deepEqual(phoneModels, ['strada-26.glb']);
    await phone.tap('[data-work="windrest"]');
    await ready(phone, '风栖屿');
    await phone.tap('[data-work="strada"]');
    await ready(phone, '公路车');
    assert.deepEqual(phoneModels, ['strada-26.glb', 'windrest.glb']);
    // Chromium may suppress a tap immediately following a synthetic two-finger gesture.
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.goto(url.href + '#blossom');
    await ready(phone, '花信');
    await phone.tap('#in');
    assert.equal(await phone.innerText('#reset'), '125%');
    await phone.tap('#out');
    assert.equal(await phone.innerText('#reset'), '100%');
    const cdp = await phone.context().newCDPSession(phone);
    const initial = await snap(phone);
    // Test taps before CDP swipes, which can suppress subsequent synthetic clicks.
    await phone.tap('[data-view="1"]');
    assert(!initial.equals(await snap(phone)), 'Touch preset must change the scene');
    await phone.tap('#reset');
    await phone.waitForSelector('[data-view="0"][aria-pressed="true"]');
    assert(initial.equals(await snap(phone)), 'Touch reset must restore the original scene');
    const drag = (type, x) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: x ? [{ id: 0, x, y: 320 }] : [],
    });
    await drag('touchStart', 140);
    await drag('touchMove', 195);
    await drag('touchMove', 260);
    await drag('touchEnd');
    assert(!initial.equals(await snap(phone)), 'One finger must rotate the scene');
    assert.equal(await phone.innerText('#reset'), '100%');
    assert.equal(await phone.evaluate(() => scrollY), 0);
    const pinch = (type, offset) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: offset ? [195 - offset, 195 + offset].map((x, id) => ({ id, x, y: 320 })) : [],
    });
    await pinch('touchStart', 40);
    await pinch('touchMove', 65);
    await pinch('touchMove', 85);
    await pinch('touchEnd');
    await phone.waitForFunction(() => parseInt(document.querySelector('#reset').textContent) > 100);
    await phone.close();
    console.log('PASS: on-demand models, history, deep link, single-touch rotation, reset, pinch and 390px / 320px layouts');

    // Hold the first two downloads at a known byte count, then fail once and retry.
    const slow = await open(390, 844);
    await slow.addInitScript(() => {
      const request = window.fetch;
      let attempts = 0;
      window.cancelled = 0;
      window.fetch = (path, options) => {
        if (!String(path).endsWith('.glb') || ++attempts > 3) return request(path, options);
        if (attempts === 3) return Promise.resolve(new Response('invalid model'));
        const headers = attempts === 1 ? { 'Content-Length': '4194304' } : {};
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(1048576));
            options.signal.addEventListener('abort', () => {
              window.cancelled++;
              controller.error(options.signal.reason);
            });
          },
        }), { headers }));
      };
    });
    await slow.goto(url.href);
    await slow.getByText('25%', { exact: true }).waitFor();
    assert.equal(await slow.locator('#progress').evaluate(p => p.position), .25);
    assert(await slow.isVisible('#poster') && await slow.isHidden('#model'));
    await slow.click('button[data-work="blossom"]');
    await slow.getByText('1.00 MiB', { exact: true }).waitFor();
    assert.equal(await slow.locator('#progress').evaluate(p => p.position), -1);
    assert.equal(await slow.getAttribute('#poster', 'src'), new URL('shots/blossom.webp', url).href);
    await slow.click('button[data-work="strada"]');
    await slow.getByText(/三维展示暂不可用/).waitFor();
    assert.equal(await slow.evaluate(() => window.cancelled), 2);
    assert(await slow.isVisible('#poster') && await slow.isHidden('#progress'));
    await slow.click('#retry');
    await ready(slow, '公路车');
    console.log('PASS: poster, byte progress with and without totals, cancellation, failed parse and retry');

    // Finish an earlier parse after another model is already on screen.
    await slow.evaluate(async () => {
      const { GLTFLoader } = await import('./addons/loaders/GLTFLoader.js');
      const parse = GLTFLoader.prototype.parseAsync;
      GLTFLoader.prototype.parseAsync = async function (...args) {
        GLTFLoader.prototype.parseAsync = parse;
        const result = await parse.apply(this, args);
        const resources = new Set();
        result.scene.traverse(node => {
          if (node.isMesh) resources.add(node.geometry).add(node.material);
        });
        window.pending = resources.size;
        for (const item of resources) item.addEventListener('dispose', () => window.pending--);
        await new Promise(resolve => { window.finishParse = resolve; });
        return result;
      };
    });
    await slow.click('button[data-work="windrest"]');
    await slow.waitForFunction(() => window.finishParse && window.pending > 0);
    await slow.click('button[data-work="strada"]');
    await ready(slow, '公路车');
    await slow.evaluate(() => window.finishParse());
    await slow.waitForFunction(() => window.pending === 0);
    await ready(slow, '公路车');
    await slow.close();
    console.log('PASS: late geometry and material disposal, selected model unchanged');

    const fallback = await open(768, 1024);
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args);
      };
    });
    await fallback.goto(url.href + '#strada');
    for (const [key, title] of [['strada', '公路车'], ['blossom', '花信']]) {
      if (key === 'blossom') await fallback.click('[data-work="blossom"]');
      await fallback.getByRole('heading', { name: title, exact: true }).waitFor();
      await fallback.getByText(/三维展示暂不可用/).waitFor();
      await fallback.locator('#poster').evaluate(img => img.decode());
      assert.equal(await fallback.getAttribute('#poster', 'src'), new URL('shots/' + key + '.webp', url).href);
      await fallback.locator('article:visible .shots a').first().click();
      await fallback.locator('dialog[open] img').evaluate(img => img.decode());
      await fallback.keyboard.press('Escape');
    }
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('PASS: WebGL fallback, no console errors or external requests');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
