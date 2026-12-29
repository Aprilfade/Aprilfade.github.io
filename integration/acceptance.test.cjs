'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('./build.cjs');
const { html, read, memory, page } = require('./page.cjs');

const ids = ['research', 'mod', 'ai'];
const key = 'home.projectCards';
const open = (p, id) => p.card(id).querySelector('.project-open');
const star = (p, id) => p.card(id).querySelector('.project-favorite');
const press = (el, key, extra) => el.fire('keydown', { key, ...extra }).defaultPrevented;
function visible(p, expected) {
  const cards = p.doc.querySelectorAll('#archive .archive-card');
  assert.equal(cards.length, 3);
  assert.deepEqual(cards.filter(c => !c.hidden).map(c => c.querySelector('.project-open').dataset.project), expected);
  assert.deepEqual([...p.api.getState().visible], expected);
  assert.equal(p.id('projectReset').hidden, !!expected.length);
}

test('file 整页执行构建产物，复用唯一查找框和三张原卡', () => {
  const bundle = build();
  assert.ok(read('assets/integration.js').replace(/\r\n/g, '\n') === bundle, '静态产物与源码不一致');
  const p = page();
  assert.equal(p.location.protocol, 'file:');
  assert.ok(p.api && p.integration.mount({}) === p.api);
  assert.equal(p.id('projectShelf').hidden, false);
  assert.equal(p.doc.querySelectorAll('#archive input[type="search"]').length, 1);
  assert.equal(p.doc.querySelectorAll('#archive .repo-link').length, 4);
  assert.equal(p.doc.querySelectorAll('.project-open').length, 3);
  assert.equal(p.doc.querySelectorAll('.project-favorite').length, 3);
  assert.equal(p.doc.querySelectorAll('#projectReading').length, 1);
  assert.equal(p.id('archiveCount').textContent, '4 个仓库 · 3 个项目');
  assert.deepEqual(p.id('projectView').options.map(o => o.value).sort(),
    ['', 'favorites', 'group:AI 工具', 'group:PCM26', 'recent']);
  visible(p, ids);
  for (const id of ids) {
    const title = p.card(id).querySelector('.archive-title').textContent;
    assert.equal(star(p, id).getAttribute('aria-label'), '收藏 ' + title);
    assert.equal(star(p, id).getAttribute('aria-pressed'), 'false');
  }
});

test('分组与名称排序保留节点，键盘只定位可见项目，Esc 还原', () => {
  const p = page({ mobile: true });
  const [research, mod, ai] = ids.map(id => open(p, id));
  const input = p.id('archiveSearch');
  const url = p.location.href;
  p.change('projectOrder', 'name');
  visible(p, ['ai', 'research', 'mod']);
  assert.ok(press(input, 'Escape'));
  visible(p, ids);
  assert.equal(p.api.getState().order, '');
  p.change('projectOrder', 'name-desc');
  p.change('projectView', 'group:PCM26');
  visible(p, ['mod', 'research']);
  assert.ok(press(research, '/') && p.doc.activeElement === input);
  assert.ok(press(input, 'Enter') && p.doc.activeElement === mod);
  assert.ok(!press(mod, 'ArrowDown', { isComposing: true }));
  assert.ok(!press(mod, 'End', { ctrlKey: true }));
  assert.ok(press(mod, 'ArrowDown') && p.doc.activeElement === research);
  assert.ok(press(research, 'Home') && p.doc.activeElement === mod);
  assert.ok(press(mod, 'End') && p.doc.activeElement === research);
  assert.ok(press(research, 'ArrowUp') && p.doc.activeElement === mod);
  p.search('ＡＩ　工具');
  visible(p, []);
  p.change('projectView', 'group:AI 工具');
  visible(p, ['ai']);
  assert.ok(press(input, 'Enter') && p.doc.activeElement === ai);
  p.id('archiveClear').click();
  visible(p, ids);
  assert.equal(p.location.href, url);
  assert.deepEqual([...p.api.getState().recent], []);
});

