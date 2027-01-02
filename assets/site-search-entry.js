// Use the real search page on demand, keeping the index off ordinary page loads.
(() => {
  'use strict';
  // Some project headers keep search next to the page navigation.
  let entry = document.querySelector('header a[href$="search.html"], nav a[href$="search.html"]');
  if (entry?.classList.contains('site-search-entry')) return;
  if (!entry) {
    const nav = document.querySelector('header .atmosphere, header nav, header.nav, nav');
    if (!nav) return;
    entry = document.createElement('a');
    entry.href = new URL('../search.html', document.currentScript.src);
    entry.textContent = '站内搜索';
    nav.append(entry);
  }
  entry.classList.add('site-search-entry');
  entry.setAttribute('aria-label', '站内搜索');
  entry.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>');

  const style = document.createElement('style');
  style.textContent = `
    .site-search-entry { display:inline-flex; align-items:center; justify-content:center; gap:5px; white-space:nowrap; min-height:36px }
    header.nav:has(.site-search-entry) { flex-wrap:wrap; align-items:center; gap:6px 14px }
    .atmosphere .site-search-entry { width:36px; font-size:0; gap:0 }
    @media (max-width:1000px) { :is(header, nav) .site-search-entry:not(.atmosphere a) svg { display:none } }
    @media (max-width:380px) { header .atmosphere:has(.site-search-entry) { gap:2px } }
    html:has(dialog.site-search-panel[open]) { overflow:hidden }
    dialog.site-search-panel {
      width:min(940px, 96vw); height: min(820px, 92vh); height:min(820px, 92dvh);
      max-width:none; max-height:none; padding:0; margin:auto; border:none; border-radius:14px;
      box-shadow:0 16px 80px #0005; overflow:hidden;
    }
    dialog.site-search-panel::backdrop { background:#091e29aa }
    .site-search-panel iframe { display:block; border:0; width:100%; height:100% }
  `;
  document.head.append(style);
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  entry.setAttribute('aria-haspopup', 'dialog');
  entry.title = '站内搜索';

  function open() {
    const panel = document.createElement('dialog');
    panel.className = 'site-search-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', '站内搜索');
    const frame = document.createElement('iframe');
    frame.title = '站内搜索';
    frame.src = entry.href;
    panel.append(frame);
    panel.addEventListener('click', event => { if (event.target === panel) panel.close(); });
    panel.addEventListener('close', () => panel.remove(), { once: true });
    document.body.append(panel);
    // Shortcuts and the command palette can open search without focusing the link.
    entry.focus({ preventScroll: true });
    panel.showModal();
  }

  entry.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open();
  });
  // Let local search controls and other dialogs handle their shortcuts first.
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || event.repeat ||
        event.target.isContentEditable || event.target.closest?.('input, textarea, select, [role="textbox"]') ||
        document.querySelector('dialog[open], [aria-modal="true"]:not(dialog, [hidden])')) return;
    const command = event.ctrlKey || event.metaKey;
    if (command ? event.key.toLowerCase() !== 'k' : event.key !== '/') return;
    event.preventDefault();
    open();
  });
})();
