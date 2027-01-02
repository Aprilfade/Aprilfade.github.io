import { paintSky } from './sky.js';
import { mapChapters } from './chapters.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), toolbar = document.querySelector('.toolbar'), dialog = document.querySelector('dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const two = n => String(n).padStart(2, '0');
let scene, night = true, moving = !reduced.matches;
try { night = localStorage.getItem('timeline3d-mode') !== 'day'; } catch {}

function setMode(mode) {
  night = mode === 'night';
  document.documentElement.dataset.mode = mode;
  document.querySelector('meta[name="theme-color"]').content = night ? '#0c162b' : '#d8ebec';
  document.querySelectorAll('[data-theme]').forEach(b => b.setAttribute('aria-pressed', b.dataset.theme === mode));
  paintSky($('sky'), night);
  scene?.setNight(night);
}
function setMotion(enabled) {
  moving = enabled;
  const button = $('motion');
  button.title = moving ? '暂停动画' : '播放动画';
  button.setAttribute('aria-label', button.title);
  button.querySelector('path').setAttribute('d', moving ? 'M8 6v12m8-12v12' : 'M7 5v14l11-7Z');
  scene?.setMotion(moving);
}
setMode(night ? 'night' : 'day');
new ResizeObserver(() => paintSky($('sky'), night)).observe(document.body);
document.querySelectorAll('[data-theme]').forEach(button => {
  button.onclick = () => {
    setMode(button.dataset.theme);
    try { localStorage.setItem('timeline3d-mode', button.dataset.theme); } catch {}
  };
});
$('motion').onclick = () => setMotion(!moving);
reduced.onchange = () => setMotion(!reduced.matches);
if (matchMedia('(pointer: coarse)').matches) $('zoomHint').textContent = '双指缩放';