test('原全文查找、档案摘录和证据锚点可往返，保留查找与焦点', () => {
  const p = page();
  p.search('PCM 02 Mod');
  visible(p, []);
  assert.ok(!press(p.id('archiveSearch'), 'Enter'));
  p.search('GetData');
  visible(p, ['mod']);
  assert.ok(!p.id('archiveMore').hidden);
  p.id('archiveMore').click();
  visible(p, ['research', 'mod']);
  assert.ok(p.doc.activeElement === open(p, 'research'));
  p.change('projectView', 'group:PCM26');
  p.search('ＡｄｄＩｎｔｅｒｆａｃｅ');
  visible(p, ['research']);
  const link = p.card('research').querySelector('a[href="#timelineDetails4"]');
  assert.ok(!link.hidden);
  assert.match(p.id('archiveMatch-research').textContent, /AddInterface/);
  assert.equal(open(p, 'research').getAttribute('aria-describedby'), 'archiveMatch-research');
  link.click();
  p.flush();
  assert.equal(p.location.hash, '#timelineDetails4');
  assert.ok(p.id('timelineDetails4').closest('.timeline-item').classList.contains('is-open'));
  p.history.back();
  p.flush();
  assert.equal(p.location.hash, '#archive');
  assert.ok(p.doc.activeElement === link);
  assert.equal(p.api.getState().scope, 'group:PCM26');
  assert.equal(p.api.getState().query, 'ＡｄｄＩｎｔｅｒｆａｃｅ');
  assert.deepEqual([...p.api.getState().recent], ['research']);
  p.search('Aprilfade/EXEsystem');
  assert.ok(press(p.id('archiveSearch'), 'Enter'));
  assert.match(p.doc.activeElement.href, /\/Aprilfade\/EXEsystem$/i);
});

test('小屏三份档案按实际章节跳转，Tab 循环和 Esc 回焦保留原锚点', () => {
  const p = page({ mobile: true, hash: '#projectNotes' });
  const menu = p.id('projectReading');
  for (const id of ids) {
    const trigger = open(p, id);
    trigger.click();
    assert.equal(p.api.getState().selectedId, id);
    assert.equal(p.id('codexTitle').textContent, p.card(id).querySelector('.archive-title').textContent);
    assert.equal(p.id('codexModal').getAttribute('aria-hidden'), 'false');
    assert.ok(!menu.hidden && !menu.value);
    const headings = p.id('codexContent').querySelectorAll('h3');
    assert.equal(headings.length, id === 'research' ? 3 : 2);
    assert.deepEqual(menu.options.slice(2).map(o => o.textContent), headings.map(h => h.textContent));
    const last = p.id('codexContent').querySelector('a[href]') || p.doc.querySelector('.codex-close');
    menu.focus();
    assert.ok(press(menu, 'Tab', { shiftKey: true }) && p.doc.activeElement === last);
    assert.ok(press(last, 'Tab') && p.doc.activeElement === menu);
    for (const heading of [...headings, p.id('codexTitle')]) {
      assert.ok(menu.options.some(o => o.value === heading.id));
      p.change('projectReading', heading.id);
      assert.ok(p.doc.activeElement === heading);
      assert.equal(heading.scrolled.block, 'start');
      assert.equal(p.location.hash, '#projectNotes');
    }
    assert.ok(press(p.doc.activeElement, 'Escape'));
    p.flush();
    assert.equal(p.id('codexModal').getAttribute('aria-hidden'), 'true');
    assert.ok(p.doc.activeElement === trigger);
  }
  assert.equal(p.api.getState().recent.length, 3);
  assert.equal(p.id('chapter-research-1'), null);
});

test('前进重开已筛掉的档案时回焦查找框，拒绝历史写入仍能关闭', () => {
  const p = page();
  open(p, 'research').click();
  p.history.back();
  p.flush();
  p.search('DeepSeek');
  visible(p, ['ai']);
  p.history.forward();
  p.flush();
  assert.equal(p.id('projectReading').options.at(-1).textContent, '研究边界');
  p.doc.querySelector('.codex-close').click();
  p.flush();
  assert.ok(p.doc.activeElement === p.id('archiveSearch'));
  p.history.pushState = () => { throw Error('history unavailable'); };
  open(p, 'ai').click();
  p.change('projectReading', 'chapter-ai-2');
  assert.equal(p.doc.activeElement.textContent, '工作原则');
  assert.ok(press(p.doc.activeElement, 'Escape'));
  assert.ok(p.doc.activeElement === open(p, 'ai'));
  visible(p, ['ai']);
});

