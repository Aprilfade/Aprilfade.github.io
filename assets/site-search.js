'use strict';

// Node checks and the browser use the same matching and ranking rules.
function normalize(value) {
  return value.normalize('NFKC').toLowerCase();
}

function tokens(query) {
  return [...new Set(normalize(query).split(/\s+/).filter(Boolean))].map(value => {
    // Tolerate separators inside identifiers only. Keep C++, [x] and versions literal.
    const id = value.replace(/(?<=[a-z0-9])[._‐–—-](?=[a-z0-9])/g, '');
    const pattern = /^[a-z0-9]{3,}$/.test(id) && /[a-z]/.test(id) && !/\d[._‐–—-]\d/.test(value)
      ? id.replace(/(?<=[a-z])(?=[a-z0-9])|(?<=[0-9])(?=[a-z])/g, '[._‐–—-]?')
      : value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return { value, pattern: new RegExp(pattern) };
  });
}

function initials(title) {
  if (!/^[a-z][a-z0-9 _-]+$/i.test(title)) return '';
  const parts = title.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[ _-]+/);
  return parts.length > 1 && parts.every(Boolean) ? parts.map(word => word[0]).join('').toLowerCase() : '';
}

export function siteTitles(entries) {
  return new Map(entries.filter(item => item.siteTitle).map(item => [item.site, item.siteTitle]));
}

export function search(entries, query, site = '') {
  return rank(entries, tokens(query), site);
}

function rank(entries, terms, site) {
  const phrase = terms.map(term => term.value).join(' ');
  const titles = siteTitles(entries);
  const hits = [];
  for (const item of entries) {
    if (site && item.site !== site) continue;
    const home = item.url === '/' || /^\/[^/]+\/$/.test(item.url);
    const fields = [item.title, item.summary, item.keywords, item.site, titles.get(item.site) || ''].map(normalize);
    let score = home ? 2 : 0;
    let matched = true;
    for (const term of terms) {
      const field = fields.findIndex(text => term.pattern.test(text));
      if (field !== 0 && term.value === initials(item.title)) { score += 9; continue; }
      if (field < 0) { matched = false; break; }
      score += [10, 5, 3, 1, 1][field];
      if (field === 0 && fields[0].startsWith(term.value)) score += 3;
    }
    if (!matched) continue;
    if (fields[0] === phrase) score += 30;
    if (!terms.length && item.url === '/') score++;
    hits.push({ item, score });
  }
  return hits.sort((a, b) => b.score - a.score).map(hit => hit.item);
}

export async function loadIndex() {
  const response = await fetch(new URL('../search-index.json', import.meta.url));
  if (!response.ok) throw new Error(response.status);
  const index = await response.json();
  if (!Array.isArray(index) || !index.length || index.some(item =>
    !item || !['site', 'title', 'summary', 'keywords', 'url'].every(k => typeof item[k] === 'string') ||
    !/^\/(?![\/\\])/.test(item.url) || new URL(item.url, location.href).origin !== location.origin)) {
    throw new Error('无效索引');
  }
  return index;
}

