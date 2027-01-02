const stage = document.querySelector('#stage');
const canvas = document.querySelector('#model');
const poster = document.querySelector('#poster');
const status = document.querySelector('#status');
const progress = document.querySelector('#progress');
const amount = document.querySelector('#amount');
const retry = document.querySelector('#retry');
const tabs = [...document.querySelectorAll('[data-work]')];
const articles = [...document.querySelectorAll('[data-model]')];
const dialog = document.querySelector('dialog');
const fullscreen = document.querySelector('#fullscreen');

function showShot(image, thumbnail) {
  image.setAttribute('width', thumbnail.getAttribute('width'));
  image.setAttribute('height', thumbnail.getAttribute('height'));
  image.src = thumbnail.src;
}

for (const link of document.querySelectorAll('.shots a')) {
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const thumbnail = link.querySelector('img');
    showShot(dialog.querySelector('img'), thumbnail);
    document.querySelector('#caption').textContent = thumbnail.alt;
    dialog.showModal();
  };
}
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await stage.requestFullscreen();
};
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  fullscreen.title = active ? '退出全屏' : '全屏查看';
  fullscreen.setAttribute('aria-label', fullscreen.title);
  fullscreen.querySelector('use').setAttribute('href', active ? '#shrink' : '#expand');
});

// Opening an HTML file directly supports the notes and stills, but not module imports.
const localFile = location.protocol === 'file:';
document.querySelector('.viewer').hidden = localFile;
let viewer;
let selection;
function updateProgress(loaded, total) {
  if (total) {
    progress.max = total;
    progress.value = loaded;
    amount.textContent = Math.floor(progress.position * 100) + '%';
  } else {
    progress.removeAttribute('value');
    amount.textContent = loaded ? (loaded / 1048576).toFixed(2) + ' MiB' : '';
  }
}
async function showWork() {
  selection?.abort();
  selection = new AbortController();
  const { signal } = selection;
  const index = Math.max(0, tabs.findIndex(tab => location.hash === '#' + tab.dataset.work));
  const article = articles[index];
  const title = article.querySelector('h2').textContent;
  tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === index));
  articles.forEach(item => { item.hidden = item !== article; });
  document.title = title + ' · 微缩图鉴';
  if (localFile) return;
  canvas.setAttribute('aria-label', title + '三维模型');
  stage.classList.remove('ready');
  stage.dataset.work = tabs[index].dataset.work;
  canvas.hidden = true;
  const thumbnail = article.querySelector('img');
  showShot(poster, thumbnail);
  poster.alt = thumbnail.alt;
  poster.hidden = false;
  retry.hidden = true;
  amount.hidden = progress.hidden = false;
  updateProgress(0);
  status.textContent = '正在加载' + title + '…';
  try {
    viewer ??= import('./viewer.js').then(module => module.createViewer(canvas)).catch(error => {
      viewer = undefined;
      throw error;
    });
    const display = await viewer;
    if (signal.aborted) return;
    await display.show(article.dataset.model, stage.dataset.work, signal, updateProgress, () => {
      status.textContent = '正在解析' + title + '…';
      amount.hidden = progress.hidden = true;
    });
    if (signal.aborted) return;
    status.textContent = '';
    poster.hidden = true;
    stage.classList.add('ready');
  } catch {
    if (signal.aborted) return;
    canvas.hidden = true;
    amount.hidden = progress.hidden = true;
    retry.hidden = false;
    status.textContent = '三维展示暂不可用，仍可查看作品截图';
  }
}
retry.onclick = showWork;
for (const tab of tabs) {
  tab.onclick = () => {
    if (tab.getAttribute('aria-pressed') === 'false') location.hash = tab.dataset.work;
    else if (!retry.hidden) showWork();
  };
}
window.addEventListener('hashchange', showWork);
showWork();