test('收藏跨页恢复，筛选中取消收藏后空态可复位', () => {
  const storage = memory();
  const p = page({ storage });
  p.change('projectView', 'favorites');
  visible(p, []);
  assert.match(p.id('projectReset').textContent, /还没有收藏/);
  p.id('projectReset').click();
  assert.ok(p.doc.activeElement === p.id('projectNotes'));
  for (const id of ['mod', 'ai']) star(p, id).click();
  const saved = JSON.parse(storage.getItem(key));
  assert.equal(saved.version, 2);
  assert.deepEqual(saved.favorites.map(x => x.id), ['mod', 'ai']);
  assert.deepEqual(saved.recent, []);
  const q = page({ storage });
  q.change('projectView', 'favorites');
  visible(q, ['mod', 'ai']);
  assert.equal(star(q, 'ai').getAttribute('aria-pressed'), 'true');
  q.search('Mod Template');
  visible(q, ['mod']);
  star(q, 'mod').click();
  visible(q, []);
  assert.ok(q.doc.activeElement === q.id('projectView'));
  assert.deepEqual([...q.api.getState().favorites], ['ai']);
  assert.equal(q.id('shelfCount').textContent, '收藏 1 · 最近浏览 0');
  q.id('projectReset').click();
  visible(q, ids);
  assert.equal(star(q, 'mod').getAttribute('aria-pressed'), 'false');
});

test('旧收藏按真实名称迁移，最近浏览去重、排序、清空不影响收藏', () => {
  const storage = memory();
  storage.setItem(key, JSON.stringify({ version: 1, favorites: ['PCM26 新机制 Mod'], recent: [
    { name: 'PCM26 逆向研究', viewedAt: 1 }, { name: 'AI 工具与自动化', viewedAt: 2 }
  ] }));
  const p = page({ storage });
  p.change('projectView', 'recent');
  visible(p, ['ai', 'research']);
  assert.equal(p.id('projectOrder').disabled, true);
  const details = p.card('research').querySelector('details');
  details.open = true;
  details.fire('toggle');
  visible(p, ['research', 'ai']);
  assert.equal(JSON.parse(storage.getItem(key)).version, 2);
  assert.equal(p.id('clearRecent').hidden, false);
  p.id('clearRecent').click();
  visible(p, []);
  assert.ok(p.doc.activeElement === p.id('projectView'));
  assert.match(p.id('projectReset').textContent, /还没有浏览记录/);
  assert.ok(p.id('clearRecent').hidden);
  const saved = page({ storage }).api.getState();
  assert.deepEqual([...saved.recent], []);
  assert.deepEqual([...saved.favorites], ['mod']);
});

test('存储拒读、损坏或拒写时保留原值和本页操作', () => {
  const denied = memory();
  denied.getItem = () => { throw Error('storage denied'); };
  const broken = memory();
  broken.setItem(key, 'not JSON');
  for (const storage of [denied, broken]) {
    const p = page({ storage });
    assert.equal(p.api.getState().storage, 'memory');
    assert.match(p.id('shelfNotice').textContent, /仅在本页有效/);
    star(p, 'research').click();
    open(p, 'ai').click();
    assert.deepEqual([...p.api.getState().favorites], ['research']);
    assert.deepEqual([...p.api.getState().recent], ['ai']);
  }
  assert.equal(broken.getItem(key), 'not JSON');
  const storage = memory();
  const p = page({ storage });
  star(p, 'mod').click();
  const original = storage.getItem(key);
  storage.setItem = () => { throw Error('quota'); };
  star(p, 'ai').click();
  assert.equal(p.api.getState().storage, 'memory');
  assert.deepEqual([...p.api.getState().favorites], ['mod', 'ai']);
  assert.match(p.id('shelfNotice').textContent, /写入失败/);
  assert.equal(storage.getItem(key), original);
});

test('没有日期时仅呈现三张卡的当前状态和原说明', () => {
  const p = page();
  assert.deepEqual(JSON.parse(p.id('projectReleases').textContent), []);
  assert.equal(p.api.releases().counts.total, 0);
  assert.match(p.id('digestNotice').textContent, /暂无注明日期的更新/);
  const rows = p.id('digestEntries').children;
  assert.equal(rows.length, 6);
  ids.forEach((id, i) => {
    const text = selector => p.card(id).querySelector(selector).textContent.trim();
    assert.equal(rows[i * 2].textContent, text('.archive-title') + ' · ' + text('.project-state'));
    assert.equal(rows[i * 2 + 1].textContent, text('.archive-desc'));
  });
  assert.doesNotMatch(p.id('digestEntries').textContent, /\d{4}-\d{2}-\d{2}|已发布/);
});

