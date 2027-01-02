'use strict';

const titles = { all: '全部', pass: '通过', warn: '告警', fail: '失败' };
const expected = ['links', 'search', 'a11y', 'seo', 'html'];
const overview = document.querySelector('#overview');
const cards = document.querySelector('#cards');
const filters = document.querySelector('#filters');
const selection = document.querySelector('#selection');
const retry = document.querySelector('#retry');

function valid({ checks, summary, status, generatedAt }) {
  return typeof generatedAt === 'string' && Number.isFinite(Date.parse(generatedAt)) &&
    Array.isArray(checks) && checks.length === expected.length && summary?.total === checks.length &&
    checks.every((item, i) => item.id === expected[i] && ['pass', 'warn', 'fail'].includes(item.status) &&
      [item.label, item.result, item.script].every(s => typeof s === 'string' && s.trim()) &&
      Array.isArray(item.info) && item.info.every(s => typeof s === 'string') &&
      (Number.isInteger(item.exitCode) || item.exitCode === null) && (item.status === 'fail' || item.exitCode === 0)) &&
    ['pass', 'warn', 'fail'].every(key => checks.filter(c => c.status === key).length === summary[key]) &&
    status === (summary.fail ? 'fail' : summary.warn ? 'warn' : 'pass');
}

function card(item) {
  const el = document.querySelector('#card').content.firstElementChild.cloneNode(true);
  el.dataset.status = item.status;
  el.querySelector('use').setAttribute('href', '#' + item.id);
  el.querySelector('.badge').textContent = titles[item.status];
  el.querySelector('h2').textContent = item.label;
  el.querySelector('p').textContent = item.result;
  el.querySelector('summary').setAttribute('aria-label', item.label + '检查详情');
  const list = el.querySelector('ul');
  for (const text of item.info) {
    const line = document.createElement('li');
    line.textContent = text;
    list.append(line);
  }
  if (!item.info.length) list.remove();
  el.querySelector('.exit').textContent = item.exitCode === null ? '未取得退出码' : '退出码 ' + item.exitCode;
  el.querySelector('code').textContent = 'node ' + item.script;
  return el;
}

function select(key) {
  for (const button of filters.children) button.setAttribute('aria-pressed', String(button.value === key));
  let shown = 0;
  for (const item of cards.children) {
    item.hidden = key !== 'all' && item.dataset.status !== key;
    if (!item.hidden) shown++;
  }
  selection.classList.toggle('sr-only', shown > 0);
  selection.textContent = shown ? titles[key] + '，显示 ' + shown + ' 项审计' : '本次审计没有' + titles[key] + '项。';
}

function render({ checks, summary, generatedAt }) {
  cards.replaceChildren(...checks.map(card));
  filters.replaceChildren();
  for (const [key, title] of Object.entries(titles)) {
    const button = document.createElement('button');
    button.value = key;
    button.textContent = title + ' ' + (key === 'all' ? summary.total : summary[key]);
    button.addEventListener('click', () => select(key));
    filters.append(button);
  }
  select('all');
  const time = document.querySelector('time');
  time.dateTime = generatedAt;
  time.textContent = new Date(generatedAt).toLocaleString('zh-CN', { hour12: false });
  overview.textContent = summary.pass === summary.total ? summary.total + ' 项审计全部通过' :
    summary.total + ' 项审计中，' + summary.pass + ' 项通过，' + summary.warn + ' 项告警，' + summary.fail + ' 项失败';
  document.querySelector('.stamp').hidden = false;
  document.querySelector('#download').href = './health.json';
  document.querySelector('.toolbar').hidden = false;
}

async function load() {
  const restoreFocus = document.activeElement === retry;
  retry.hidden = true;
  overview.textContent = '正在读取审计报告…';
  try {
    const response = await fetch('./health.json', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!valid(data)) throw new Error();
    render(data);
    if (restoreFocus) filters.firstElementChild.focus();
  } catch {
    overview.textContent = '审计报告暂时无法读取，请重试或重新生成 health.json。';
    retry.hidden = false;
    if (restoreFocus) retry.focus();
  }
}

retry.addEventListener('click', load);
load();
