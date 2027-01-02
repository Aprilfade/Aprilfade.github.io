'use strict';

const $ = selector => document.querySelector(selector);
const content = $('#content');
const statusLine = $('#status');
const params = new URLSearchParams(location.search);
const page = document.body.dataset.page;
const pad = value => String(value).padStart(2, '0');

function el(tag, cls, ...children) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...children);
  return node;
}

function link(href, cls, ...children) {
  const a = el('a', cls, ...children);
  a.href = href;
  return a;
}

function icon(symbol) {
  const span = el('span', 'icon', symbol);
  span.setAttribute('aria-hidden', 'true');
  return span;
}

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path + ' ' + response.status);
  return response.json();
}

const actURL = act => './act.html?id=' + act.id;
const timelineURL = act => './timeline3d.html#act-' + act.id;
const termURL = name => './entries.html?name=' + encodeURIComponent(name);
const volumeID = volume => 'v' + volume.number;
$('.mast nav')?.after(link('./characters.html' + (page === 'act' && params.has('id') ? '?act=' + encodeURIComponent(params.get('id')) : ''), 'home', '角色档案'));

function pendingNotice(pending, videos = []) {
  const note = el('div', 'notice', el('p', '', pending.chapter + ' · ' + pending.act + '（' + pending.version +
    '）正文待补。档案中没有这四幕的观测枢词条和对白原文。'));
  if (videos.length) note.append(el('strong', '', '《主线剧情合集》分 P 目录'),
    el('ol', 'videos', ...videos.map(v => el('li', '', v.part + ' · ' + v.act + '「' + v.title + '」',
      el('small', '', v.duration)))));
  return note;
}

function missing(message, href, label) {
  const notice = el('p', '', message);
  if (page === 'act') {
    notice.setAttribute('role', 'heading');
    notice.setAttribute('aria-level', '1');
  }
  content.append(el('div', 'empty', notice, link(href, 'text-link', label + ' →')));
}

function renderRoute({ volumes, acts, pending, pendingVideos }) {
  const nav = el('nav', 'volumes');
  nav.setAttribute('aria-label', '按卷跳转');
  const line = el('div', 'line');
  const sections = [];
  for (const v of volumes) {
    const items = acts.filter(a => a.volume === v.number);
    const jump = link('#' + volumeID(v), '', el('span', 'num', pad(v.number)),
      el('span', '', v.name), el('small', '', v.region.split(' / ')[0]));
    nav.append(jump);
    const list = el('ol', 'stops');
    const section = el('section', 'volume',
      el('div', 'volume-head',
        el('p', 'eyebrow', 'VOL. ' + pad(v.number), icon('✦'), v.period),
        el('h3', '', v.name, el('span', '', v.region)),
        el('p', '', v.lead)), list);
    section.id = volumeID(v);
    for (const item of items) {
      const interlude = item.chapter === '间章';
      const label = (interlude ? '间章 · ' : '') + item.act;
      list.append(el('li', interlude ? 'interlude' : '',
        link(actURL(item), 'stop', el('span', 'stage', label), el('strong', '', item.title),
          el('small', '', item.region + ' · ' + item.version), icon('→'))));
    }
    if (v === volumes.at(-1)) section.append(pendingNotice(pending, pendingVideos));
    line.append(section);
    sections.push(section);
  }
  content.append(el('aside', 'directory', nav, link('./chapters.html', 'all', '查看章节总表', icon('→'))), line);

  function highlight() {
    const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? sections.at(-1) :
      sections.findLast(s => s.getBoundingClientRect().top < innerHeight * 0.32) || sections[0];
    const selected = nav.querySelector('[aria-current]');
    const active = nav.querySelector('[href="#' + current.id + '"]');
    if (selected === active) return;
    selected?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'location');
  }
  // The fragment target only exists after the catalog arrives.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.classList.contains('volume')) target.scrollIntoView();
  highlight();
  window.addEventListener('scroll', highlight, { passive: true });
  window.addEventListener('resize', highlight);
}

function official(id) {
  return link('https://baike.mihoyo.com/ys/obc/content/' + id + '/detail',
    'text-link', '观测枢 #' + id, icon('↗'));
}

