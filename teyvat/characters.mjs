const $ = selector => document.querySelector(selector);
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const actId = new URLSearchParams(location.search).get('act');
const actURL = id => './act.html?id=' + encodeURIComponent(id);
const blank = '未收录';
const show = s => !s || s === '——' ? blank : s;
const roster = $('#roster'), drawer = $('#drawer'), profile = $('#profile');
const query = $('#query'), region = $('#region'), element = $('#element');
const mobile = matchMedia('(max-width: 800px)');

const paths = {
  风: 'M2 10h11a3.5 3.5 0 1 0-3.5-3.5M4 14h13a4 4 0 1 0-3.9-5M2 18h9a2.5 2.5 0 1 1-2.5 2.5',
  水: 'M12 2C10 6 4 11 4 15a8 8 0 0 0 16 0c0-4-6-9-8-13ZM8 15q0 3 3 4',
  火: 'M12 22a8 8 0 0 1-7-12q0 3 3 3c4-3-1-6 4-11 0 6 6 6 5 11q3-1 2-5c6 10-3 14-7 14Zm0 0q-5-2 0-7 5 5 0 7Z',
  雷: 'M14 2 4 14h7l-2 8 11-13h-8Z',
  冰: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3.5-1 .5-4M4 13l3.5 1 .5 4M20 11l-3.5-1-.5-4M20 13l-3.5 1-.5 4',
  岩: 'M12 2 2 12l10 10 10-10ZM12 7l-5 5 5 5 5-5-5-5Zm0 0V2m0 20v-5m5-5h5',
  草: 'M4 16C1 5 16 7 21 2c0 9-1 20-14 17M3 22 16 10M9 16v-4m2 2h4',
  star: 'M12 2c2 8 2 8 10 10-8 2-8 2-10 10C10 14 10 14 2 12c8-2 8-2 10-10Z',
  pin: 'M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  sword: 'm3 21 5-5m-4-4 8 8m-5-5L18 3l3 0v3L9 17',
  book: 'M12 6C8 3 5 4 2 4v15q6-1 10 2 4-3 10-2V4c-3 0-6-1-10 2v15',
  people: 'M8 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM1 21q1-7 7-7t7 7M15 5a4 4 0 1 1 0 8m2 2q5 0 6 6',
  arrow: 'm9 5 7 7-7 7',
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.star}"/></svg>`;
}
const regions = ['蒙德城', '璃月港', '稻妻城', '须弥城', '枫丹廷', '纳塔', '至冬', '未知', blank];
const label = p => p.variant ? p.variant + ' · ' + p.element : p.title;
const seal = p => `<span class="seal" aria-hidden="true">${esc(label(p)[0])}</span>`;
let people, byId, tasks, acts, current, initial;

function fill(select, options) {
  for (const value of new Set(options)) select.add(new Option(value, value));
}

function listPeople(reveal = false) {
  const term = query.value.trim();
  const matches = people.filter(p =>
    (!region.value || region.value === show(p.region)) &&
    (!element.value || element.value === show(p.element)) &&
    [p.title, p.variant, p.epithet, p.identity, p.affiliation, p.id].some(s => s.includes(term)));
  $('#count').textContent = matches.length === people.length ? people.length + ' 条' : matches.length + ' / ' + people.length;
  $('#list').innerHTML = matches.map(p =>
    `<a class="person" href="#${p.id}" data-element="${esc(p.element)}" ${p === current ? 'aria-current="page"' : ''}>
      ${seal(p)}<span>${esc(label(p))}<small>${esc(show(p.epithet))}</small></span>${icon(p.element)}
    </a>`).join('') || '<p class="empty">没有匹配的角色<br><button id="reset">清空筛选</button></p>';
  if ($('#reset')) $('#reset').onclick = reset;
  if (reveal) revealCurrent();
}

function revealCurrent() {
  const active = $('#list [aria-current]');
  if (active) {
    const list = $('#list');
    const y = active.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (y < 0 || y + active.offsetHeight > list.clientHeight) list.scrollTop += y - list.clientHeight / 3;
  }
}

function reset() {
  query.value = region.value = element.value = '';
  listPeople(true);
}

function renderCast() {
  if (!actId) return people.find(p => p.title === '温迪') || people[0];
  const box = $('#cast');
  box.hidden = false;
  const act = acts.find(a => a.id === actId);
  if (!act) {
    box.innerHTML = '<p>主线目录没有这条任务。<a href="./chapters.html">查看章节总表 →</a></p>';
    return;
  }
  const cast = people.filter(p => p.tasks.includes(act.id));
  box.innerHTML = `<a href="${actURL(act.id)}">← ${esc(act.chapter)} ${esc(act.act)}「${esc(act.title)}」</a>` +
    (cast.length ? `<div><span>本幕署名 · ${cast.length}</span>${cast.map(p =>
      `<a href="#${p.id}">${esc(label(p))}</a>`).join('')}</div>` :
      '<p>这条任务没有匹配到角色署名。未署名不代表没有出场。</p>');
  return cast[0];
}

