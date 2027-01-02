'use strict';

const filters = document.querySelector('#filters');
const statusLine = document.querySelector('#status');
const rows = Array.from(document.querySelectorAll('#credits > li'));
const normalize = text => text.normalize('NFKC').trim().toLowerCase();
const terms = rows.map(row => normalize(row.textContent));

function update() {
  const query = normalize(filters.elements.q.value).split(/\s+/);
  const kind = filters.elements.kind.value;
  const license = filters.elements.license.value;
  let count = 0;
  rows.forEach((row, i) => {
    row.hidden = (kind && row.dataset.kind !== kind) ||
      (license && row.dataset.license !== license) || !query.every(word => terms[i].includes(word));
    if (!row.hidden) count++;
  });
  statusLine.textContent = count ? '显示 ' + count + ' / ' + rows.length + ' 项' : '没有匹配项，请更换关键词或清空筛选。';
}

filters.addEventListener('input', update);
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', () => setTimeout(update, 0));
filters.hidden = false;
update();