async function renderAct({ volumes, acts, pending, pendingVideos }) {
  const index = acts.findIndex(a => a.id === params.get('id'));
  const act = acts[index];
  if (!act) return missing('这个任务编号不在主线目录里。', './chapters.html', '查章节总表');
  const volume = volumes.find(v => v.number === act.volume);
  const body = (await load(volume.file))[act.id];
  document.title = act.title + ' · ' + act.chapter + ' ' + act.act + ' | 提瓦特纪行';
  const article = el('article', 'prose',
    el('p', 'eyebrow', act.chapter + ' · ' + act.act),
    el('h1', '', act.title),
    el('p', 'meta', act.region + '　·　' + act.version + '　·　', official(act.id), '　',
      link(timelineURL(act), 'text-link', '在 3D 时间线定位', icon('↗'))),
    el('h2', '', act.id === '501207' ? '旅途起点' : '剧情梗概'),
    ...body.paragraphs.map(text => el('p', 'passage', text)));
  if (body.quotes.length) {
    const quotes = el('dl', 'quotes');
    for (const [name, words] of body.quotes) quotes.append(el('dt', '', name), el('dd', '', words));
    article.append(el('h2', '', '对白摘录'), quotes);
  } else {
    article.append(el('p', 'notice', '这份任务词条只收录了任务经过，没有逐句对白。'));
  }
  if (body.hook) article.append(el('h2', '', '本幕留下的线索'), el('p', 'passage', body.hook));
  article.append(el('h2', '', '相关词条'),
    el('div', 'tags', ...body.terms.map(name => link(termURL(name), '', name, icon('↗')))));
  const steps = el('nav', 'steps');
  steps.setAttribute('aria-label', '按主线顺序翻页');
  if (index > 0) steps.append(link(actURL(acts[index - 1]), '',
    el('small', '', '← 上一条'), acts[index - 1].title));
  if (acts[index + 1]) steps.append(link(actURL(acts[index + 1]), 'next',
    el('small', '', '下一条 →'), acts[index + 1].title));
  else article.append(pendingNotice(pending, pendingVideos));
  content.append(el('div', 'crumb',
    link('./#' + volumeID(volume), 'text-link', '← 回到第 ' + volume.number + ' 卷'),
    link('./chapters.html#act-' + act.id, 'text-link', '章节总表　' + pad(index + 1) + ' / ' + acts.length)),
    article, steps);
}

// Keep filters in the URL so returning from a detail page restores the list.
function filters(items, field, label, hint, describe, render) {
  const search = el('input');
  search.type = 'search';
  search.placeholder = hint;
  search.setAttribute('aria-label', hint);
  search.value = params.get('q') || '';
  const select = el('select');
  select.setAttribute('aria-label', label);
  select.add(new Option('全部' + label, ''));
  const values = new Set(items.map(item => item[field]));
  for (const value of values) select.add(new Option(value, value));
  if (values.has(params.get(field))) select.value = params.get(field);
  const reset = el('button', '', '重置');
  reset.type = 'button';
  const total = el('p', 'total');
  total.setAttribute('role', 'status');
  const results = el('div', 'results');
  function refresh(save = true) {
    const query = search.value.trim().toLowerCase();
    const matches = items.filter(item => (!select.value || item[field] === select.value)
      && describe(item).join(' ').toLowerCase().includes(query));
    const state = new URLSearchParams();
    if (query) state.set('q', search.value);
    if (select.value) state.set(field, select.value);
    if (save) history.replaceState(null, '', location.pathname + (state.size ? '?' + state : ''));
    total.textContent = '共 ' + matches.length + ' 条';
    results.replaceChildren(matches.length ? render(matches) :
      el('p', 'empty', '没有找到匹配项。换个关键词，或重置筛选。'));
  }
  search.addEventListener('input', refresh);
  select.addEventListener('change', refresh);
  reset.addEventListener('click', () => {
    search.value = select.value = '';
    refresh();
    search.focus();
  });
  content.append(el('div', 'tools', search, select, reset), total, results);
  refresh(false);
}