function hero(p) {
  const facts = [['身份', p.identity], ['所属', p.affiliation], ['生日', p.birthday], ['命之座', p.constellation]];
  const stars = { 五星: 5, 四星: 4 }[p.stars] || 0;
  const first = acts.find(a => p.tasks.includes(a.id));
  return `<section class="paper bio" data-element="${esc(p.element)}">
    <div class="hero">
      <div class="sky"></div><div class="orbit" aria-hidden="true">${icon(p.element)}</div>
      <div class="intro">
        ${stars ? `<div class="stars" aria-label="${esc(p.stars)}">${'★'.repeat(stars)}</div>` : ''}
        <div class="name"><h2>${esc(label(p))}</h2><span aria-label="称号">${esc(show(p.epithet))}</span></div>
        <div class="traits">
          <span title="所属地区">${icon('pin')}${esc(show(p.region))}</span>
          <span title="元素">${icon(p.element)}${esc(show(p.element))}</span>
          <span title="武器">${icon('sword')}${esc(show(p.weapon))}</span>
        </div>
        ${first ? `<a class="source" href="./chapters.html#act-${first.id}">${icon('book')}首条主线署名 · ${esc(first.chapter)} ${esc(first.act)} <span aria-hidden="true">↗</span></a>` :
          '<p class="no-main">主线任务中暂无署名</p>'}
      </div>
    </div>
    <dl>${facts.map(([k,v]) => `<div><dt>${k}</dt><dd>${esc(show(v))}</dd></div>`).join('')}</dl>
  </section>`;
}

function panelTitle(symbol, title, count) {
  return `<div class="heading">${icon(symbol)}<h2>${title}</h2><span>${count}</span></div>`;
}

function renderTasks(p, peer) {
  const box = $('#appearances');
  const ids = peer ? p.tasks.filter(id => peer.tasks.includes(id)) : p.tasks;
  box.innerHTML = panelTitle('book', peer ? '共同任务' : '出场章节', ids.length);
  if (peer) {
    box.insertAdjacentHTML('beforeend', `<p class="note">与${esc(label(peer))}共同署名 · <button id="clear-peer">查看全部出场</button></p>`);
    $('#clear-peer').onclick = () => showTasks();
  }
  if (!ids.length) {
    box.insertAdjacentHTML('beforeend', '<p class="empty">任务对话中未匹配到该词条名的署名。<br>别名、提及和无署名出场未计入。</p>');
    return;
  }
  box.insertAdjacentHTML('beforeend', `<p class="note">按对话署名统计，每个任务只计一次。主线可点开阅读。</p><div class="filters">
    <select id="type" aria-label="任务类型"><option value="">全部任务</option></select>
    <select id="chapter" aria-label="出场章节"><option value="">全部章节</option></select>
    </div><div id="tasks"></div>`);
  const type = $('#type'), chapter = $('#chapter');
  fill(type, ids.flatMap(id => tasks[id].group));
  const byType = () => ids.filter(id => !type.value || tasks[id].group.includes(type.value));
  function draw() {
    const visible = byType().filter(id => !chapter.value || tasks[id].chapter === chapter.value);
    $('#appearances .heading span').textContent = visible.length;
    $('#tasks').innerHTML = visible.map(id => {
      const t = tasks[id];
      const meta = [...t.group, t.version && '版本 ' + t.version].filter(Boolean).join(' · ');
      const title = `<span>${esc(t.title)}<small>${esc(meta)}</small></span>`;
      return t.group.includes('魔神任务')
        ? `<a class="task" href="${actURL(id)}">${title}${icon('arrow')}</a>`
        : `<div class="task">${title}</div>`;
    }).join('');
    limit($('#tasks'), 6, '任务');
  }
  type.onchange = () => {
    chapter.length = 1;
    fill(chapter, byType().map(id => tasks[id].chapter).filter(Boolean));
    chapter.disabled = chapter.length === 1;
    draw();
  };
  chapter.onchange = draw;
  type.onchange();
}

function showTasks(peer) {
  renderTasks(current, peer);
  const heading = $('#appearances h2');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  $('#appearances').scrollIntoView({ block: 'start' });
}

function limit(container, n, label) {
  const rows = [...container.children].slice(n);
  if (!rows.length) return;
  const button = document.createElement('button');
  button.className = 'more';
  container.append(button);
  function toggle(expanded) {
    for (const row of rows) row.hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? '收起' : '再看 ' + rows.length + ' 条' + label;
    button.onclick = () => toggle(!expanded);
  }
  toggle(false);
}

