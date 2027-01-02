'use strict';

const assert = require('node:assert/strict');
const { audit } = require('../scripts/audit-a11y.cjs');

const good = `<!doctype html><HTML LANG='zh-CN'>
  <!-- <img> --><script>const markup = '<button></button>';</script>
  <style>button::after{content:"<img>"}</style><template><img><input></template>
  <h1 id="title">档案</h1><h2>目录</h2><h3>索引</h3><h2>其他</h2>
  <a href="/"><img alt="主页"></a><img alt="">
  <button data-test="a > b"><span>查询</span></button>
  <button aria-label="关闭">×</button><button aria-labelledby="title extra"></button>
  <span id=extra hidden>详情</span><a href="/" aria-labelledby=extra></a>
  <label for="query">搜索</label><input id=query><input type=hidden>
  <label>类别<span><select><option>全部</option></select></span></label>
  <textarea aria-label="备注"></textarea><input type=submit>
  <main tabindex="-1"><div role=button tabindex=0>展开</div></main>
</HTML>`;
assert.deepEqual(audit(good), []);

const cases = [
  ['<img data-alt="装饰">', 'image-alt'],
  ['<button><span aria-hidden="true">关闭</span>&nbsp;&#160;</button>', 'button-name'],
  ['<input type=image>', 'button-name'],
  ['<div role=button>×</div>', 'button-name'],
  ['<a href="/"><img alt=""></a>', 'link-name'],
  ['<a href="/"><svg aria-hidden="true"><title>主页</title></svg></a>', 'link-name'],
  ['<h1>目录</h1><h3>明细</h3>', 'heading-order'],
  ['<div id=a></div><div id="a"></div>', 'duplicate-id'],
  ['<input placeholder="搜索">', 'form-label'],
  ['<label><select><option>选项</option></select></label>', 'form-label'],
  ['<label for="a"></label><textarea id=a>初始值</textarea>', 'form-label'],
  ['<button aria-labelledby="missing">打开</button>', 'labelledby-reference'],
  ['<a href="/" tabindex=2>首页</a>', 'tabindex'],
  ['<input aria-label="姓名" tabindex="next">', 'tabindex'],
];
for (const [markup, expected] of cases) {
  const issues = audit('<html lang=en>\n  ' + markup + '</html>');
  assert.deepEqual(issues.map(i => i.rule), [expected], markup);
  assert.equal(issues[0].line, 2);
}
assert.deepEqual(audit('<html lang=" "></html>').map(i => i.rule), ['html-lang']);
console.log('Static a11y fixtures passed: valid page and', cases.length + 1, 'negative cases.');
