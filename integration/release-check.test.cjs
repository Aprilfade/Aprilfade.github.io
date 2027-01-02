'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sources, check } = require('./release-check.cjs');

// Every case starts from the same unmodified homepage. No temporary files.
const original = sources();
test('当前主页通过，资源版本、图片和注释不影响判断', () => {
  assert.deepEqual(check(original), []);
  const html = original.html.replace(/\?v=\d+/g, '?v=next')
    .replace(/<img\b[^>]*>/g, '')
    .replace('</head>', '<!-- <script src="/ignored.js"></script> --></head>');
  assert.deepEqual(check({ ...original, html }), []);
});

const cases = [
  ['html', /(<script src="\.\/assets\/integration\.js[^>]*><\/script>)\s*(<script src="\.\/assets\/site\.js[^>]*><\/script>)/, '$2$1', '脚本顺序'],
  ['html', /<script src="\.\/assets\/integration\.js[^>]*><\/script>/, '$&$&', '脚本顺序'],
  ['html', ' defer>', ' async defer>', 'defer 经典脚本'],
  ['html', ' defer>', '>', 'defer 经典脚本'],
  ['html', ' defer>', ' type="module" defer>', 'defer 经典脚本'],
  ['html', './assets/site.js', '/assets/site.js', '脚本顺序'],
  ['extra', /$/, '\n{', 'site-enhancements.js 语法错误'],
  ['bundle', 'const directory =', 'const missing =', '四个模块'],
  ['bundle', 'function createProjectCards(', 'function missing(', 'cards.createProjectCards'],
  ['bundle', 'reading.createReader(', 'reading.missing(', 'reading.createReader'],
  ['bundle', 'digest.buildReleaseDigest(entries', 'digest.missing(entries', 'digest.buildReleaseDigest'],
  ['bundle', 'return module.exports;', 'return {};', 'directory'],
  ['site', 'AprilfadeProjects?.mount', 'AprilfadeProjects?.other', 'AprilfadeProjects.mount'],
  ['html', 'id="projectShelf"', 'id="other"', '#projectShelf'],
  ['html', 'class="archive-card"', 'class="other"', '三张项目卡'],
  ['html', 'data-project="mod"', 'data-project="ai"', '标识错误 mod'],
  ['html', 'class="project-state"', 'class="other"', 'research 缺少'],
  ['html', 'data-project="ai"', 'tabindex="-1" data-project="ai"', '键盘入口不可用 ai'],
  ['html', 'href="./assets/site.css', 'href="//assets/site.css', '相对样式地址'],
  ['html', '<head>', '<head><base href="/">', '基址'],
  ['site', './assets/site-enhancements.js', '../assets/site-enhancements.js', '增强脚本地址'],
  ['html', 'href="./pcm26/"', 'href="/pcm26/"', 'PCM26 相对目录'],
  ['html', 'href="./pcm26/index.html"', 'href="file:///pcm26/index.html"', '文件入口'],
  ['html', 'index.html#progress', 'index.html#missing', 'mod 项目卡相对地址'],
  ['html', 'href="#projectNotes"', 'href="#missing"', '锚点不存在 #missing'],
  ['site', 'base+link.hash', 'base', '保留锚点'],
  ['html', 'id="archiveSearch"', 'id="archiveSearch" disabled', '项目查找或回焦'],
  ['bundle', "'ArrowUp', 'ArrowDown'", "'ArrowUp'", '方向错误 ArrowDown'],
  ['bundle', 'index--;', 'index++;', '方向错误 ArrowUp'],
  ['bundle', 'ordered.filter(project => !project.card.hidden)', 'ordered', '只定位可见项目'],
  ['site', "event.key!=='/'", "event.key!=='?'", '/ 快捷键'],
  ['site', "event.key==='Enter'&&first", "event.key==='Tab'&&first", 'Enter 定位'],
  ['site', "event.key==='Escape'&&!clear.disabled", 'false', 'Escape 复位'],
  ['site', 'last.focus()', 'first.focus()', 'Tab 循环'],
  ['site', 'restoreTarget.focus(', 'previous.focus(', 'Escape 回焦'],
  ['css', '.project-open:focus-visible', '.project-open:hover', '焦点轮廓']
];

for (const [file, from, to, diagnostic] of cases) {
  test('拒绝 ' + file + ' 中的缺陷，核对「' + diagnostic + '」', () => {
    const changed = original[file].replace(from, to);
    assert.ok(changed !== original[file], '负例未命中原文 ' + from);
    const errors = check({ ...original, [file]: changed });
    assert.ok(errors.some(message => message.includes(diagnostic)), '实际诊断 ' + JSON.stringify(errors));
  });
}
