'use strict';

if (window.isSecureContext && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .catch(() => console.warn('首页离线缓存注册失败'));
  }, { once: true });
}
