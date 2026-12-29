// Included in the same closure as directory, cards, reading and digest by build.cjs.
const byId = id => document.getElementById(id);
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function option(value, title) {
  const item = element('option', title);
  item.value = value;
  return item;
}

function showDigest(projects) {
  const note = byId('digestNotice');
  const list = byId('digestEntries');
  let data;
  try {
    const entries = JSON.parse(byId('projectReleases').textContent);
    data = digest.buildReleaseDigest(entries, { asOf: new Date().toISOString().slice(0, 10) });
    if (data.projects.some(id => !projects.has(id))) throw new Error('Unknown project');
    note.textContent = data.counts.total ? '按项目列出更新和计划。' : '暂无注明日期的更新。以下是当前进度。';
  } catch {
    data = digest.buildReleaseDigest([]);
    note.textContent = '更新记录无法核实，以下仅显示当前进度。';
  }
  for (const [id, { card }] of projects) {
    const name = card.querySelector('.archive-title').textContent.trim();
    const state = card.querySelector('.project-state').textContent.trim();
    list.append(element('dt', name + ' · ' + state));
    const changes = digest.browseReleaseDigest(data, { project: id });
    if (!changes.counts.total) list.append(element('dd', card.querySelector('.archive-desc').textContent.trim()));
    for (const entry of changes.entries.slice().reverse()) {
      const status = entry.status === 'published' ? '已发布' : '计划';
      list.append(element('dd', [entry.date, status, entry.version, entry.summary].filter(Boolean).join(' · ')));
    }
  }
  return query => digest.browseReleaseDigest(data, query);
}