function renderPeers(p) {
  const ids = new Set(p.tasks);
  const peers = people.filter(q => q !== p).map(q => ({
    q, quote: p.quotes[q.id], linked: p.related.includes(q.id),
    shared: q.tasks.filter(id => ids.has(id)).length,
  })).filter(x => x.shared || x.quote || x.linked)
    .sort((a,b) => Number(!!b.quote) - Number(!!a.quote) || b.shared - a.shared);
  const box = $('#relations');
  box.innerHTML = panelTitle('people', '角色关系', peers.length);
  if (!peers.length) {
    box.insertAdjacentHTML('beforeend', '<p class="empty">暂未匹配到其他角色的词条关联、语音或共同任务。</p>');
    return;
  }
  box.insertAdjacentHTML('beforeend', `
    <p class="note">${Object.keys(p.quotes).length ? esc(p.title) + '的语音摘录。' : ''}共同任务仅表示双方均有署名。</p>
    <div id="peers">${peers.map(({q,quote,linked,shared}) => `
      <article data-element="${esc(q.element)}">
        <div class="peer">
          <a class="peer-name" href="#${q.id}" title="切换档案">${seal(q)}${esc(label(q))}</a>
          ${linked ? '<span class="peer-entry">词条关联</span>' : ''}
          ${shared ? `<button class="shared" data-peer="${q.id}">共同任务 ${shared}</button>` : ''}
        </div>
        ${quote ? `<blockquote>${esc(quote)}</blockquote>` : ''}
      </article>`).join('')}</div>`);
  limit($('#peers'), 3, '关系');
}

function route(event) {
  current = location.hash ? byId.get(location.hash.slice(1)) : initial;
  drawer.close();
  $('#cast [aria-current]')?.removeAttribute('aria-current');
  if (current) $('#cast a[href="#' + current.id + '"]')?.setAttribute('aria-current', 'page');
  $('#list [aria-current]')?.removeAttribute('aria-current');
  const anchor = current && $('#list a[href="#' + current.id + '"]');
  if (current && !anchor) reset();
  else if (anchor) {
    anchor.setAttribute('aria-current', 'page');
    revealCurrent();
  }
  window.scrollTo(0, 0);
  document.title = (current ? label(current) + ' · ' : '') + '角色档案 · 提瓦特纪行';
  const detail = $('#detail');
  if (!current) {
    detail.innerHTML = `<p class="paper empty">${location.hash ? '未找到这份角色档案。' : ''}<a href="./characters.html">浏览全部角色 →</a></p>`;
    return;
  }
  detail.innerHTML = hero(current) + '<div class="panels"><section id="appearances" class="paper"></section><section id="relations" class="paper"></section></div>';
  renderTasks(current);
  renderPeers(current);
  $('#relations').onclick = event => {
    const button = event.target.closest('[data-peer]');
    if (button) showTasks(byId.get(button.dataset.peer));
  };
  if (event) profile.focus({ preventScroll: true });
}

function layout() {
  drawer.close();
  if (mobile.matches) drawer.append(roster);
  else profile.before(roster);
  listPeople(true);
}

async function load(file) {
  const response = await fetch(file);
  if (!response.ok) throw Error(response.status);
  return response.json();
}

$('.skip').onclick = () => profile.focus();
$('#detail').innerHTML = '<p role="status">正在读取角色档案…</p>';
try {
  [{ people, tasks }, { acts }] = await Promise.all([load('./characters.json'), load('./data/catalog.json')]);
  byId = new Map(people.map(p => [p.id,p]));
  const rank = p => regions.indexOf(show(p.region));
  people.sort((a,b) => rank(a) - rank(b) || Number(a.id) - Number(b.id));
  fill(region, people.map(p => show(p.region)));
  fill(element, people.map(p => show(p.element)));
  for (const el of [query, region, element]) el.oninput = () => { listPeople(); $('#list').scrollTop = 0; };
  $('#choose').disabled = false;
  $('#choose').textContent = '角色名录 · ' + people.length;
  $('#choose').onclick = () => { drawer.showModal(); listPeople(true); };
  $('#close').onclick = () => drawer.close();
  $('#list').addEventListener('click', e => {
    if (e.target.closest('[aria-current]')) drawer.close();
  });
  mobile.addEventListener('change', layout);
  initial = renderCast();
  layout();
  route();
  window.addEventListener('hashchange', route);
} catch {
  $('#detail').innerHTML = '<p class="paper empty" role="alert">档案读取失败，请从静态网站打开本页。<button>重新加载</button></p>';
  $('#detail button').onclick = () => location.reload();
}
