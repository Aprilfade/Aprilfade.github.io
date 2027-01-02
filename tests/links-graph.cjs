'use strict';

// Run from the site root. Chrome parses the HTML as inert documents, offline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const scratch = fs.mkdtempSync(path.resolve('.links-qa-'));
process.env.TEMP = process.env.TMP = process.env.TMPDIR = scratch;
const { chromium } = require('playwright');

function sources(dir = '.') {
  const result = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (/^[._]|^playwright[_-]|^(node_modules|vendor|tests|scripts|artifacts|shots|coverage|test-results|tmp|temp|dist|build)$/.test(e.name)) continue;
    const name = path.posix.join(dir, e.name);
    if (e.isDirectory()) result.push(...sources(name));
    if (e.isFile() && /\.html?$/i.test(name) && name !== 'links-graph.html') {
      result.push(['/' + name, fs.readFileSync(name, 'utf8')]);
    }
  }
  return result;
}

// Independent reference for the site's directory and .html links.
function reference(files) {
  const route = name => name.replace(/\/index\.html$/, '/');
  const pages = files.map(([name]) => route(name)).sort();
  const incoming = new Set(), counts = new Map();
  let anchors = 0, references = 0, brokenLinks = 0;
  for (const [file, html] of files) {
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const from = route(file);
    const origin = 'https://aprilfade.github.io';
    const base = new URL(dom.querySelector('base[href]')?.getAttribute('href') || file, origin + file);
    for (const a of dom.querySelectorAll('a[href],area[href]')) {
      anchors++;
      const url = new URL(a.getAttribute('href'), base);
      if (url.origin !== origin || !/\.html?$|\/$/i.test(url.pathname)) continue;
      const to = route(url.pathname);
      if (to === from || to === '/links-graph.html') continue;
      const key = from + ' -> ' + to;
      if (!pages.includes(to) && !counts.has(key)) brokenLinks++;
      counts.set(key, (counts.get(key) || 0) + 1);
      incoming.add(to);
      references++;
    }
  }
  const orphans = pages.filter(p => !incoming.has(p)).length;
  return { pages, anchors, references, links: [...counts].sort(),
    summary: { pages: pages.length, edges: counts.size, brokenLinks, orphans } };
}