function renderChapters({ acts, pending, pendingVideos = [] }) {
  const columns = ['章', '幕', '任务', '区域', '版本', '时间线', '词条 ID'];
  const videoNames = pendingVideos.map(v => [v.part, v.act, v.title].join(' ')).join(' ');
  filters([...acts, pending], 'chapter', '章节', '搜索任务、区域、版本或 ID',
    row => [row.chapter, row.act, row.title || '正文待补 ' + videoNames, row.region, row.version, row.id],
    matches => {
      const rows = el('tbody');
      for (const item of matches) {
        const title = item.id ? link(actURL(item), '', item.title) : '正文待补';
        const locate = item.id ? link(timelineURL(item), 'locate', '3D 定位') : '—';
        if (item.id) locate.setAttribute('aria-label', '3D 定位「' + item.title + '」');
        const cells = [item.chapter, item.act, title, item.region, item.version, locate, item.id || '—'];
        const row = el('tr', item.id ? '' : 'muted', ...cells.map(cell => el('td', '', cell)));
        if (item.id) row.id = 'act-' + item.id;
        rows.append(row);
      }
      const table = el('table', '', el('thead', '', el('tr', '',
        ...columns.map(c => el('th', '', c)))), rows);
      table.setAttribute('aria-label', '主线章节总表');
      return matches.includes(pending) ? el('div', '', table, pendingNotice(pending, pendingVideos)) : table;
    });

  function locateRow() {
    $('tbody [aria-current]')?.removeAttribute('aria-current');
    const row = document.getElementById(location.hash.slice(1));
    if (!row?.matches('tbody tr')) return;
    row.setAttribute('aria-current', 'location');
    row.querySelector('a').focus({ preventScroll: true });
    row.scrollIntoView({ block: 'center' });
  }
  locateRow();
  window.addEventListener('hashchange', locateRow);
}

async function renderEntries({ acts }) {
  const terms = await load('./data/terms.json');
  if (!params.has('name')) {
    filters(terms, 'kind', '类别', '搜索人物、别称或世界观',
      t => [t.name, ...t.aliases, t.profile?.title, t.profile?.group, t.text],
      matches => el('div', 'cards', ...matches.map(t => link(termURL(t.name), 'card',
        el('small', '', t.kind + '　·　' + t.acts.length + ' 条关联'), icon('→'),
        el('strong', '', t.name), el('span', '', t.profile?.title || t.aliases.join(' · ') || '主线线索')))));
    return;
  }
  const term = terms.find(t => t.name === params.get('name'));
  if (!term) return missing('没有收录这个词条。', './entries.html', '浏览全部词条');
  document.title = term.name + ' · ' + term.kind + ' | 提瓦特纪行';
  const article = el('article', 'prose',
    el('p', 'eyebrow', term.kind), el('h2', 'term-name', term.name));
  if (term.profile) {
    const { id, title, group } = term.profile;
    article.append(el('p', 'meta', title + '　·　' + group + '　·　', official(id)));
  }
  if (term.aliases.length) article.append(el('p', 'meta', '相关称呼　' + term.aliases.join('、')));
  article.append(el('p', 'passage', term.text), el('h3', '', '关联任务 · ' + term.acts.length));
  const list = el('ol', 'related');
  for (const item of acts.filter(a => term.acts.includes(a.id))) {
    list.append(el('li', '', link(actURL(item), '', el('small', '', item.chapter + ' · ' + item.act),
      el('strong', '', item.title), icon('→'))));
  }
  article.append(list);
  content.className = 'term';
  content.append(link('./entries.html', 'text-link', '← 全部词条'), article);
}

async function start() {
  statusLine.textContent = '正在翻开档案…';
  statusLine.hidden = false;
  const catalog = await load('./data/catalog.json');
  $('#date').textContent = catalog.date;
  await ({ index: renderRoute, chapters: renderChapters, act: renderAct, entries: renderEntries })[page](catalog);
  statusLine.hidden = true;
}

start().catch(error => {
  console.error(error);
  const retry = el('button', '', '重新加载');
  retry.addEventListener('click', () => location.reload());
  statusLine.replaceChildren(location.protocol === 'file:' ?
    '请从静态网站打开本页，浏览器无法直接读取本地 JSON。' : '档案暂时无法读取，请检查网络后重试。', retry);
});
