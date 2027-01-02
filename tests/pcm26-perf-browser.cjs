'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('/pcm26/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');

async function checkActivity(page) {
  const [first, second] = require('../pcm26/data/research-tasks.json').tasks;
  const events = Array.from({ length: 100 }, (_, i) => ({
    taskId: first.id, type: i % 3 ? 'field' : 'status', key: i % 2 && i % 3 ? 'owner' : 'status',
    from: '', to: i % 2 && i % 3 ? '<sample-' + i + '>' : 'in_progress', at: '2025-01-01T12:00:00Z'
  }));
  events.push({ ...events[1], taskId: second.id, to: 'other' });
  await page.addInitScript(events => localStorage.setItem('pcm26-research-task-activity-v1', JSON.stringify(events)), events);
  await page.goto(new URL('workbench/', base).href);
  const panel = page.locator('#' + first.id + ' .activity');
  const summary = panel.locator('summary');
  await summary.waitFor();
  const rows = panel.locator('li');
  const initial = await rows.count();
  assert.equal(initial, 0, 'long histories should wait for expansion');
  for (const [filter, count] of [['all', 100], ['status', 67], ['field', 33]]) {
    if (filter !== 'all') await page.selectOption('#historyFilter', filter);
    assert.ok((await summary.textContent()).includes(String(count)));
    await summary.press('Enter');
    await rows.last().waitFor({ state: 'visible' });
    assert.equal(await rows.count(), count);
    if (filter === 'field') assert.match(await rows.first().textContent(), /<sample-1>/);
    assert.doesNotMatch(await panel.innerText(), /other/);
    await summary.click();
    await summary.press('Space');
    assert.equal(await rows.count(), count);
  }
  assert.equal(await page.locator('#' + second.id + ' .activity li').count(), 1);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pcm26-research-task-activity-v1')).length), 101);
  console.log('activity initial=' + initial + ' opened=100 status=67 field=33; keyboard, reopen and task isolation passed');
}

async function checkHistory(page) {
  await page.goto(new URL('history/', base).href);
  await page.locator('.revision').first().waitFor();
  const measurements = await page.evaluate(async () => {
    const out = document.querySelector('#historyRecords');
    const search = document.querySelector('#historySearch');
    const frame = () => new Promise(requestAnimationFrame);
    const samples = [];
    for (let i = 0; i < 9; i++) {
      await frame();
      const start = performance.now();
      let writes = 0;
      const observer = new MutationObserver(records => { writes += records.length; });
      observer.observe(out, { childList: true });
      for (const value of ['p', 'ph', 'pha', 'phas', 'phase', 'phase 2', 'phase', 'ph', 'p', '']) {
        search.value = value;
        search.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await frame();
      await frame();
      samples.push({ writes, ms: performance.now() - start });
      observer.disconnect();
    }
    return samples;
  });
  const burst = measurements.map(x => x.ms).sort((a, b) => a - b)[4];
  console.log('history burst through two frames=' + burst.toFixed(1) + 'ms writes=' + measurements[0].writes);
  assert.ok(measurements.every(x => x.writes === 1), 'one list replacement per burst');
  await page.fill('#historySearch', 'no-such-record-000');
  await page.locator('#historyRecords .empty').waitFor();
  await page.fill('#historySearch', 'phase');
  await page.selectOption('#historySort', 'title');
  await page.locator('#historyRecords .revision').first().waitFor();
  const actual = await page.locator('details.record').evaluateAll(rows => rows.map(r => r.id));
  const expected = require('../pcm26/data/research-history.json').records
    .filter(r => [r.title, r.record, ...r.commits.map(c => c.message)].join(' ').toLowerCase().includes('phase'))
    .sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans')).map(r => 'record-' + r.record);
  assert.deepEqual(actual, expected);
  assert.equal(await page.locator('details.record[open]').count(), 1);
  console.log('history empty, search, sort and first disclosure passed');
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    for (const check of [checkActivity, checkHistory]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await check(page);
      assert.deepEqual(errors, []);
      await page.context().close();
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
