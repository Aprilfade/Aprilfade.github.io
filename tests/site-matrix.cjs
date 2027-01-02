'use strict';

// Run with node tests/site-matrix.cjs. Set MATRIX_CHANNEL=chrome to use local Chrome.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const widths = [360, 390, 768, 1024, 1440, 1920];
const themes = ['light', 'dark'];
const minContrast = 3; // Coarse legibility check, not an AA conformance test.

function discover() {
  const pages = ['/', '/search.html', '/sitemap.html'];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    if (!fs.existsSync(path.join(root, entry.name, 'index.html'))) continue;
    const portal = '/' + encodeURIComponent(entry.name) + '/';
    pages.push(portal);
    if (fs.existsSync(path.join(root, entry.name, 'search/index.html'))) pages.push(portal + 'search/');
  }
  return pages;
}

const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4',
};

function serve(req, res) {
  let file;
  try {
    file = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return res.writeHead(400).end();
  }
  if (file.endsWith('/')) file += 'index.html';
  if (file === '/favicon.ico' && !fs.existsSync(path.join(root, 'favicon.ico'))) file = '/favicon.png';
  const type = types[path.extname(file).toLowerCase()];
  if (!type || /[\\:\0]/.test(file) || file.split('/').some(part => part.startsWith('.'))) {
    return res.writeHead(404).end();
  }
  fs.readFile(path.join(root, file), (error, body) => {
    if (error) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': type }).end(body);
  });
}

// New portals automatically get the shared landmark checks.
const landmarks = {
  '/': ['#modeToggle', '#archive .archive-card'],
  '/search.html': ['#q', '#results a'],
  '/sitemap.html': ['main section a'],
  '/ai/': ['#tools article'],
  '/bililive/': ['.preview', '#features article'],
  '/changelog/': ['#dated article'],
  '/ds-proxy/': ['#demo', '#features article'],
  '/exesystem/': ['#features .topic', '#features figure'],
  '/pcm26/': ['#search', '#records article', '#globalSearch', '#globalSort'],
  '/pcm26/search/': ['#query', '#results a'],
  '/qqbot/': ['#preview', '#features article'],
  '/releases/': ['#catalog article'],
  '/teyvat/': ['#content .stop'],
  '/works/': ['#stage', 'main article:not([hidden]) h2'],
};

// Runs in the page. Composite transparent text and surfaces in paint order.
function audit({ route, width, theme, selectors, minContrast }) {
  const errors = [];
  const html = document.documentElement;
  const dark = theme === 'dark';
  if (innerWidth !== width || !matchMedia('(prefers-color-scheme: ' + theme + ')').matches) {
    errors.push('viewport or color scheme mismatch');
  }
  if (route === '/' && document.body.dataset.mode !== (dark ? 'night' : 'day')) {
    errors.push('unexpected homepage mode ' + document.body.dataset.mode);
  }
  const label = el => el.localName + (el.id ? '#' + el.id : [...el.classList].map(c => '.' + c).join(''));
  const scrollWidth = Math.max(html.scrollWidth, document.body.scrollWidth);
  if (scrollWidth > html.clientWidth) {
    const edge = [...document.body.querySelectorAll('*')].find(el => el.getBoundingClientRect().right >= scrollWidth - 1);
    errors.push('overflow ' + scrollWidth + 'px > ' + html.clientWidth + 'px' + (edge ? ' near ' + label(edge) : ''));
  }
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    [...el.getClientRects()].some(r => r.width && r.height && r.right > 0 && r.left < innerWidth);
  for (const selector of ['main', 'h1', 'header, nav', ...selectors]) {
    if (![...document.querySelectorAll(selector)].some(visible)) errors.push('missing or hidden ' + selector);
  }
  if (!dark) return { errors, checked: 0 };

  // Canvas also converts computed color(srgb ...) and oklab(...) to RGBA.
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colors = new Map();
  function rgba(css) {
    if (!colors.has(css)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      colors.set(css, Array.from(ctx.getImageData(0, 0, 1, 1).data, v => v / 255));
    }
    return colors.get(css);
  }
  function blend(front, back, opacity = 1) {
    const alpha = front[3] * opacity;
    return back.map((value, i) => i === 3 ? 1 : front[i] * alpha + value * (1 - alpha));
  }
  function luminance(rgb) {
    const [r, g, b] = rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const surfaces = new Map();
  function surface(el) {
    if (!el) return { bg: rgba(getComputedStyle(html).colorScheme === 'dark' ? '#121212' : '#fff'), opacity: 1 };
    if (!surfaces.has(el)) {
      const parent = surface(el.parentElement);
      const style = getComputedStyle(el);
      const opacity = parent.opacity * Number(style.opacity);
      let bg = blend(rgba(style.backgroundColor), parent.bg, opacity);
      // Approximate gradients using their first computed stop over the base color.
      const stop = style.backgroundImage.match(/gradient\([^)]*?(rgba?\([^)]+\))/);
      if (stop) bg = blend(rgba(stop[1]), bg, opacity);
      surfaces.set(el, { bg, opacity });
    }
    return surfaces.get(el);
  }

  let checked = 0;
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const el = node.parentElement;
    if (!node.data.trim() || seen.has(el) || !visible(el)) continue;
    // Skip decorative glyphs marked as hidden, but still check words and numbers.
    if (el.closest('[aria-hidden="true"]') && !/[\p{L}\p{N}]/u.test(node.data)) continue;
    seen.add(el);
    const { bg, opacity } = surface(el);
    const color = getComputedStyle(el).color;
    const a = luminance(blend(rgba(color), bg, opacity));
    const b = luminance(bg);
    const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    checked++;
    if (ratio < minContrast) {
      const background = bg.slice(0, 3).map(v => Math.round(v * 255)).join(',');
      errors.push('contrast ' + ratio.toFixed(2) + ':1 ' + label(el) + ' ' + color + ' on rgb(' + background + ')');
    }
  }
  if (!checked) errors.push('no visible text checked');
  return { errors, checked };
}

