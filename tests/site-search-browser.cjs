'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const url = path => new URL(path, base).href;
const index = require('../search-index.json');
const sites = [...new Set(index.map(entry => entry.site))];

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(u => u.origin !== base.origin, route => route.abort());
    let loads = 0;
    page.on('request', req => { if (req.url() === url('search-index.json')) loads++; });
    const input = page.getByRole('searchbox');
    const links = page.locator('#results a');
    const panel = page.locator('dialog.site-search-panel');
    const frame = page.frameLocator('.site-search-panel iframe');
    const quick = frame.getByRole('searchbox');
    const focused = node => node === document.activeElement;
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 850 });
      for (const path of ['/pcm26/functions/', '/pcm26/records/staff-hire-fire-flow/', '/pcm26/checkpoint/',
        '/pcm26/mods/', '/pcm26/phases/', '/teyvat/act.html?id=399', '/teyvat/chapters.html',
        '/teyvat/entries.html', '/teyvat/timeline3d.html']) {
        const loaded = loads;
        await page.goto(url(path));
        const entry = page.locator('a[href$="search.html"]');
        assert.equal(await entry.count(), 1, path);
        assert.ok(await entry.evaluate(a => {
          const r = a.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth + 1 && a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }), path);
        assert.equal(loads, loaded);
      }
      for (const path of ['/ai/', '/bililive/', '/ds-proxy/', '/exesystem/', '/pcm26/', '/qqbot/', '/releases/', '/teyvat/', '/']) {
        const loaded = loads;
        await page.goto(url(path));
        const entry = page.locator('nav.site-nav, body > header, .paper > header, header.topbar')
          .locator('a[href$="search.html"]');
        assert.equal(await entry.count(), 1, path);
        assert.ok(await entry.isVisible(), path);
        const box = await entry.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1, path + ' 搜索入口超出视口 ' + width);
        assert.equal(loads, loaded, '只有搜索页才加载索引');
        await entry.click();
        if (path === '/') break;
        await frame.locator('#results a').first().waitFor();
        assert.equal(loads, loaded + 1);
        assert.ok(await quick.evaluate(focused), path);
        assert.ok(await quick.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await quick.fill('hire-staff');
        await quick.press('ArrowDown');
        assert.equal(await frame.locator('a.result:focus strong mark').innerText(), 'HireStaff');
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
        assert.equal(page.url(), url(path));
        assert.ok(await entry.evaluate(focused));
      }
      await page.waitForURL(url('search.html'));
      await links.first().waitFor();
      assert.equal(await page.locator('#filters button').count(), sites.length + 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      for (const key of ['/', 'Control+k', 'Meta+k']) {
        await links.first().focus();
        await page.keyboard.press(key);
        assert.ok(await input.evaluate(focused), key);
      }
      await input.press('/');
      assert.equal(await input.inputValue(), '/');
      await input.press('Escape');
      assert.equal(await input.inputValue(), '');
      for (const site of sites) {
        const button = page.locator('#filters button[value="' + site + '"]');
        await button.click();
        const count = index.filter(item => item.site === site).length;
        assert.equal(Number(await button.locator('small').innerText()), count);
        assert.equal(await links.count(), Math.min(count, 20));
        assert.equal(new URL(page.url()).searchParams.get('site'), site);
      }
      await page.locator('#filters button[value=""]').click();
      await page.locator('#more').click();
      assert.equal(await links.count(), 40);
      await input.focus();
      await input.dispatchEvent('compositionstart');
      await input.fill('中文输入中');
      await input.press('ArrowDown');
      assert.ok(await input.evaluate(node => document.activeElement === node));
      assert.equal(await links.count(), 40);
      await input.dispatchEvent('compositionend');
      assert.equal(await links.count(), 0);
      await input.fill('HireStaff');
      assert.equal(await links.first().getAttribute('href'), '/pcm26/functions/#fn-HireStaff');
      assert.equal(await links.first().locator('strong mark').innerText(), 'HireStaff');
      await page.locator('#filters button[value="teyvat"]').click();
      assert.equal(await links.count(), 0);
      assert.ok(await page.locator('#empty').isVisible());
      await page.locator('#reset').click();
      assert.equal(await input.inputValue(), 'HireStaff');
      assert.equal(await links.first().getAttribute('href'), '/pcm26/functions/#fn-HireStaff');
      assert.equal(new URL(page.url()).searchParams.has('site'), false);
      await page.locator('#filters button[value="teyvat"]').click();
      await input.fill('巴巴托斯');
      assert.equal(await links.first().locator('p mark').first().innerText(), '巴巴托斯');
      assert.equal(new URL(page.url()).searchParams.get('site'), 'teyvat');
      await page.reload();
      await links.first().waitFor();
      assert.equal(await input.inputValue(), '巴巴托斯');
      assert.equal(await page.locator('#filters [aria-pressed=true]').getAttribute('value'), 'teyvat');
      await input.fill('蒙德');
      assert.ok(await links.evaluateAll(rows => rows.every(row => row.pathname.startsWith('/teyvat/'))));
      await input.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert.ok(await links.nth(1).evaluate(a => document.activeElement === a));
      await page.keyboard.press('ArrowUp');
      assert.ok(await links.first().evaluate(a => document.activeElement === a));
      await page.keyboard.press('Escape');
      assert.ok(await input.evaluate(node => document.activeElement === node));
      await input.fill('捕风的异乡人');
      await input.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForURL(url('teyvat/act.html?id=399'));
      await page.getByText('捕风的异乡人', { exact: true }).first().waitFor();
      await page.goBack();
      await links.first().waitFor();
      assert.equal(await input.inputValue(), '捕风的异乡人');
      await page.locator('#clear').click();
      assert.equal(await input.inputValue(), '');
      await input.fill('<img src=x onerror=alert(1)>[.*');
      assert.equal(await page.locator('#results img').count(), 0);
      assert.ok(await page.locator('#empty').isVisible());
      await page.locator('#filters button[value=""]').click();
      await input.fill('０ｘ８０１ firstname');
      assert.equal(await links.first().getAttribute('href'), '/pcm26/fields/#field-0x801');
      await input.press('Enter');
      await page.waitForURL(url('pcm26/fields/#field-0x801'));
      await page.goto(url('ai/'));
      await page.keyboard.press('/');
      await page.locator('#command-panel input:focus').press('Enter');
      await frame.locator('#results a').first().waitFor();
      await quick.fill('温迪');
      await frame.locator('#filters button[value="teyvat"]').click();
      await frame.locator('header a').click();
      await page.waitForURL(url('search.html?q=' + encodeURIComponent('温迪') + '&site=teyvat'));
      await page.goto(url('ai/'));
      await page.keyboard.press('Control+k');
      await page.locator('#command-panel input:focus').press('Enter');
      await frame.locator('#results a').first().waitFor();
      await quick.fill('HS');
      await quick.press('Enter');
      await page.waitForURL(url('pcm26/functions/#fn-HireStaff'));
      await page.locator('.site-search-entry').click();
      await frame.locator('#results a').first().waitFor();
      await quick.fill('FireStaff');
      await quick.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForURL(url('pcm26/functions/#fn-FireStaff'));
      await panel.waitFor({ state: 'detached' });
      await page.locator('#fn-FireStaff').waitFor();
    }
    await page.goto(url('search.html?q=HireStaff&site=unknown'));
    await links.first().waitFor();
    assert.equal(await links.first().getAttribute('href'), '/pcm26/functions/#fn-HireStaff');
    assert.equal(new URL(page.url()).searchParams.has('site'), false);
    await page.route('**/search-index.json', route => route.fulfill({ status: 503 }), { times: 1 });
    await page.goto(url('search.html'));
    await page.getByText('搜索索引加载失败', { exact: false }).waitFor();
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/search-index.json', async route => { await pending; await route.continue(); }, { times: 1 });
    await page.locator('#retry').click();
    try {
      assert.ok(await page.locator('#loading').isVisible());
      assert.equal(await page.locator('#results').getAttribute('aria-busy'), 'true');
      await input.fill('HireStaff');
      assert.equal(await page.locator('#empty').isVisible(), false);
    } finally { release(); }
    await links.first().waitFor();
    assert.equal(await links.first().getAttribute('href'), '/pcm26/functions/#fn-HireStaff');
    assert.equal(await page.locator('#results').getAttribute('aria-busy'), 'false');
    assert.equal(await page.locator('#loading').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('全站搜索交互通过，覆盖手机、桌面、子站面板、' + sites.length + ' 个范围、键盘、直达链接、空结果、延迟加载和失败重试。');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
