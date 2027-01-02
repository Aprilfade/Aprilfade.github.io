'use strict';

// 发布新版离线壳时递增版本。让旧标签页用完当前版本，再激活新缓存。
const VERSION = 'v2';
const ROOT = self.registration.scope;
const CACHE_PREFIX = 'home-shell:' + ROOT + ':';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const SHELL = [
  './index.html',
  './manifest.webmanifest',
  './favicon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/site.css',
  './assets/print.css',
  './assets/site.js',
  './assets/site-enhancements.js',
  './assets/command-palette.css',
  './assets/command-palette.js',
  './assets/pwa-register.js',
  './assets/lumine.webp',
  './assets/lumine-561.webp',
  './assets/paimon-badge.webp',
];
const urls = new Set(SHELL.map(path => new URL(path, ROOT).href));
const home = new URL('./index.html', ROOT).href;

self.addEventListener('install', event => {
  const requests = Array.from(urls, url => new Request(url, { cache: 'reload', redirect: 'error' }));
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(requests)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(event, key) {
  let response;
  try {
    response = await fetch(event.request);
  } catch (error) {
    const cached = await caches.match(key, { cacheName: CACHE_NAME });
    if (cached) return cached;
    throw error;
  }

  if (response.status === 200 && response.type === 'basic' && !response.redirected) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE_NAME)
      .then(cache => cache.put(key, copy))
      .catch(() => console.warn('首页离线缓存更新失败')));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;

  // 完整 URL 精确匹配。搜索页、索引、带参数的请求、外链和模型都交给浏览器。
  const key = request.url === ROOT ? home : request.url;
  if (urls.has(key)) event.respondWith(networkFirst(event, key));
});
