'use strict';
// Start a local static server at the site root. Set TEYVAT3D_SHOTS=1 to keep the three screenshots.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { mapChapters } = require('../teyvat/timeline3d/chapters.js');
const chapters = mapChapters(require('../teyvat/timeline3d/chapters.json'), require('../teyvat/data/catalog.json'));
const url = new URL('teyvat/timeline3d.html', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const viewport = { width: 1440, height: 900 };
async function shot(page, name) {
  if (process.env.TEYVAT3D_SHOTS !== '1') return;
  const png = await page.screenshot({ fullPage: true, animations: 'disabled' });
  const webp = await page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.92);
  }, png.toString('base64'));
  assert.ok(webp.startsWith('data:image/webp;base64,'));
  require('node:fs').writeFileSync('shots/teyvat3d-' + name + '.webp', Buffer.from(webp.split(',')[1], 'base64'));
}

async function settle(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [], external = [];
  try {
    const open = async (options = {}, init) => {
      const p = await browser.newPage({ viewport, reducedMotion: 'reduce', ...options });
      p.setDefaultTimeout(12000);
      p.on('pageerror', error => errors.push(error.message));
      await p.route(u => u.origin !== url.origin, route => {
        external.push(route.request().url());
        return route.abort();
      });
      if (init) await init(p);
      await p.goto(url.href);
      await p.waitForSelector('#stage.ready, #stage.flat');
      await settle(p);
      return p;
    };
    const page = await open();
    const label = i => page.locator('.region').nth(i);
    const canvas = page.locator('#world');
    const read = id => page.locator('#' + id).textContent();
    const selected = async i => {
      assert.equal(await read('name'), chapters[i].name);
      assert.equal(new URL(page.url()).hash, '#' + chapters[i].id);
      assert.equal(await label(i).getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#acts li').count(), chapters[i].acts.length);
    };
    assert.equal(await page.locator('#stage.ready').count(), 1, 'WebGL scene did not load');
    assert.equal(await page.locator('.region:visible').count(), 8);
    await selected(0);
    assert.ok(await page.isDisabled('#prev'));
    assert.equal(await page.getAttribute('#motion', 'title'), '播放动画');
    await shot(page, 'night');

    // Use the projected location to click actual geometry, not the label overlay.
    const point = await page.locator('#halos div').nth(2).evaluate(el => {
      const box = el.getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height * .60];
    });
    await page.mouse.move(...point);
    assert.equal(await read('name'), '稻妻');
    await page.mouse.move(2, 2);
    await selected(0);
    await page.mouse.click(...point);
    await page.mouse.move(2, 2);
    await selected(2);
    assert.match(await read('acts'), /间章 · 第一幕风起鹤归/);
    const initial = await canvas.screenshot();
    await page.mouse.move(590, 312);
    await page.mouse.down();
    await page.mouse.move(772, 369, { steps: 5 });
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await settle(page);
    await selected(2);
    assert.ok(!initial.equals(await canvas.screenshot()), 'drag must change the rendered geometry');
    for (const width of [1920, 2560]) {
      await page.setViewportSize({ width, height: 1080 });
      await settle(page);
      assert.ok(await page.evaluate(() => {
        const bounds = document.querySelector('#stage').getBoundingClientRect();
        return [...document.querySelectorAll('.region')].every(button => {
          const r = button.getBoundingClientRect();
          return r.width > 0 && r.left >= bounds.left && r.right <= bounds.right && r.bottom <= bounds.bottom - 5;
        });
      }), 'rotated labels must fit at ' + width);
    }
    await page.setViewportSize(viewport);
    await settle(page);
    const spacing = () => page.locator('#halos div').first().evaluate(el => el.offsetWidth);
    const original = await spacing();
    await page.mouse.move(740, 300);
    await page.mouse.wheel(0, -240);
    await page.waitForFunction(w => document.querySelector('#halos div').offsetWidth > w, original);
    await page.click('#reset');
    await settle(page);
    assert.equal(await spacing(), original);
    assert.ok(initial.equals(await canvas.screenshot()), 'reset should restore the stopped scene');
    await page.locator('[data-theme="day"]').click();
    await page.mouse.move(3, 3);
    await label(4).click();
    await page.mouse.move(2, 2);
    await selected(4);
    await shot(page, 'day');
    await page.reload();
    await page.waitForSelector('#stage.ready');
    assert.equal(await page.locator('html').getAttribute('data-mode'), 'day');
    await selected(4);

    await label(4).focus();
    await page.keyboard.press('End');
    await selected(7);
    assert.ok(await page.isDisabled('#next'));
    assert.match(await read('pending'), /第三–六幕/);
    await page.keyboard.press('ArrowLeft');
    await selected(6);
    await page.locator('#acts button').nth(10).click();
    assert.equal(await read('actId'), '508772');
    await page.click('#later');
    assert.equal(await read('actId'), '508783');
    assert.match(await page.getAttribute('#readAct', 'href'), /act\.html\?id=508783$/);
    assert.equal(await read('actChapter'), '空月之歌 · 第十幕');
    await page.click('#later');
    assert.equal(await read('actId'), '509511');
    await page.click('#later');
    assert.ok(await page.isDisabled('#later'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#journal[data-chapter="snezhnaya"]');
    await selected(7);
    await label(7).focus();
    await page.keyboard.press('Home');
    await selected(0);
    await page.locator('#acts button').first().click();
    assert.ok(await page.isDisabled('#earlier'));
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.waitForSelector('#stage.flat');
    await label(7).click();
    await selected(7);
    await page.locator('#acts button').first().click();
    await page.click('#readAct');
    await page.waitForSelector('h1');
    assert.equal(await page.textContent('h1'), '无神怜爱的雪国');
    await page.close();

    const mobile = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await mobile.locator('.region').nth(1).tap();
    assert.equal(await mobile.textContent('#name'), '璃月');
    await mobile.locator('#next').tap();
    assert.equal(await mobile.textContent('#name'), '稻妻');
    await settle(mobile);
    await shot(mobile, 'mobile');
    await mobile.locator('#plus').tap();
    await mobile.locator('#reset').tap();
    for (const width of [320, 390, 620, 768, 900, 1024]) {
      await mobile.setViewportSize({ width, height: 844 });
      await settle(mobile);
      const checks = await mobile.evaluate(() => {
        const label = document.querySelector('.region[aria-pressed=true]').getBoundingClientRect();
        const acts = [...document.querySelectorAll('#acts button')];
        return [
          document.documentElement.scrollWidth <= innerWidth,
          label.width > 0 && label.x >= 0 && label.right <= innerWidth,
          acts.every(button => button.scrollWidth <= button.clientWidth + 1)
        ];
      });
      assert.deepEqual(checks, [true, true, true], 'screen ' + width);
    }
    await mobile.close();

    const flat = await open({}, p => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args);
      };
    }));
    assert.equal(await flat.locator('#stage.flat .region:visible').count(), 8);
    await flat.locator('.region').last().click();
    assert.equal(await flat.textContent('#name'), '至冬');
    await flat.close();
    const failed = await open({}, p => p.route('**/chapters.json', route => route.fulfill({ status: 404 })));
    assert.match(await failed.textContent('#status'), /重新加载/);
    await failed.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log('Teyvat 3D browser checks passed with Chromium ' + browser.version() + '.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
