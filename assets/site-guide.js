'use strict';

(() => {
  const input = document.querySelector('#q');
  const clear = document.querySelector('#clear');
  const submit = document.querySelector('#submit');
  const status = document.querySelector('#status');
  const guide = document.querySelector('.guide');
  const empty = document.querySelector('#empty');
  const normalize = text => text.normalize('NFKC').toLowerCase().trim();
  const groups = [...guide.querySelectorAll('section')].map(section => {
    const jump = guide.querySelector('nav a[href="#' + section.id + '"]');
    const title = section.querySelector('h2').firstChild.textContent;
    const items = [...section.querySelectorAll('li a')].map(link => ({
      link,
      text: normalize([title, link.textContent, link.dataset.title, decodeURIComponent(link.pathname)].join(' '))
    }));
    return { section, jump, items };
  });
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  let matches = [];

  function filter() {
    const query = input.value.trim();
    const words = normalize(query).split(/\s+/);
    matches = [];
    let count = 0;
    for (const { section, jump, items } of groups) {
      let size = 0;
      for (const { link, text } of items) {
        const hit = words.every(word => text.includes(word));
        link.parentElement.hidden = !hit;
        if (hit) {
          matches.push(link);
          size++;
        }
      }
      section.hidden = jump.hidden = !size;
      section.querySelector('small').textContent = size + ' 项';
      jump.querySelector('span').textContent = size;
      if (size) count++;
      if (jump.hash === location.hash) jump.setAttribute('aria-current', 'location');
      else jump.removeAttribute('aria-current');
    }
    status.textContent = count + ' 个板块 · ' + matches.length + (query ? ' / ' + total : '') + ' 个页面';
    clear.hidden = !input.value;
    submit.disabled = guide.hidden = !matches.length;
    empty.hidden = !!matches.length;
    empty.querySelector('a').href = '/search.html?q=' + encodeURIComponent(query);
  }

  function update() {
    const url = new URL(location.href);
    const query = input.value.trim();
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    url.hash = '';
    history.replaceState(null, '', url);
    filter();
  }

  function restore() {
    input.value = (new URLSearchParams(location.search).get('q') || '').slice(0, input.maxLength);
    filter();
  }

  function reset() {
    input.value = '';
    update();
    input.focus();
  }

  input.addEventListener('input', event => { if (!event.isComposing) update(); });
  input.addEventListener('compositionend', update);
  clear.addEventListener('click', reset);
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    matches[0]?.click();
  });

  document.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key, target } = event;
    if (key === '/' && target !== input) {
      event.preventDefault();
      input.focus();
    } else if (key === 'Escape' && input.value) {
      event.preventDefault();
      reset();
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      const i = matches.indexOf(target);
      if (target !== input && i < 0) return;
      event.preventDefault();
      const next = key === 'ArrowDown' ? Math.min(i + 1, matches.length - 1) : i - 1;
      (matches[next] || input).focus();
    }
  });
  window.addEventListener('popstate', restore);
  window.addEventListener('pageshow', restore);
  input.form.hidden = false;
  restore();
})();