async function check(browser, origin, route, width, theme) {
  const errors = new Set();
  const page = await browser.newPage({
    viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  let checked = 0;
  try {
    page.on('console', msg => {
      if (msg.type() === 'error') errors.add('console: ' + msg.text());
    });
    page.on('pageerror', error => errors.add('pageerror: ' + error.message));
    page.on('response', res => {
      if (res.status() >= 400) errors.add('HTTP ' + res.status() + ' ' + new URL(res.url()).pathname);
    });
    await page.route(url => /^https?:$/.test(url.protocol) && url.origin !== origin, route => {
      const request = route.request();
      if (request.resourceType() === 'stylesheet' && new URL(request.url()).hostname === 'fonts.loli.net') {
        return route.fulfill({ contentType: 'text/css', body: '' });
      }
      errors.add('unexpected external ' + request.resourceType());
      return route.abort();
    });
    await page.goto(origin + route, { waitUntil: 'networkidle', timeout: 15000 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const result = await page.evaluate(audit, { route, width, theme, selectors: landmarks[route] || [], minContrast });
    for (const error of result.errors) errors.add(error);
    checked = result.checked;
  } catch (error) {
    errors.add(error.message.split('\n')[0]);
  } finally {
    await page.close();
  }
  for (const error of errors) console.error('FAIL', route, width, theme, error);
  return { failed: errors.size > 0, checked };
}

async function main() {
  const pages = discover();
  const server = http.createServer(serve);
  let browser;
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ channel: process.env.MATRIX_CHANNEL, args: ['--enable-unsafe-swiftshader'] });
    const rows = [];
    let failed = 0;
    let checked = 0;
    for (const route of pages) {
      const row = { page: route };
      for (const width of widths) {
        const results = await Promise.all(themes.map(theme => check(browser, origin, route, width, theme)));
        row[width + 'px'] = results.map(result => result.failed ? 'FAIL' : 'ok').join('/');
        for (const result of results) {
          failed += Number(result.failed);
          checked += result.checked;
        }
      }
      rows.push(row);
    }
    const total = pages.length * widths.length * themes.length;
    console.log('Site matrix (light/dark)');
    console.table(rows);
    console.log('Pages:', pages.length, 'Cases:', total, 'Passed:', total - failed, 'Failed:', failed, 'Dark text checks:', checked);
    if (failed) process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
