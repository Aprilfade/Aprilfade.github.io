'use strict';
// node teyvat/export-characters.cjs <teyvat-archive> [--check]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { acts } = require('./data/catalog.json');

const [, , archive, flag] = process.argv;
assert(archive && (!flag || flag === '--check'), '请指定档案根目录，可加 --check 只校验');
const source = path.resolve(archive, 'site/public/characters.json');
const target = path.join(__dirname, 'characters.json');
const raw = fs.readFileSync(source);
const { people, tasks } = JSON.parse(raw);
const ids = new Set(people.map(p => p.id));
assert(people.length && ids.size === people.length, '角色 ID 重复或名录为空');
const main = new Map(acts.map(a => [a.id, a.title]));
const used = new Set();
let appearances = 0, voices = 0, related = 0, mainLinks = 0;
for (const p of people) {
  assert(/^\d+$/.test(p.id) && p.title && typeof p.region === 'string' && p.identity, '角色资料不完整 ' + p.id);
  assert.equal(new Set(p.tasks).size, p.tasks.length, '重复出场 ' + p.id);
  for (const id of p.tasks) {
    assert(Object.hasOwn(tasks, id), '找不到任务 ' + id);
    used.add(id);
    if (main.has(id)) mainLinks++;
  }
  for (const id of [...p.related, ...Object.keys(p.quotes)]) {
    assert(ids.has(id) && id !== p.id, '无效关系 ' + p.id + ' → ' + id);
  }
  appearances += p.tasks.length;
  voices += Object.keys(p.quotes).length;
  related += p.related.length;
}
assert.equal(used.size, Object.keys(tasks).length, '存在无人署名的任务');
let matched = 0;
for (const [id, task] of Object.entries(tasks)) {
  assert.equal(task.group.includes('魔神任务'), main.has(id), '主线 ID 不一致 ' + id);
  if (main.has(id)) {
    assert(task.title.includes(main.get(id)), '主线标题不一致 ' + id);
    matched++;
  }
}

// Preserve the archive bytes, including ordering, whitespace and final newline.
if (flag !== '--check') fs.writeFileSync(target, raw);
assert(fs.existsSync(target) && raw.equals(fs.readFileSync(target)), '角色 JSON 未导出或与源文件不同');
console.log(flag ? 'CHECK' : 'EXPORT', raw.length, 'B', createHash('sha256').update(raw).digest('hex'));
console.log(people.length, '份档案，', used.size, '条任务，', appearances, '次出场，', voices, '条语音，', related, '条词条关联');
console.log(matched + '/' + main.size, '条主线有角色署名，', mainLinks, '处主线出场');