if (typeof document !== 'undefined' && document.querySelector('#q[aria-controls="results"]')) {
  const byId = id => document.getElementById(id);
  const input = byId('q'), filters = byId('filters'), results = byId('results');
  const more = byId('more'), status = byId('status'), clear = byId('clear');
  const panel = window.frameElement?.closest('dialog.site-search-panel');
  const expand = document.querySelector('header a');
  if (panel) {
    document.body.classList.add('in-panel');
    expand.textContent = '在搜索页打开 ↗';
    expand.target = '_top';
    expand.href = location.href;
    // A fragment on the current page won't unload the parent dialog.
    results.addEventListener('click', event => {
      if (event.target.closest('a.result') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        panel.close();
      }
    });
  }
  const params = new URLSearchParams(location.search);
  input.value = (params.get('q') || '').slice(0, input.maxLength);
  let site = params.get('site') || '';
  let entries = [], hits = [], terms = [], titles, total = 0;
  let composing = false;

  // Use text nodes even for index fields and URL-supplied searches.
  function marked(tag, text) {
    const node = document.createElement(tag);
    const lower = normalize(text);
    const value = lower.length === text.length ? text : text.normalize('NFKC');
    let cursor = 0;
    while (cursor < value.length) {
      let start = value.length, length = 0;
      for (const term of terms) {
        const match = term.pattern.exec(lower.slice(cursor));
        if (!match) continue;
        const at = cursor + match.index;
        if (at < start || at === start && match[0].length > length) {
          start = at;
          length = match[0].length;
        }
      }
      node.append(value.slice(cursor, start));
      if (!length) break;
      const mark = document.createElement('mark');
      mark.textContent = value.slice(start, start + length);
      node.append(mark);
      cursor = start + length;
    }
    return node;
  }

  function details(item, label) {
    // Prefer readable summary text. Include keyword excerpts for alias matches.
    const seen = normalize(item.title + ' ' + label);
    const passages = (item.summary + '…' + item.keywords).split('…').filter(Boolean);
    const matches = new Set();
    for (const term of terms) {
      if (term.pattern.test(seen)) continue;
      const part = passages.find(p => term.pattern.test(normalize(p)));
      if (part) matches.add(part);
    }
    if (matches.size) return [...matches].join(' … ');
    const first = passages[0] || '';
    return first.length > 108 ? first.slice(0, 108).replace(/[\ud800-\udbff]$/, '') + '…' :
      first + (item.summary.includes('…') ? '…' : '');
  }

  function appendBatch() {
    for (const item of hits.slice(results.childElementCount, results.childElementCount + 20)) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'result';
      link.href = item.url;
      if (panel) link.target = '_top';
      const content = document.createElement('span');
      let label = titles.get(item.site) || item.site;
      if (terms.some(t => t.pattern.test(normalize(item.site)) && !t.pattern.test(normalize(label)))) label += ' · ' + item.site;
      content.append(marked('strong', item.title), marked('p', details(item, label)));
      link.append(marked('small', label), content);
      li.append(link);
      results.append(li);
    }
    more.hidden = results.childElementCount >= hits.length;
  }

  function render() {
    clear.hidden = !input.value;
    if (!entries.length || composing) return;
    terms = tokens(input.value);
    const all = rank(entries, terms);
    total = all.length;
    hits = site ? all.filter(item => item.site === site) : all;
    const counts = new Map([['', all.length]]);
    for (const item of all) counts.set(item.site, (counts.get(item.site) || 0) + 1);
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.value === site));
      button.lastElementChild.textContent = counts.get(button.value) || 0;
    }
    status.textContent = (terms.length ? '找到 ' : '已收录 ') + hits.length + ' 条' + (terms.length ? '结果' : '内容');
    byId('empty').hidden = hits.length > 0;
    byId('reset').textContent = site && all.length ? '查看全站 ' + all.length + ' 条结果' : '清空关键词';
    results.replaceChildren();
    appendBatch();
    const url = new URL(location.href);
    if (terms.length) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    if (site) url.searchParams.set('site', site);
    else url.searchParams.delete('site');
    if (url.href !== location.href) history.replaceState(null, '', url);
    if (panel) expand.href = url.href;
  }

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; render(); });
  input.addEventListener('input', e => { if (!composing && !e.isComposing) render(); });
  input.form.addEventListener('submit', e => {
    e.preventDefault();
    if (composing) return;
    render();
    results.querySelector('a')?.focus();
  });
  clear.addEventListener('click', () => { input.value = ''; render(); input.focus(); });
  byId('reset').addEventListener('click', () => {
    if (site && total) { site = ''; filters.scrollLeft = 0; }
    else input.value = '';
    render();
    input.focus();
  });
  more.addEventListener('click', () => {
    const first = results.childElementCount;
    appendBatch();
    results.children[first]?.firstChild.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || composing || e.altKey || e.shiftKey) return;
    const command = e.ctrlKey || e.metaKey;
    if ((command && e.key.toLowerCase() === 'k') || (!command && e.key === '/' && e.target !== input)) {
      e.preventDefault();
      input.focus();
      input.select();
      return;
    }
    if (command) return;
    const link = e.target.closest?.('a.result');
    if (e.key === 'Escape' && !panel) {
      e.preventDefault();
      if (e.target !== input) input.focus();
      else if (input.value) clear.click();
      else input.blur();
      return;
    }
    if (e.target !== input && !link) return;
    if (e.key === 'Enter' && e.target === input && terms.length && hits.length) {
      e.preventDefault();
      results.querySelector('a').click();
      return;
    }
    if (!hits.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const row = link?.parentElement;
    const down = e.key === 'ArrowDown';
    if (down && row === results.lastElementChild && !more.hidden) appendBatch();
    const target = row ? (down ? row.nextElementSibling : row.previousElementSibling) :
      (down ? results.firstElementChild : results.lastElementChild);
    (target?.firstChild || input).focus();
  });

  async function load() {
    byId('retry').hidden = true;
    byId('loading').hidden = false;
    status.textContent = '正在读取索引…';
    results.setAttribute('aria-busy', 'true');
    clear.hidden = !input.value;
    try {
      entries = await loadIndex();
      titles = siteTitles(entries);
      const sites = [...new Set(entries.map(item => item.site))].sort();
      if (sites.includes('主页')) sites.unshift(...sites.splice(sites.indexOf('主页'), 1));
      if (!sites.includes(site)) site = '';
      filters.replaceChildren();
      for (const value of ['', ...sites]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = value;
        button.textContent = titles.get(value) || value || '全部';
        button.append(document.createElement('small'));
        if (titles.has(value)) button.title = value;
        button.addEventListener('click', () => { site = value; render(); });
        filters.append(button);
      }
      byId('submit').disabled = false;
      render();
      if (site && filters.scrollWidth > filters.clientWidth) {
        filters.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
    } catch {
      status.textContent = '搜索索引加载失败，请重试。';
      byId('retry').hidden = false;
    } finally {
      byId('loading').hidden = true;
      results.setAttribute('aria-busy', 'false');
    }
  }
  byId('retry').addEventListener('click', () => { input.focus(); load(); });
  load();
}
