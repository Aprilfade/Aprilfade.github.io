'use strict';
// Run with SITE_BASE_URL and WORKS_BROWSER as for browser.cjs.
const { chromium } = require('playwright');
const url = new URL('works/', process.env.SITE_BASE_URL || 'http://127.0.0.1:8765/');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.WORKS_BROWSER || undefined, args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const cdp = await page.context().newCDPSession(page);
    await page.route(u => u.origin !== url.origin, route => route.abort());
    let files = 0;
    page.on('request', r => { if (r.url().endsWith('.glb')) files++; });
    await page.addInitScript(() => {
      // Count live GL buffers without retaining the buffers or synchronizing the GPU.
      window.liveBuffers = 0;
      const gl = WebGL2RenderingContext.prototype;
      for (const name of ['createBuffer', 'deleteBuffer']) {
        const fn = gl[name];
        gl[name] = function (...args) {
          const result = fn.apply(this, args);
          if (name === 'createBuffer' ? result : args[0]) window.liveBuffers += name === 'createBuffer' ? 1 : -1;
          return result;
        };
      }
    });
    await page.goto(url.href);
    console.log('work ready_ms heap_MiB backing_MiB GL_buffers GLB_requests');
    const mib = bytes => (bytes / 1048576).toFixed(2);
    for (const key of Array(4).fill(['windrest', 'blossom', 'strada']).flat()) {
      const { ms, buffers } = await page.evaluate(async key => {
        const stage = document.querySelector('#stage');
        const start = performance.now();
        if (stage.dataset.work !== key) document.querySelector('[data-work="' + key + '"]').click();
        while (stage.dataset.work !== key || !stage.classList.contains('ready')) {
          if (performance.now() - start > 20000) throw new Error('Loading timed out: ' + key);
          await new Promise(requestAnimationFrame);
        }
        const ms = Math.round(performance.now() - start);
        await new Promise(requestAnimationFrame);
        return { ms, buffers: window.liveBuffers };
      }, key);
      await cdp.send('HeapProfiler.collectGarbage');
      const usage = await cdp.send('Runtime.getHeapUsage');
      console.log(key, key === 'windrest' && files === 1 ? '-' : ms, mib(usage.usedSize),
        mib(usage.backingStorageSize), buffers, files);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