async function loadJSON(file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function start() {
  const [details, catalog] = await Promise.all([loadJSON('./chapters.json'), loadJSON('../data/catalog.json')]);
  const chapters = mapChapters(details, catalog);

  const entries = chapters.flatMap((c, index) => c.acts.map(act => ({ act, index })));
  const last = chapters.length - 1;
  let selected = 0, shown = -1, current = 0, pinned;
  const labels = chapters.map((c, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'region';
    button.dataset.id = c.id;
    button.setAttribute('aria-label', c.name + ' · ' + c.chapter + '，' + c.motif);
    const subtitle = document.createElement('small');
    subtitle.textContent = c.chapter;
    button.append(c.name, subtitle);
    button.onclick = () => select(i);
    button.onpointerenter = e => { if (e.pointerType === 'mouse') preview(i); };
    button.onpointerleave = () => preview(-1);
    $('regions').append(button);
    return button;
  });
  const halos = chapters.map(() => $('halos').appendChild(document.createElement('div')));

  function showChapter(i) {
    if (i === shown) return;
    shown = i;
    const c = chapters[i];
    $('journal').dataset.chapter = c.id;
    for (const key of ['name', 'intro', 'chapter', 'english']) $(key).textContent = c[key];
    $('number').textContent = two(i + 1) + ' / ' + two(chapters.length);
    $('acts').replaceChildren(...c.acts.map(act => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'act-' + act.id;
      if (act === pinned) button.setAttribute('aria-current', 'location');
      button.setAttribute('aria-haspopup', 'dialog');
      const label = document.createElement('small');
      label.textContent = (act.chapter === c.chapter ? '' : act.chapter + ' · ') + act.act;
      const arrow = $('next').firstElementChild.cloneNode(true);
      button.append(label, act.title, arrow);
      button.onclick = () => {
        current = entries.findIndex(e => e.act.id === act.id);
        showEntry();
        dialog.showModal();
      };
      li.append(button);
      return li;
    }));
    $('pending').hidden = !c.pending;
    $('pending').textContent = c.pending ? c.pending.act + '（' + c.pending.version + '）正文待补，档案中暂无观测枢词条。' : '';
  }

  function showEntry() {
    const { act } = entries[current];
    $('actChapter').textContent = act.chapter + ' · ' + act.act;
    $('readAct').href = './act.html?id=' + act.id;
    $('locateAct').href = './chapters.html#act-' + act.id;
    for (const field of ['Title', 'Region', 'Version', 'Id']) $('act' + field).textContent = act[field.toLowerCase()];
    $('progress').textContent = two(current + 1) + ' / ' + entries.length;
    $('earlier').disabled = current === 0;
    $('later').disabled = current === entries.length - 1;
  }
  $('earlier').onclick = () => { current--; showEntry(); };
  $('later').onclick = () => { current++; showEntry(); };
  dialog.onclose = () => {
    const { index, act } = entries[current];
    select(index, pinned && act);
    const item = chapters[index].acts.indexOf(act);
    $('acts').children[item].firstElementChild.focus();
  };

  function highlight(i, locked) {
    labels.forEach((label, j) => {
      label.classList.toggle('preview', i === j && !locked);
      label.setAttribute('aria-pressed', selected === j);
      label.tabIndex = selected === j ? 0 : -1;
    });
    showChapter(i);
    scene?.highlight(i, locked);
  }
  function preview(i) {
    if (dialog.open) return;
    const target = i < 0 ? selected : i;
    if (target !== shown) highlight(target, false);
  }
  function select(i, act) {
    if (pinned !== act) shown = -1;
    pinned = act;
    selected = i;
    $('prev').disabled = !i;
    $('next').disabled = i === last;
    highlight(i, true);
    const hash = act ? '#act-' + act.id : '#' + chapters[i].id;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }
  function selectFromHash() {
    const key = location.hash.slice(1);
    const entry = entries.find(e => 'act-' + e.act.id === key);
    if (entry) {
      select(entry.index, entry.act);
      $(key).focus({ preventScroll: true });
      $(key).scrollIntoView({ block: 'nearest' });
    } else {
      select(Math.max(0, chapters.findIndex(c => c.id === key)));
    }
  }
  $('prev').onclick = () => select(selected - 1);
  $('next').onclick = () => select(selected + 1);
  window.addEventListener('hashchange', selectFromHash);
  $('regions').onkeydown = event => {
    const { key } = event;
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    const move = { ArrowLeft: Math.max(0, selected - 1), ArrowRight: Math.min(last, selected + 1), Home: 0, End: last };
    if (Object.hasOwn(move, key)) {
      event.preventDefault();
      select(move[key]);
      requestAnimationFrame(() => labels[selected].focus({ preventScroll: true }));
    } else if (scene && ['ArrowUp', 'ArrowDown'].includes(key)) {
      event.preventDefault();
      scene.rotate(key === 'ArrowDown' ? 32 : -32, 0);
    }
  };

  function flat() {
    scene?.dispose();
    scene = null;
    stage.classList.remove('ready');
    stage.classList.add('flat');
    labels.forEach(button => { button.hidden = false; });
    toolbar.hidden = $('motion').hidden = true;
    $('status').textContent = '3D 视图暂不可用，仍可选择地区查阅主线。';
    $('status').hidden = false;
    highlight(selected, true);
  }
  $('journal').hidden = document.querySelector('footer').hidden = false;
  $('source').textContent = '主线章节总表 · ' + entries.length + ' 条记录 · ' + catalog.date;
  selectFromHash();
  try {
    const { createScene } = await import('./scene.js');
    scene = createScene({
      stage, canvas: $('world'), chapters, labels, halos, select, preview, onLoss: flat,
      onZoom(value) {
        $('plus').disabled = value >= 2.2;
        $('minus').disabled = value <= .8;
      }
    });
    scene.setNight(night);
    setMotion(moving);
    highlight(selected, true);
    $('reset').onclick = () => scene.reset();
    $('minus').onclick = () => scene.zoomBy(.81);
    $('plus').onclick = () => scene.zoomBy(1 / .81);
    toolbar.hidden = false;
    $('status').hidden = true;
    stage.classList.add('ready');
    if (pinned) $('act-' + pinned.id).scrollIntoView({ block: 'nearest' });
  } catch (error) {
    console.warn('无法初始化 3D 视图', error);
    flat();
  }
}

start().catch(error => {
  console.warn('主线加载失败', error);
  stage.classList.add('flat');
  $('motion').hidden = true;
  const reload = document.createElement('a');
  reload.href = location.href;
  reload.textContent = '重新加载';
  $('status').replaceChildren('未能读取章节数据。', reload);
});
