(() => {
  'use strict';

  function decode(value) {
    try { return decodeURIComponent(value); }
    catch { return value; }
  }

  function words(value) {
    return decode(value).normalize('NFKC').toLowerCase().replace(/\.html?\b/g, '')
      .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }

  function partial(words, term) {
    return term.length >= 3 && words.some(word =>
      word.includes(term) || (word.length >= 4 && term.includes(word)));
  }

  function suggestions(index) {
    const ignored = new Set(['404', 'index', 'this', 'not', 'the', 'and', 'for', 'with']);
    const parts = location.pathname.split('/').flatMap(words)
      .filter(part => part.length > 1 && !ignored.has(part));
    const terms = [...new Set(parts)].slice(-16);
    if (!terms.length) return [];
    const best = new Map();
    for (const item of index) {
      if (typeof item?.url !== 'string' || !/^\/(?![\\/])/.test(item.url) ||
          typeof item.title !== 'string' || !item.title.trim()) continue;
      let url;
      try { url = new URL(item.url, location.origin); }
      catch { continue; }
      if (url.origin !== location.origin || url.pathname.startsWith('//') ||
          url.pathname === location.pathname || url.pathname === '/404.html') continue;

      // Prefer path components to section IDs, query values and title-only matches.
      const path = words(url.pathname);
      const detail = words(url.search + url.hash);
      const title = item.title.normalize('NFKC').toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (path.includes(term)) score += 6;
        else if (detail.includes(term)) score += 5;
        else if (partial(path, term)) score += 4;
        else if (partial(detail, term)) score += 3;
        else if (title.includes(term) && (term.length >= 3 || /\p{Script=Han}/u.test(term))) score++;
      }
      const href = url.pathname + url.search + url.hash;
      if (score > (best.get(href)?.score || 0)) {
        best.set(href, { href, title: item.title, score, deep: Boolean(url.search || url.hash) });
      }
    }
    return [...best.values()].sort((a, b) =>
      b.score - a.score || a.deep - b.deep || a.href.length - b.href.length).slice(0, 5);
  }

  async function load() {
    const panel = document.getElementById('suggestions');
    panel.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch('/search-index.json', { mode: 'same-origin' });
      if (!response.ok) return;
      const index = await response.json();
      if (!Array.isArray(index)) return;
      const matches = suggestions(index);
      if (!matches.length) return;
      const list = document.getElementById('results');
      for (const { href, title } of matches) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'result';
        link.href = href;
        const label = document.createElement('span');
        const name = document.createElement('strong');
        name.textContent = title;
        const address = document.createElement('code');
        address.textContent = decode(href);
        label.append(name, address);
        link.append(label);
        row.append(link);
        list.append(row);
      }
      document.getElementById('fallback').hidden = true;
      document.getElementById('matches').hidden = false;
    } catch {
      // The static links and search form also work without the index.
    } finally {
      panel.setAttribute('aria-busy', 'false');
    }
  }

  load();
})();