test('仅在内存注入日期样例，摘要支持查询并拒绝无效日期、状态和未知项目', () => {
  const sample = { project: 'mod', date: '2000-02-29', status: 'published', summary: '<b>测试</b>' };
  const plan = { project: 'ai', date: '9999-12-31', status: 'planned', summary: '测试计划' };
  const p = page({ releases: JSON.stringify([plan, sample]) });
  assert.equal(p.api.releases().counts.total, 2);
  assert.equal(p.api.releases({ project: 'mod', status: 'published' }).entries[0].summary, sample.summary);
  assert.equal(p.api.releases({ from: '2001-01-01' }).counts.planned, 1);
  const list = p.id('digestEntries');
  assert.match(list.textContent, /2000-02-29 · 已发布 · <b>测试<\/b>/);
  assert.equal(list.querySelector('b'), null);
  assert.throws(() => p.api.releases({ status: 'unknown' }), { code: 'INVALID_QUERY' });
  assert.throws(() => p.api.releases({ date: '2001-02-29' }), { code: 'INVALID_QUERY' });
  for (const releases of ['{', ...[
    { date: '2001-02-29' }, { project: 'other' }, { date: undefined },
    { status: 'planned' }, { date: plan.date }
  ].map(changes => JSON.stringify([{ ...sample, ...changes }]))]) {
    const bad = page({ releases });
    assert.match(bad.id('digestNotice').textContent, /无法核实/);
    assert.equal(bad.api.releases().counts.total, 0);
    assert.doesNotMatch(bad.id('digestEntries').textContent, /测试/);
    visible(bad, ids);
  }
});

test('原锚点和 PCM26 文件、目录及进度入口可达，返回保留项目查找', () => {
  assert.match(html, /id="pcm26File"[^>]*href="\.\/pcm26\/index.html"/);
  const dossier = read('pcm26/index.html');
  assert.match(dossier, /id="progress"/);
  for (const hosted of [false, true]) {
    const p = page({ hosted });
    for (const a of p.doc.querySelectorAll('a[href^="#"]')) assert.ok(p.id(a.hash.slice(1)), a.hash);
    for (const [, id] of dossier.matchAll(/href="\.\.\/index\.html#([^"]+)"/g)) assert.ok(p.id(id), id);
    const base = new URL(hosted ? './pcm26/' : './pcm26/index.html', p.location).href;
    assert.ok(p.id('pcm26File').hidden);
    assert.equal(p.card('mod').querySelector('.archive-detail-link').href, base + '#progress');
    const link = p.card('research').querySelector('.archive-detail-link');
    assert.equal(link.href, base);
    link.fire('click', { ctrlKey: true });
    assert.deepEqual([...p.api.getState().recent], []);
    p.search('AddInterface');
    assert.ok(!link.click().defaultPrevented);
    assert.deepEqual([...p.api.getState().recent], ['research']);
    const back = page({ session: p.session, earlier: 2, hash: '#projectNotes', hosted });
    assert.equal(back.id('archiveSearch').value, 'AddInterface');
    visible(back, ['research']);
  }
});

test('整合脚本缺失时旧查找、项目弹窗和静态档案链接仍可用', () => {
  const p = page({ withoutBundle: true });
  assert.equal(p.api, undefined);
  assert.ok(p.id('projectShelf').hidden && p.id('projectReading').hidden);
  p.search('Mod Template');
  assert.ok(!p.card('mod').hidden && p.card('ai').hidden && p.card('research').hidden);
  open(p, 'mod').click();
  assert.equal(p.id('codexTitle').textContent, 'PCM26 新机制 Mod');
  assert.match(p.id('codexContent').querySelector('a[href]').href, /\/pcm26\/index.html#progress$/);
  assert.ok(press(p.doc.activeElement, 'Escape'));
  p.flush();
  assert.ok(p.doc.activeElement === open(p, 'mod'));
});
