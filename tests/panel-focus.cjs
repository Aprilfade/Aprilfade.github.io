'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const index = require('../search-index.json');
const root = path.resolve(__dirname, '..');
const base = new URL(process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const file = pathname => path.join(root, pathname, pathname.endsWith('/') ? 'index.html' : '');
const pages = new Map();
for (const { url } of index) {
  const { pathname } = new URL(url, base);
  if (!pages.has(pathname)) pages.set(pathname, url.split('#')[0]);
}

(async () => {
  const channel = process.env.PLAYWRIGHT_CHANNEL || (fs.existsSync(chromium.executablePath()) ? undefined : 'chrome');
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Without a server, serve the same files directly through Playwright.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (process.env.SITE_BASE_URL) return route.continue();
      const name = file(url.pathname);
      return fs.existsSync(name) ? route.fulfill({ path: name }) : route.fulfill({ status: 404 });
    });
    const visit = url => page.goto(new URL(url, base).href);
    const press = key => page.keyboard.press(key);
    const trigger = page.locator('.command-trigger');
    const command = page.locator('#command-panel');
    const input = command.getByRole('combobox');
    const entry = page.locator('a.site-search-entry');
    const search = page.locator('dialog.site-search-panel');
    const frame = search.frameLocator('iframe');
    const query = frame.getByRole('searchbox');
    const expand = frame.locator('header a');
    const failures = new Map();
    function check(ok, message) {
      if (ok) return;
      if (!failures.has(message)) failures.set(message, []);
      failures.get(message).push(new URL(page.url()).pathname);
    }
    async function focused(locator, step) {
      check(await locator.evaluate(el => document.hasFocus() && document.activeElement === el), step);
    }
    async function modal(dialog, label) {
      check(await dialog.evaluate(el => el.matches(':modal[role="dialog"][aria-modal="true"]') &&
        !!el.getAttribute('aria-label')), label + ' 模态语义');
    }
    async function close(dialog, opener, label) {
      await press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await focused(opener, label + ' Esc 归还焦点');
    }
    async function commandCycle(last) {
      await modal(command, '命令');
      await focused(input, '命令打开聚焦');
      await press('Shift+Tab');
      await focused(last, '命令反向循环');
      await press('Tab');
      await focused(input, '命令正向循环');
      await press('Tab');
      await focused(command.locator('.command-close'), '命令关闭按钮可达');
      await close(command, trigger, '命令');
    }
    async function searchCycle(last) {
      await modal(search, '搜索');
      await focused(query, '搜索打开聚焦');
      await press('Shift+Tab');
      await focused(frame.locator('#panel-close'), '搜索关闭按钮可达');
      await press('Shift+Tab');
      await focused(expand, '搜索展开链接可达');
      await press('Shift+Tab');
      await focused(last, '搜索反向循环');
      await press('Tab');
      await focused(expand, '搜索正向循环');
      await close(search, entry, '搜索');
    }

    let commands = 0, searches = 0;
    for (const [pathname, url] of pages) {
      const html = fs.readFileSync(file(pathname), 'utf8');
      const hasCommand = html.includes('assets/command-palette.js');
      const hasSearch = html.includes('assets/site-search-entry.js');
      if (!hasCommand && !hasSearch) continue;
      await visit(url);
      if (hasCommand) {
        await trigger.press('Enter');
        await command.locator('[aria-busy=false]').waitFor({ state: 'attached' });
        await commandCycle(command.locator('.command-close'));
        commands++;
      }
      if (hasSearch) {
        await entry.press('Enter');
        await frame.locator('#more').waitFor();
        await searchCycle(frame.locator('#more'));
        searches++;
      }
    }
    console.log('逐页检查完成，命令 ' + commands + ' 页，搜索 ' + searches + ' 页。');

    await visit('/');
    await press('Control+k');
    await focused(input, '首页快捷键打开');
    await close(command, trigger, '首页快捷键');
    await page.locator('nav.site-nav a[href$="search.html"]').press('Enter');
    await page.waitForURL(new URL('/search.html', base).href);
    const standalone = page.getByRole('searchbox');
    await page.locator('#more').waitFor();
    await focused(standalone, '独立搜索页打开');
    await press('Shift+Tab');
    await focused(page.locator('header a'), '独立搜索页返回链接可达');
    await press('Control+k');
    await standalone.fill('HireStaff');
    await press('Escape');
    assert.equal(await standalone.inputValue(), '');
    assert.equal(await page.locator('dialog[open], [aria-modal=true]').count(), 0);

    await visit('/pcm26/');
    await press('/');
    await input.press('Enter');
    await frame.locator('#more').waitFor();
    await focused(query, '命令转搜索');
    await query.fill('zz-no-such-panel-focus-item');
    await searchCycle(frame.locator('#reset'));

    await visit('/pcm26/functions/');
    await press('Control+k');
    await frame.locator('#more').waitFor();
    await close(search, entry, '搜索快捷键');
    // Hold the stylesheet so the parser cannot run the end-of-body script yet.
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/assets/site-search.css', async route => {
      await pending;
      await route.fallback();
    }, { times: 1 });
    try {
      await entry.press('Enter');
      await frame.locator('#q').waitFor({ state: 'attached' });
      await close(search, entry, '搜索页解析中');
    } finally { release(); }
    // The iframe must be usable even before the module installs its search handlers.
    await page.route('**/assets/site-search.js', route => route.abort(), { times: 1 });
    await entry.press('Enter');
    await query.waitFor();
    await searchCycle(query);
    console.log('已检查解析中按 Esc、重复打开及搜索模块不可用时的键盘操作。');

    await visit('/ai/');
    await page.route('**/search-index.json', route => route.fulfill({ status: 503 }));
    await trigger.click();
    const retry = command.locator('.command-info button');
    await retry.waitFor();
    await commandCycle(retry);
    await entry.click();
    await frame.locator('#retry').waitFor();
    await searchCycle(frame.locator('#retry'));
    console.log('已检查快捷键、独立搜索页、命令转搜索、空结果及索引失败。');
    for (const [step, paths] of failures) {
      console.error(step + ' 失败 ' + paths.length + ' 次，首例 ' + paths[0]);
    }
    assert.deepEqual(errors, []);
    assert.equal(failures.size, 0, '面板焦点检查未通过');
    console.log('面板焦点检查通过。');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
