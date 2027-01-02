'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../assets/site-search.js');
const { pageSearch } = require('../assets/command-palette.js');
const index = require('../search-index.json');
const root = path.resolve(__dirname, '..');
const find = pageSearch(engine, index);
const pages = new Set(index.map(item => item.url).filter(url => !/[?#]/.test(url)));
const entrances = [...pages].filter(url => /^\/(?:[^/]+\/)?$/.test(url));

for (const url of entrances) {
  const html = fs.readFileSync(path.join(root, url, 'index.html'), 'utf8');
  for (const [attr, ext] of [['src', 'js'], ['href', 'css']]) {
    const ref = 'assets/command-palette.' + ext;
    const prefix = url === '/' ? './' : '../';
    assert.equal(html.split(ref).length, 2, url + ' 应只接入一次 ' + ref);
    assert.ok(html.includes(attr + '="' + prefix + ref + '"'), url + ' 资源路径不正确');
    assert.ok(fs.statSync(path.join(root, ref)).size > 0);
  }
}
const initial = find('');
assert.equal(initial.length, pages.size);
assert.deepEqual(new Set(initial.map(item => item.url)), pages);
for (const { title, url } of initial) {
  assert.ok(find(title).some(item => item.url === url), '无法按标题定位 ' + url);
}
for (const [query, url] of [
  ['首页', '/'], ['dsproxy', '/ds-proxy/'], ['工作台', '/pcm26/workbench/'],
  ['functions', '/pcm26/functions/'], ['ＨＳ', '/pcm26/functions/#fn-HireStaff'],
  ['０ｘ８０１ firstname', '/pcm26/fields/#field-0x801'],
  ['捕风的异乡人', '/teyvat/act.html?id=399']
]) assert.equal(find(query)[0]?.url, url, query);
assert.deepEqual(find('不存在的命令<>[]'), []);
const sample = { title: '未来工具', url: '/future/tools/', keywords: '晴雨', site: 'future', summary: '' };
const future = pageSearch(engine, [...index, sample, { ...sample, title: '气象观察' }]);
assert.equal(future('晴雨').filter(item => item.url === sample.url).length, 1);
assert.equal(future('气象观察')[0].title, '气象观察');
console.log('命令面板自检通过，' + entrances.length + ' 个入口，' + pages.size +
  ' 个独立页面，含索引别名、参数、锚点、去重和新增工具。');
