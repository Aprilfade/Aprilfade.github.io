'use strict';
// Serve the repository on loopback as for browser-smoke.cjs. Optional PLAYWRIGHT_CHANNEL=chrome.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL('/pcm26/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use a local server');
const cases = {
  review: ['review', '#items .item', '#search'],
  search: ['search', '#results .result', '#query'],
  history: ['history', '#historyRecords .revision', '#historySearch'],
  fields: ['fields', '#fieldFunctionLinks a'],
  record: ['records/staff-hire-fire-flow', '.evidence-panel-card'],
  workbench: ['workbench', '#tasks .task', '#search'],
  activity: ['workbench', '#tasks .task', '#search']
};
const runs = 3;
const frames = 90;
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = n => Math.round(n * 10) / 10;

async function heapKiB(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1024;
}

// Start the clock at navigation, before the asynchronous indexes arrive.
function observe({ selector, events }) {
  if (events) localStorage.setItem('pcm26-research-task-activity-v1', JSON.stringify(events));
  const observer = new MutationObserver(() => {
    if (!document.querySelector(selector)) return;
    observer.disconnect();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.pcmReady = performance.now();
    }));
  });
  observer.observe(document, { childList: true, subtree: true });
}

async function scrollSample(count) {
  const frame = () => new Promise(requestAnimationFrame);
  const distance = document.documentElement.scrollHeight - innerHeight;
  if (distance <= 0) throw Error('Page did not scroll');
  const intervals = [];
  let last = await frame();
  let peak = 0;
  for (let i = 1; i <= count; i++) {
    scrollTo({ top: distance * (1 - Math.abs(2 * i / count - 1)), behavior: 'instant' });
    const now = await frame();
    intervals.push(now - last);
    peak = Math.max(peak, scrollY);
    last = now;
  }
  if (peak < distance * 0.95 || scrollY !== 0) throw Error('Incomplete scroll');
  return intervals;
}

async function measure(browser, name, events) {
  const [path, selector, input] = cases[name];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
  try {
    const cdp = await page.context().newCDPSession(page);
    const blank = await heapKiB(cdp);
    await page.addInitScript(observe, { selector, events: name === 'activity' ? events : null });
    const response = await page.goto(new URL(path + '/', base).href);
    assert.ok(response.ok());
    await page.waitForFunction(() => window.pcmReady && performance.getEntriesByName('first-contentful-paint').length);
    const row = await page.evaluate(() => {
      const walker = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
      let nodes = 1;
      while (walker.nextNode()) nodes++;
      return {
        fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime,
        ready: window.pcmReady, height: document.documentElement.scrollHeight,
        nodes, elements: document.getElementsByTagName('*').length
      };
    });
    const loaded = await heapKiB(cdp);
    row.loadKiB = loaded - blank;
    const intervals = await page.evaluate(scrollSample, frames);
    row.fps = 1000 * frames / intervals.reduce((a, b) => a + b);
    row.p95 = intervals.sort((a, b) => a - b)[Math.ceil(frames * 0.95) - 1];
    row.slow = intervals.filter(ms => ms > 25).length;
    row.scrollKiB = await heapKiB(cdp) - loaded;
    // Synchronous filter work in a fixed burst, separate from the scroll and heap samples.
    if (input) row.filter = await page.evaluate(selector => {
      const el = document.querySelector(selector);
      const start = performance.now();
      for (const value of ['p', 'ph', 'pha', 'phas', 'phase', 'phase 2', 'phase', 'ph', 'p', '']) {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return performance.now() - start;
    }, input);
    assert.deepEqual(errors, []);
    return row;
  } finally {
    await page.context().close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const tasks = require('../pcm26/data/research-tasks.json').tasks;
    const events = tasks.flatMap(({ id }, t) => Array.from({ length: 100 }, (_, i) => ({
      id: 'perf-' + t + '-' + i, taskId: id, type: 'field', key: i % 2 ? 'owner' : 'status',
      from: '', to: i % 2 ? 'fixture' : 'in_progress', at: new Date(Date.UTC(2025, 0, 1, 0, 100 - i)).toISOString()
    })));
    console.log('Chrome ' + browser.version() + ' 1440x900 runs=' + runs + ' frames=' + frames + ' events=' + events.length);
    const names = process.env.PCM26_PAGES ? process.env.PCM26_PAGES.split(',') : Object.keys(cases);
    const samples = new Map(names.map(name => [name, []]));
    for (let i = 0; i < runs; i++) {
      for (const name of names) samples.get(name).push(await measure(browser, name, events));
    }
    console.log('page fcp ready height nodes elements loadKiB fps p95 slow scrollKiB filter');
    for (const [name, rows] of samples) {
      const values = Object.keys(rows[0]).map(key => round(median(rows.map(row => row[key]))));
      console.log(name, ...values);
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
