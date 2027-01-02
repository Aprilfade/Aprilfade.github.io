'use strict';
// Serve the repository root on 127.0.0.1:8765, or set SITE_BASE_URL.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const index = require('../search-index.json');
const entrances = [...new Set(index.map(item => item.url).filter(url => /^\/(?:[^/]+\/)?$/.test(url)))];
const base = new URL(process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const url = path => new URL(path, base).href;
const focused = el => document.activeElement === el;

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    for (const width of [1440, 320]) {
      const mobile = width === 320;
      const page = await browser.newPage({
        viewport: { width, height: mobile ? 600 : 900 }, isMobile: mobile, hasTouch: mobile,
        reducedMotion: 'reduce', colorScheme: mobile ? 'dark' : 'light'
      });
      page.setDefaultTimeout(8000);
      const errors = [];
      let loads = 0;
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', req => { if (req.url() === url('/search-index.json')) loads++; });
      await page.route(u => u.origin !== base.origin, route => route.abort());
      const trigger = page.locator('.command-trigger');
      const dialog = page.locator('#command-panel');
      const input = dialog.getByRole('combobox');
      const options = dialog.getByRole('option');
      const selected = dialog.getByRole('option', { selected: true });
      const ready = dialog.locator('[role=listbox][aria-busy=false]');
      const press = key => page.keyboard.press(key);
      async function open(key) {
        if (key) await press(key);
        else await trigger.tap();
        await ready.waitFor();
        assert.ok(await input.evaluate(focused));
        assert.equal(await selected.count(), 1);
        assert.equal(await input.getAttribute('aria-activedescendant'), await selected.getAttribute('id'));
        assert.ok(await dialog.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
            el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth;
        }), page.url());
      }
      for (const path of entrances) {
        const before = loads;
        await page.goto(url(path));
        assert.equal(await trigger.count(), 1, path);
        assert.equal(loads, before, path + ' 提前加载了索引');
        if (!mobile) await trigger.focus();
        await open(mobile ? null : 'Control+k');
        assert.equal(loads, before + 1, path);
        assert.ok(await options.count() >= entrances.length, path);
        await press('Escape');
        assert.ok(await dialog.isHidden());
        assert.ok(await trigger.evaluate(focused), path + ' 关闭后焦点未还原');
      }
      console.log(width + 'px · ' + entrances.length + ' 个入口通过，索引按需读取，打开、关闭和焦点还原正常。');

      await page.goto(url('/'));
      const before = loads;
      await open('/');
      const first = await selected.getAttribute('id');
      await press('ArrowDown');
      assert.equal(await selected.getAttribute('id'), await options.nth(1).getAttribute('id'));
      await press('ArrowUp');
      assert.equal(await selected.getAttribute('id'), first);
      await press('ArrowUp');
      assert.equal(await selected.getAttribute('id'), await options.last().getAttribute('id'));
      assert.ok(await selected.evaluate(el => {
        const r = el.getBoundingClientRect(), box = el.parentElement.getBoundingClientRect();
        return r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
      }));
      await press('ArrowDown');
      assert.equal(await selected.getAttribute('id'), first);
      await press('ArrowDown');
      await press('Enter');
      const mode = mobile ? 'day' : 'night';
      assert.ok(await dialog.isHidden());
      assert.equal(await page.locator('body').getAttribute('data-mode'), mode);
      assert.equal(await page.evaluate(() => localStorage.getItem('teyvat-mode')), mode);
      assert.equal(await page.locator('#modeToggle').getAttribute('aria-pressed'), String(!mobile));
      await open('Meta+k');
      assert.equal(await dialog.getAttribute('data-mode'), mode);
      assert.equal(loads, before + 1);
      await press('/');
      assert.equal(await input.inputValue(), '/');
      await input.fill('没有这条命令<>');
      assert.equal(await options.count(), 0);
      assert.equal(await input.getAttribute('aria-activedescendant'), null);
      await press('ArrowUp');
      await press('Enter');
      assert.ok(await dialog.isVisible());
      await input.dispatchEvent('compositionstart');
      await input.fill('工作台');
      await press('Enter');
      assert.ok(await dialog.isVisible());
      assert.equal(await options.count(), 0);
      await input.dispatchEvent('compositionend');
      assert.match(await selected.innerText(), /研究任务工作台/);
      await press('Enter');
      await page.waitForURL(url('/pcm26/workbench/'));

      await page.goto(url('/pcm26/'));
      const field = page.locator('#search');
      await field.press('/');
      assert.equal(await field.inputValue(), '/');
      assert.ok(await dialog.isHidden());
      await press('Control+k');
      assert.ok(await field.evaluate(focused), '输入中不能抢走焦点');
      await field.blur();
      await open('Control+k');
      await page.keyboard.type('HS');
      assert.match(await selected.innerText(), /HireStaff/);
      await press('Enter');
      await page.waitForURL(url('/pcm26/functions/#fn-HireStaff'));
      await page.locator('#fn-HireStaff').waitFor();
      await press('/');
      assert.ok(await page.locator('#search').evaluate(focused), '函数页保留本地筛选快捷键');
      await page.locator('#search').blur();
      await press('Control+k');
      await page.frameLocator('.site-search-panel iframe').getByRole('searchbox').waitFor();
      await press('Escape');
      await page.locator('dialog.site-search-panel').waitFor({ state: 'detached' });

      await page.goto(url('/ai/'));
      await open('/');
      await input.fill('打开搜索');
      await press('Enter');
      await page.frameLocator('.site-search-panel iframe').getByRole('searchbox').waitFor();
      assert.ok(await dialog.isHidden());
      await press('Escape');
      await page.locator('dialog.site-search-panel').waitFor({ state: 'detached' });
      await open('Control+k');
      await input.fill('微缩图鉴');
      if (mobile) await selected.tap();
      else await press('Enter');
      await page.waitForURL(url('/works/'));

      await page.goto(url('/'));
      await page.locator('[data-project="research"]').click();
      await press('/');
      assert.ok(await dialog.isHidden(), '项目档案打开时不能叠加命令面板');
      await press('Escape');
      await page.locator('#codexModal[aria-hidden=true]').waitFor({ state: 'attached' });
      await open('Control+k');
      await input.fill('打开站内搜索');
      await press('Enter');
      await page.waitForURL(url('/search.html'));
      // Let the search page finish its own request before intercepting the next one.
      await page.locator('#results a').first().waitFor();
      console.log(width + 'px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。');

      await page.goto(url('/ai/'));
      await page.route('**/search-index.json', route => route.fulfill({ status: 503 }), { times: 1 });
      await press('/');
      const retry = dialog.getByRole('button', { name: '重试' });
      await retry.waitFor();
      await input.fill('主题');
      assert.match(await selected.innerText(), /主题/);
      let resume;
      const gate = new Promise(resolve => { resume = resolve; });
      await page.route('**/search-index.json', async route => {
        await gate;
        await route.fulfill({ json: [...index, { site: 'test', title: '新工具 <b>示例</b>',
          keywords: 'newwidget', summary: '', url: '/ai/#tools' }] });
      }, { times: 1 });
      try {
        await retry.click();
        await input.fill('newwidget');
        assert.equal(await dialog.locator('[role=listbox]').getAttribute('aria-busy'), 'true');
      } finally { resume(); }
      await ready.waitFor();
      assert.match(await selected.innerText(), /新工具 <b>示例<\/b>/);
      assert.equal(await selected.locator('b').count(), 0);
      await press('Enter');
      await page.waitForURL(url('/ai/#tools'));
      assert.ok(await dialog.isHidden());
      assert.deepEqual(errors, []);
      console.log(width + 'px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
