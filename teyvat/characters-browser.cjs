'use strict';
// Serve the site root on port 8765 or set SITE_BASE_URL, as in tests/teyvat-browser.cjs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { people, tasks } = require('./characters.json');
const { acts } = require('./data/catalog.json');
const base = new URL('teyvat/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
const url = file => new URL(file, base).href;
const widths = [320, 365, 371, 390, 540, 610, 760, 761, 800, 801, 1001, 1161, 1440];

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()); });
    page.on('request', r => {
      const u = new URL(r.url());
      if (u.origin !== base.origin) errors.push(u.origin);
      if (u.pathname.endsWith('.json')) requests.push(u.pathname.split('/').pop());
    });
    async function layout() {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 844 });
        if (await page.locator('#roster').count()) {
          await page.waitForSelector(width <= 800 ? '#drawer #roster' : '.layout > #roster', { state: 'attached' });
        }
        const bad = await page.evaluate(() => {
          const elements = document.querySelectorAll('header a, header h1, .name, .traits, .task, .peer, #cast, .paper, .source, .person');
          const clipped = [...elements].filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1);
          if (document.documentElement.scrollWidth > innerWidth) clipped.push(document.documentElement);
          return clipped.map(n => n.tagName + '.' + n.className);
        });
        assert.deepEqual(bad, [], page.url() + ' at ' + width);
      }
    }
    await page.goto(url(''));
    await page.waitForSelector('.volume');
    await layout();
    assert.deepEqual(requests, ['catalog.json']);
    requests.length = 0;
    await page.getByRole('link', { name: '角色档案' }).click();
    await page.waitForSelector('.bio');
    await layout();
    assert.equal(await page.locator('.person').count(), people.length);
    assert.equal(await page.textContent('.name h2'), '温迪');
    await page.selectOption('#region', '蒙德城');
    await page.selectOption('#element', '风');
    await page.fill('#query', '吟游诗人');
    assert.equal(await page.getAttribute('.person', 'href'), '#57');
    await page.fill('#query', '没有匹配项');
    await page.click('#reset');
    await page.fill('#query', '旅行者（');
    const travelers = people.filter(p => (p.variant || p.title).startsWith('旅行者（'));
    assert.deepEqual(await page.locator('.person').evaluateAll(list => list.map(a => a.hash.slice(1)).sort()),
      travelers.map(p => p.id).sort());
    await page.fill('#query', '');
    await page.click('#peers .more');
    await page.click('[data-peer="59"]');
    assert.equal(await page.locator('.task').count(), 10);
    await page.click('#clear-peer');
    await page.selectOption('#type', '魔神任务');
    await page.selectOption('#chapter', '序章');
    assert.equal(await page.locator('#tasks a').count(), 3);
    await page.click('.peer-name[href="#59"]');
    await page.getByRole('heading', { name: '琴', exact: true }).waitFor();
    await page.goBack();
    await page.getByRole('heading', { name: '温迪', exact: true }).waitFor();

    await page.setViewportSize({ width: 320, height: 800 });
    await page.click('#choose');
    await page.fill('#query', '风色诗人');
    await page.click('.person[href="#57"]');
    await page.waitForSelector('#drawer', { state: 'hidden' });
    await page.click('#choose');
    await page.fill('#query', '');
    await page.keyboard.press('Escape');

    // Follow all roster fragments without fetching another copy of the JSON.
    const totals = await page.evaluate(async ({ people, tasks, acts }) => {
      let count = 0, links = 0, quotes = 0, related = 0;
      const main = new Set(acts.map(a => a.id));
      const all = selector => [...document.querySelectorAll(selector)];
      for (const p of people) {
        const check = (ok, what) => { if (!ok) throw Error(p.id + ' ' + what); };
        if (location.hash !== '#' + p.id) {
          const changed = new Promise(resolve => addEventListener('hashchange', resolve, { once: true }));
          document.querySelector('.person[href="#' + p.id + '"]').click();
          await changed;
        }
        const label = p.variant ? p.variant + ' · ' + p.element : p.title;
        check(document.querySelector('.name h2').textContent === label, 'name');
        check(document.querySelector('.traits span').textContent === (p.region || '未收录'), 'region');
        check(document.querySelector('dd').textContent === p.identity, 'identity');
        const first = acts.find(a => p.tasks.includes(a.id));
        check(document.querySelector('.source')?.hash === (first && '#act-' + first.id), 'chapter');
        const rows = all('#tasks .task');
        check(rows.length === p.tasks.length, 'task count');
        rows.forEach((row, i) => {
          const id = p.tasks[i];
          check(row.textContent.startsWith(tasks[id].title), 'title');
          check(row.getAttribute('href') === (main.has(id) ? './act.html?id=' + id : null), 'task link');
        });
        count += rows.length;
        links += all('#tasks a').length;
        const peers = all('#peers article');
        const expected = people.filter(q => q !== p &&
          (p.quotes[q.id] || p.related.includes(q.id) || q.tasks.some(id => p.tasks.includes(id))));
        check(peers.length === expected.length, 'peer count');
        for (const peer of peers) {
          const id = peer.querySelector('.peer-name').hash.slice(1);
          const q = expected.find(q => q.id === id);
          check(q && peer.querySelector('blockquote')?.textContent === p.quotes[id], 'voice');
          check(!!peer.querySelector('.peer-entry') === p.related.includes(id), 'related');
          const shared = q.tasks.filter(id => p.tasks.includes(id)).length;
          check(peer.querySelector('.shared')?.textContent === (shared ? '共同任务 ' + shared : undefined), 'shared');
        }
        quotes += all('blockquote').length;
        related += all('.peer-entry').length;
        check(document.documentElement.scrollWidth <= innerWidth, 'mobile overflow');
      }
      return [people.length, count, links, quotes, related];
    }, { people, tasks, acts });
    assert.deepEqual(requests.sort(), ['catalog.json', 'characters.json']);
    console.log('PASS profiles, appearances, story links, voices, related', ...totals);

    for (const a of acts) {
      await page.goto(url('characters.html?act=' + a.id));
      await page.waitForSelector('#cast');
      const ids = await page.locator('#cast div a').evaluateAll(nodes => nodes.map(n => n.hash.slice(1)));
      assert.deepEqual(ids.sort(), people.filter(p => p.tasks.includes(a.id)).map(p => p.id).sort(), a.id);
      assert.equal(await page.getAttribute('#cast > a', 'href'), './act.html?id=' + a.id);
      if (!ids.length) assert.match(await page.textContent('#cast'), /没有匹配/);
    }
    await page.goto(url('characters.html#57'));
    await page.click('.source');
    await page.waitForSelector('#act-399[aria-current]');
    await page.click('#act-399 a:first-child');
    await page.waitForSelector('.prose');
    assert.equal(await page.textContent('h1'), '捕风的异乡人');
    await page.getByRole('link', { name: '角色档案' }).click();
    await page.click('#cast a[href="#57"]');
    await page.waitForSelector('#cast a[href="#57"][aria-current]');
    await layout();
    await page.click('.task[href="./act.html?id=399"]');
    await page.waitForSelector('.prose');
    assert.equal(await page.textContent('h1'), '捕风的异乡人');
    await page.goto(url('characters.html#missing'));
    await page.waitForSelector('#detail .empty a');
    await page.goto(url('characters.html?act=missing'));
    assert.match(await page.textContent('#cast p'), /没有这条任务/);
    await page.route('**/characters.json', route => route.abort(), { times: 1 });
    await page.goto(url('characters.html#59'));
    await page.getByRole('button', { name: '重新加载' }).click();
    await page.waitForSelector('.bio');
    assert.equal(await page.textContent('.name h2'), '琴');
    const fallback = await browser.newPage({ javaScriptEnabled: false });
    await fallback.goto(url('characters.html'));
    assert.equal(await fallback.getAttribute('noscript a', 'href'), './characters.json');
    assert.deepEqual(errors, []);
    console.log('PASS', widths.length, 'widths,', acts.length, 'casts, navigation, filters, shared tasks, retry and no-JS link');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