// The panel is reused for each project. Rebuild its outline from the actual dialog.
function readingMenu() {
  const menu = byId('projectReading');
  const panel = menu.closest('.codex-panel');
  let reader;
  menu.addEventListener('change', () => {
    if (!menu.value || !reader) return;
    if (!reader.jump(menu.value) && reader.position.id !== menu.value) return;
    const target = byId(reader.position.id);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  return id => {
    const headings = [byId('codexTitle'), ...byId('codexContent').querySelectorAll('h3')];
    const children = headings.map((heading, index) => {
      if (index) heading.id = 'chapter-' + id + '-' + index;
      heading.tabIndex = -1;
      const top = heading.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      return { tag: heading.tagName, text: heading.textContent, id: heading.id, top: Math.max(0, top) };
    });
    reader = reading.createReader({ children }, 0, 16);
    const chapters = reader.outline[0].children;
    menu.replaceChildren(option('', '阅读导航'), option('codexTitle', '档案开头'),
      ...chapters.map(chapter => option(chapter.id, chapter.title)));
    menu.value = '';
    menu.hidden = !chapters.length;
  };
}

let current;
function mount({ projects, refresh, locate }) {
  if (current) return current;
  const shelf = byId('projectShelf');
  if (!shelf) return;
  const scope = byId('projectView');
  const order = byId('projectOrder');
  const clearRecent = byId('clearRecent');
  const notice = byId('shelfNotice');
  const items = projects.map(({ button, card }) => ({
    id: button.dataset.project, name: card.querySelector('.archive-title').textContent.trim(), group: card.dataset.group
  }));
  const model = directory.createDirectory(items);
  const catalog = items.map(({ id, name }) => ({ id, name }));
  const entries = new Map(projects.map(project => [project.button.dataset.project, project]));
  const releases = showDigest(entries);
  const outline = readingMenu();
  for (const group of model.getState().groups) scope.append(option('group:' + group, group));

  let storage;
  try { storage = window.localStorage; } catch {}
  let store = cards.createProjectCards({ storage, catalog });
  if (store.status.mode === 'blocked') {
    notice.textContent = '原有收藏记录无法读取，已保留原数据。新记录仅在本页有效。';
    store = cards.createProjectCards({ catalog });
  } else if (store.status.mode === 'memory') {
    notice.textContent = '浏览器存储不可用，收藏与浏览记录仅在本页有效。';
  }
  const toggles = new Map();
  let favorites, recent;
  function sync() {
    const saved = store.snapshot();
    const ids = rows => rows.map(row => row.id).filter(id => entries.has(id));
    favorites = ids(saved.favorites);
    recent = ids(saved.recent);
    for (const [id, button] of toggles) {
      const on = favorites.includes(id);
      button.setAttribute('aria-pressed', String(on));
      button.textContent = on ? '★ 已收藏' : '☆ 收藏';
    }
    byId('shelfCount').textContent = '收藏 ' + favorites.length + ' · 最近浏览 ' + recent.length;
    clearRecent.hidden = scope.value !== 'recent' || !recent.length;
  }
  function change(action) {
    try {
      action(store);
    } catch {
      // Preserve the last good snapshot and never delete the unreadable original.
      const previous = store.exportJSON();
      store = cards.createProjectCards({ catalog });
      store.importJSON(previous);
      notice.textContent = '本地写入失败，改动仅在本页有效。刷新后仍使用原记录。';
      action(store);
    }
    sync();
    if (scope.value === 'favorites' || scope.value === 'recent') refresh();
  }
  function visit(item) {
    model.select(item.id);
    change(state => state.visit(item, Date.now()));
  }
  function read(id) {
    const item = catalog.find(row => row.id === id);
    if (!item) return;
    outline(id);
    visit(item);
  }
  for (const item of catalog) {
    const { card, button } = entries.get(item.id);
    const mark = element('button', '');
    mark.type = 'button';
    mark.className = 'project-favorite';
    mark.setAttribute('aria-label', '收藏 ' + item.name);
    mark.addEventListener('click', () => {
      change(state => favorites.includes(item.id) ? state.removeFavorite(item.id) : state.addFavorite(item));
      if (card.hidden) scope.focus();
    });
    toggles.set(item.id, mark);
    card.querySelector('.archive-type').append(mark);
    card.querySelector('details').addEventListener('toggle', event => {
      if (event.target.open) visit(item);
    });
    card.addEventListener('click', event => {
      if (event.target.closest('a[href]') && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) visit(item);
    });
    button.addEventListener('keydown', event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const keys = ['ArrowUp', 'ArrowDown', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const visible = ordered.filter(project => !project.card.hidden);
      let index = visible.indexOf(entries.get(item.id));
      if (event.key === 'ArrowUp') index--;
      if (event.key === 'ArrowDown') index++;
      if (event.key === 'Home') index = 0;
      if (event.key === 'End') index = visible.length - 1;
      if (visible[index]) locate(visible[index].button);
    });
  }

  let ordered = projects;
  function filter(query) {
    const group = scope.value.startsWith('group:') ? scope.value.slice(6) : '';
    const sorted = model.setView({ query: '', group, sort: order.value || 'name' }).visible;
    const view = model.setView({ query });
    const matches = new Set(view.visible.map(row => entries.get(row.id)));
    // Keep the original full-text and evidence matches eligible even on a name miss.
    let rows = order.value ? sorted : items.filter(item => !group || item.group === group);
    if (scope.value === 'recent') rows = recent.map(id => ({ id }));
    if (scope.value === 'favorites') rows = rows.filter(item => favorites.includes(item.id));
    ordered = rows.map(row => entries.get(row.id));
    const all = [...ordered, ...projects.filter(project => !ordered.includes(project))];
    const grid = byId('projectReset').parentElement;
    all.forEach(({ card }, index) => {
      if (grid.children[index] !== card) grid.insertBefore(card, grid.children[index]);
    });
    const empty = !rows.length && (scope.value === 'recent' ? '还没有浏览记录' : '还没有收藏');
    return { projects: ordered, matches, filtered: !!scope.value, sorted: !!order.value, empty };
  }
  function reset() {
    scope.value = order.value = '';
    order.disabled = false;
    order.options[0].textContent = '档案顺序';
    clearRecent.hidden = true;
  }
  scope.addEventListener('change', () => {
    order.disabled = scope.value === 'recent';
    order.options[0].textContent = order.disabled ? '最近浏览优先' : '档案顺序';
    if (order.disabled) order.value = '';
    sync();
    refresh();
  });
  order.addEventListener('change', refresh);
  clearRecent.addEventListener('click', () => {
    change(state => state.clear('recent'));
    scope.focus();
  });
  reset();
  sync();
  shelf.hidden = false;
  current = Object.freeze({ read, filter, reset, releases, getState: () => ({
    query: model.getState().query, selectedId: model.getState().selectedId,
    scope: scope.value, order: order.value, storage: store.status.mode,
    favorites: favorites.slice(), recent: recent.slice(),
    visible: ordered.filter(project => !project.card.hidden).map(project => project.button.dataset.project)
  }) });
  return current;
}
window.AprilfadeProjects = Object.freeze({ mount, get current() { return current; } });
