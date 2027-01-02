(() => {
  'use strict';
  // The index can contain many descriptions for one destination. Rank first so that
  // aliases still find the right page, then offer each address only once.
  function pageSearch(engine, entries) {
    const titles = engine.siteTitles(entries);
    const pages = entries.map(item => {
      const path = item.url.split(/[?#]/)[0];
      const alias = path === '/' ? '首页 返回主页 home' : path;
      return { ...item, label: titles.get(item.site) || item.site, keywords: item.keywords + ' ' + alias };
    });
    return query => {
      const seen = new Set();
      const hits = engine.search(pages, query).filter(item => {
        if (seen.has(item.url) || (!query && /[?#]/.test(item.url))) return false;
        seen.add(item.url);
        return true;
      });
      // A literal route or its last segment should win over incidental mentions.
      const key = query.normalize('NFKC').toLowerCase();
      const direct = hits.findIndex(({ url }) => url === key ||
        (!/[?#]/.test(url) && (url === '/' ? ['首页', '主页', 'home'].includes(key) :
          url.split('/').filter(Boolean).at(-1).replace(/\.html$/, '') === key)));
      if (direct > 0) hits.unshift(...hits.splice(direct, 1));
      return hits;
    };
  }

  if (typeof document === 'undefined') {
    module.exports = { pageSearch };
    return;
  }
  if (!window.HTMLDialogElement?.prototype.showModal || document.querySelector('#command-panel, .command-trigger')) return;

  const text = (zh, en) => document.documentElement.lang === 'en' ? en : zh;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'command-trigger';
  trigger.title = text('命令面板 (Ctrl+K 或 /)', 'Command palette (Ctrl+K or /)');
  trigger.setAttribute('aria-label', text('打开命令面板', 'Open command palette'));
  trigger.setAttribute('aria-keyshortcuts', 'Control+k Meta+k /');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m4 6 6 6-6 6m9 0h7"/></svg>${text('命令', 'Commands')}<kbd>Ctrl K</kbd>`;

  const dialog = document.createElement('dialog');
  dialog.id = 'command-panel';
  dialog.className = 'command-palette';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', text('命令面板', 'Command palette'));
  dialog.innerHTML = `
    <div class="command-bar">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="text" role="combobox" aria-label="${text('搜索页面和命令', 'Find a page or command')}" aria-controls="command-list"
        aria-expanded="true" aria-autocomplete="list" autocomplete="off" maxlength="120"
        placeholder="${text('搜索子站、工具或命令', 'Find a page, tool or command')}" spellcheck="false" enterkeyhint="go" autofocus>
      <button type="button" class="command-close" aria-label="${text('关闭命令面板', 'Close palette')}">×</button>
    </div>
    <div class="command-info"><span role="status"></span><button type="button" hidden>${text('重试', 'Retry')}</button></div>
    <div id="command-list" role="listbox" aria-label="${text('匹配的页面和命令', 'Matches')}"></div>
    <div class="command-keys"><kbd>↑</kbd><kbd>↓</kbd> ${text('选择', 'Select')}　<kbd>Enter</kbd> ${text('打开', 'Open')}　<kbd>Esc</kbd> ${text('关闭', 'Close')}</div>`;
  document.body.append(trigger);
  function mountDialog() {
    document.body.append(dialog);
    trigger.setAttribute('aria-controls', dialog.id);
  }
  // Pages with their own image viewer expect a single dialog when the viewer opens.
  if (!document.querySelector('dialog')) mountDialog();
  else dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dialog.remove();
    trigger.removeAttribute('aria-controls');
  });
  const input = dialog.querySelector('input');
  const closeButton = dialog.querySelector('.command-close');
  const list = dialog.querySelector('[role=listbox]');
  const status = dialog.querySelector('[role=status]');
  const retry = dialog.querySelector('.command-info button');
  const modeButton = document.getElementById('modeToggle');
  const root = document.documentElement;
  let engine, findPages, loading = false, composing = false;
  let matches = [], selected = -1;

  function night() {
    if (modeButton) return document.body.dataset.mode === 'night';
    let mode = root.dataset.mode;
    try { mode ||= localStorage.getItem('teyvat-mode'); } catch {}
    return mode ? mode === 'night' : matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function toggleTheme() {
    if (modeButton) return modeButton.click();
    const mode = night() ? 'day' : 'night';
    root.dataset.mode = mode;
    try { localStorage.setItem('teyvat-mode', mode); } catch {}
  }

  function actions() {
    const commands = [];
    function add(title, keywords, run, label = text('操作', 'Action')) {
      commands.push({ title, keywords, run, label, summary: '', site: '', url: '' });
    }
    add(text('打开站内搜索', 'Open site search'), '打开搜索 全站搜索 search', () => {
      const entry = document.querySelector('a.site-search-entry');
      if (entry) entry.click();
      else location.assign('/search.html');
    });
    add(night() ? text('切换至浅色主题', 'Use light theme') : text('切换至深色主题', 'Use dark theme'),
      '切换主题 深浅主题 夜晚 白昼 夜间模式 日间模式 dark light theme', toggleTheme,
      modeButton ? '操作' : text('主页与面板', 'Home & palette'));
    add(text('打开站点导览', 'Open site map'), '站点地图 sitemap', () => location.assign('/sitemap.html'));
    const local = document.querySelector('#chronicleSearch, #globalSearch');
    if (local) add('搜索研究档案', '研究记录 跨索引检索', () => local.focus(), '本页');
    return commands;
  }

  function select(index) {
    list.children[selected]?.setAttribute('aria-selected', 'false');
    selected = index;
    const row = list.children[index];
    if (!row) return input.removeAttribute('aria-activedescendant');
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }

  function render(keepSelection = false) {
    if (!dialog.open || composing) return;
    const query = input.value.trim();
    const commands = actions();
    // Keep navigation compact at rest. Searching also includes deep links and aliases.
    matches = engine ? engine.search(commands, query) : query ? [] : commands;
    if (findPages) matches.push(...findPages(query));
    const rows = document.createDocumentFragment();
    matches.forEach((item, i) => {
      const row = document.createElement('div');
      row.id = 'command-option-' + i;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.addEventListener('click', () => execute(item));
      const title = document.createElement('span');
      title.textContent = item.title;
      const label = document.createElement('small');
      label.textContent = item.label;
      row.append(title, label);
      rows.append(row);
    });
    list.replaceChildren(rows);
    list.scrollTop = 0;
    select(keepSelection && matches[selected] ? selected : matches.length ? 0 : -1);
    status.textContent = loading ? text('正在读取站内索引…', 'Loading index…') :
      !findPages ? text('站内索引加载失败', 'Could not load the index') :
      !matches.length ? text('没有匹配项，试试其他关键词', 'No matches. Try another keyword.') :
      query ? matches.length + text(' 个匹配项', ' matches') : text('常用操作与页面', 'Actions and pages');
  }

  async function load() {
    if (loading || findPages) return;
    loading = true;
    retry.hidden = true;
    list.setAttribute('aria-busy', 'true');
    render();
    try {
      engine = await import('./site-search.js');
      findPages = pageSearch(engine, await engine.loadIndex());
    } catch {
      retry.hidden = false;
    } finally {
      loading = false;
      list.setAttribute('aria-busy', 'false');
      render(true);
    }
  }

  function open() {
    if (dialog.open || document.querySelector('dialog[open]') ||
        [...document.querySelectorAll('[aria-modal="true"]')].some(el =>
          !el.closest('[hidden], [aria-hidden="true"]') && el.getClientRects().length)) return;
    if (!dialog.isConnected) mountDialog();
    input.value = '';
    composing = false;
    dialog.dataset.mode = night() ? 'night' : 'day';
    // Give showModal a return target even when opened via a shortcut.
    trigger.focus({ preventScroll: true });
    dialog.showModal();
    input.focus();
    if (findPages || loading) render();
    else load();
  }

  function execute(item) {
    if (!item) return;
    dialog.close();
    if (item.run) item.run();
    else location.assign(item.url);
  }

  trigger.addEventListener('click', open);
  retry.addEventListener('click', () => { input.focus(); load(); });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; render(); });
  input.addEventListener('input', event => { if (!event.isComposing) render(); });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (composing || event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Tab') {
      const last = retry.hidden ? closeButton : retry;
      if (event.target === dialog || event.target === (event.shiftKey ? input : last)) {
        event.preventDefault();
        (event.shiftKey ? last : input).focus();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    } else if (event.target === input && event.key === 'Enter') {
      event.preventDefault();
      execute(matches[selected]);
    } else if (event.target === input && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const count = matches.length;
      if (count) select((selected + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
    }
  });
  // Capture before the archive's page-local shortcuts. Leave editing and other dialogs alone.
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat ||
        event.altKey || event.shiftKey || event.target.isContentEditable ||
        event.target.closest?.('input, textarea, select, [role="textbox"]')) return;
    if (event.ctrlKey || event.metaKey ? event.key.toLowerCase() !== 'k' : event.key !== '/') return;
    event.preventDefault();
    event.stopPropagation();
    open();
  }, true);
})();