async function verify(page, expected) {
  const { build, render } = require('../scripts/build-links-graph.cjs');
  const graph = JSON.parse(fs.readFileSync('links-graph.json', 'utf8'));
  assert.deepEqual(build(), graph);
  assert.equal(render(graph), fs.readFileSync('links-graph.html', 'utf8'));
  assert.deepEqual(graph.summary, expected.summary);
  assert.deepEqual(graph.nodes.filter(n => !n.missing).map(n => n.id).sort(), expected.pages);
  assert.deepEqual(graph.edges.map(e => [e.source + ' -> ' + e.target, e.count]).sort(), expected.links);
  for (const node of graph.nodes) {
    assert.equal(node.inDegree, graph.edges.filter(e => e.target === node.id).length);
    assert.equal(node.outDegree, graph.edges.filter(e => e.source === node.id).length);
    assert.equal(node.orphan, !node.missing && !node.inDegree);
  }
  console.log('All paths, edges, reference counts, degrees and orphan flags match.');

  const file = path.resolve('links-graph.html');
  await page.goto(pathToFileURL(file).href);
  const one = selector => page.locator(selector);
  for (const [width, height] of [[1440,890],[1024,700],[390,844],[320,640]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(() => document.querySelector('.core[r]'));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const layout = await page.evaluate(() => {
      const circles = [...document.querySelectorAll('.core')].map(el => el.getBoundingClientRect());
      const map = document.getElementById('map').getBoundingClientRect();
      const overlap = circles.some(a => circles.some(b => a !== b &&
        Math.hypot(a.x-b.x+(a.width-b.width)/2,a.y-b.y+(a.height-b.height)/2)<(a.width+b.width)/2));
      return [document.documentElement.scrollWidth > innerWidth, overlap,
        circles.every(c => c.width > 0 && c.left >= map.left && c.right <= map.right && c.top >= map.top && c.bottom <= map.bottom)];
    });
    assert.deepEqual(layout,[false,false,true], 'Layout at ' + width);
  }
  assert.equal(await one('.vertex').count(), graph.nodes.length);
  assert.equal(await one('.edge').count(), graph.edges.length);
  assert.equal(await one('.row').count(), graph.summary.pages);
  console.log('file:// SVG at 1440, 1024, 390 and 320 px: all nodes in bounds, no overlaps or horizontal overflow.');

  await page.setViewportSize({width:1440,height:890});
  await one('#search').fill('/pcm26/graph/');
  assert.equal(await one('.row').count(),1);
  await one('.row').click();
  const target = graph.nodes.find(n => n.id === '/pcm26/graph/');
  assert.equal(await one('#path').innerText(),target.id);
  assert.equal(await one('.row').count(),target.inDegree);
  await one('#outgoing').click();
  assert.equal(await one('.row').count(),target.outDegree);
  await one('#back').click();
  await one('#search').clear();
  await one('#outDegree').click();
  assert.equal(Number(await one('.row b:last-child').first().innerText()),Math.max(...graph.nodes.map(n => n.outDegree)));
  await one('.core').first().click();
  assert.equal(await one('#path').innerText(),'/');
  assert.ok(await one('.edge[marker-end]').count() > 0);
  await page.keyboard.press('Escape');
  await one('#plus').click();
  assert.equal(await one('#scale').innerText(),'125%');
  await one('#fit').click();
  assert.equal(await one('#scale').innerText(),'100%');
  await one('#labels').click();
  assert.equal(await one('.vertex text:visible').count(),0);
  const [download] = await Promise.all([page.waitForEvent('download'),one('#export').click()]);
  assert.equal(download.suggestedFilename(),'links-graph.json');
  assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync('links-graph.json'));
  console.log('Search, sort, selection, directions, zoom, labels and byte-identical JSON export passed.');

  const dir = path.join(scratch,'sample');
  fs.mkdirSync(path.join(dir,'guide'),{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'), [
    '<title>&lt;/script&gt;</title><base href="/guide/">',
    '<a href="./"><a HREF="index.html?x=1#part"><area href=/guide>',
    '<a href="https://aprilfade.github.io/guide/"><a href="../lost.html"><a href="/lost.html#again">',
    '<a href="//example.org/"><a href="mailto:"><a href="/icon.png"><a href="/links-graph.html">',
    '<!--<a href="bad/">--><script>"<a href=bad/>"</script><template><a href="bad/"></template>'
  ].join(''));
  fs.writeFileSync(path.join(dir,'guide','index.html'),'<a href=../><a href="../lost.html">');
  fs.writeFileSync(path.join(dir,'solo.htm'),'<a href="#local"><a href="/solo.htm">');
  const sample = build(dir);
  assert.deepEqual(sample.summary,{pages:3, edges:4, brokenLinks:2, orphans:1});
  assert.deepEqual(sample.edges.map(e => e.count),[4,2,1,1]);
  assert.equal(sample.nodes.find(n => n.orphan).id,'/solo.htm');
  assert.equal(sample.nodes.find(n => n.missing).id,'/lost.html');
  const standalone = path.join(dir,'links-graph.html');
  fs.writeFileSync(standalone,render(sample));
  assert.deepEqual(build(dir),sample);
  await page.goto(pathToFileURL(standalone).href);
  await one('.core[r]').first().waitFor();
  assert.equal(await one('.problem .core[fill="#d72f46"]').count(),2);
  assert.equal(await one('.broken[stroke="#d72f46"]').count(),2);
  await one('#issues').click();
  assert.equal(await one('.row .issue').count(),2);
  await one('.row').filter({hasText:'lost.html'}).click();
  assert.equal(await one('.row').count(),2);
  console.log('Fixture: 2 red broken edges, 1 red missing target, 1 red orphan, both sources listed.');
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.MATRIX_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(6000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.name));
    page.on('console', msg => { if (msg.type() === 'error') errors.push('console.error'); });
    page.on('request', r => { if (!r.url().startsWith('file:')) requests.push(r.resourceType()); });
    const expected = await page.evaluate(reference, sources());
    console.log(JSON.stringify({ anchors: expected.anchors, references: expected.references, ...expected.summary }));
    if (!process.argv.includes('--baseline')) await verify(page, expected);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('Chrome offline: 0 browser errors, 0 non-file requests.');
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error.message.split('\n')[0].replace(/[A-Z]:\\.*/i, '[path]'));
  process.exitCode = 1;
}).finally(() => {
  if (path.dirname(scratch) === process.cwd() && path.basename(scratch).startsWith('.links-qa-')) {
    fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 4 });
  }
});
