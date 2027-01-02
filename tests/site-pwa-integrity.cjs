'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const html = read('index.html');
assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
assert.match(html, /<script src="\.\/assets\/pwa-register\.js" defer>/);
new vm.Script(read('assets/pwa-register.js'), { filename: 'assets/pwa-register.js' });

// 在虚拟子目录内读取 worker 自己的清单，不启动服务器，也不执行网络请求。
const scope = 'https://example.invalid/site/';
const handlers = {};
const self = { registration: { scope }, addEventListener(type, fn) { handlers[type] = fn; } };
const context = vm.createContext({ self, URL });
new vm.Script(read('sw.js'), { filename: 'sw.js' }).runInContext(context);
const shell = vm.runInContext('SHELL', context);
assert.equal(new Set(shell).size, shell.length, '离线清单有重复路径');
let bytes = 0;
for (const file of shell) {
  assert.match(file, /^\.\/(?:assets\/)?[\w-]+\.(?:html|webmanifest|css|js|webp|png)$/, file);
  assert.doesNotMatch(file, /search/i);
  const stat = fs.statSync(path.join(root, file));
  assert.ok(stat.isFile() && stat.size > 0, file);
  bytes += stat.size;
}
const required = ['./index.html', './manifest.webmanifest', './assets/site-enhancements.js'];
for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/gi)) {
  if (/^<link/i.test(tag) && !/\brel=["']stylesheet["']/i.test(tag)) continue;
  const file = tag.match(/\b(?:href|src)=["'](\.\/[^"']+)["']/i)?.[1];
  if (file) required.push(file);
}
for (const file of required) assert.ok(shell.includes(file), '离线清单缺少 ' + file);

const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(new URL(manifest.start_url, scope).href, scope);
assert.equal(new URL(manifest.scope, scope).href, scope);
for (const size of [192, 512]) {
  const icon = manifest.icons.find(item => item.sizes === size + 'x' + size);
  assert.ok(icon && icon.type === 'image/png' && shell.includes(icon.src), '缺少图标 ' + size);
  const png = fs.readFileSync(path.join(root, icon.src));
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}

// 被排除的请求不应调用 respondWith，浏览器自行处理。
for (const [url, options] of [
  ['search.html?q=test'], ['search-index.json'], ['assets/site-search.js'],
  ['assets/site.js?rev=2'], ['assets/model.glb'], ['https://other.invalid/site/assets/site.js'],
  ['index.html', { method: 'POST' }], ['assets/site.css', { headers: { Range: 'bytes=0-2' } }],
]) {
  const request = new Request(new URL(url, scope), options);
  handlers.fetch({ request, respondWith() { assert.fail('不应拦截 ' + url); } });
}
console.log('PWA syntax, manifest, icons and request exclusions passed.');
console.log('Offline shell:', shell.length, 'files,', bytes, 'bytes.');
