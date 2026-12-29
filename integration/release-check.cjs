'use strict';

// Read the deployed homepage only. Never resolve a URL from the page as a file.
const { lstatSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

function sources() {
  const root = join(__dirname, '..');
  if (!lstatSync(join(root, 'assets')).isDirectory()) throw Error('assets 必须是本地目录');
  function read(name) {
    const path = join(root, name);
    if (!lstatSync(path).isFile()) throw Error(name + ' 必须是本地文件');
    return readFileSync(path, 'utf8');
  }
  return {
    html: read('index.html'), bundle: read('assets/integration.js'),
    site: read('assets/site.js'), extra: read('assets/site-enhancements.js'),
    css: read('assets/site.css')
  };
}

// Only the explicit tags and attributes used by this page. Ignore comments and raw text.
function markup(html) {
  const nodes = [], stack = [];
  const source = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi, '$1</$2>');
  for (const [, end, name, attrs, text] of source.matchAll(/<(\/?)([\w-]+)((?:"[^"]*"|'[^']*'|[^"'<>])*)>([^<]*)/g)) {
    const tag = name.toLowerCase();
    if (end) {
      if (stack.pop()?.tag !== tag) throw Error('index.html 标签不匹配 </' + tag + '>');
      continue;
    }
    const a = Object.create(null);
    for (const [, key, double, single, bare] of attrs.matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      const k = key.toLowerCase();
      if (k in a) throw Error('index.html 重复属性 ' + tag + ' ' + k);
      a[k] = double ?? single ?? bare ?? '';
    }
    const node = { tag, a, text: text.trim(), parents: stack.slice() };
    nodes.push(node);
    if (!/^(meta|link|base|input|img|br|hr|source|wbr)$/.test(tag) && !attrs.endsWith('/')) stack.push(node);
  }
  if (stack.length) throw Error('index.html 标签未闭合 ' + stack.at(-1).tag);
  return nodes;
}

const hasClass = (node, name) => node.a.class?.split(/\s+/).includes(name);
const tabbable = ({ a }) => !('disabled' in a || 'inert' in a || 'hidden' in a) &&
  a['aria-hidden'] !== 'true' && (a.tabindex ?? '0') === '0';
const asset = url => url?.split('?')[0];

function check({ html, bundle, site, extra, css }) {
  const errors = [];
  function expect(ok, message) { if (!ok) errors.push(message); }
  const nodes = markup(html);
  const tags = tag => nodes.filter(n => n.tag === tag);
  const byClass = (name, parent) => nodes.filter(n => hasClass(n, name) && (!parent || n.parents.includes(parent)));
  const ids = new Map();
  for (const n of nodes.filter(n => n.a.id)) {
    expect(!ids.has(n.a.id), 'index.html 重复 ID #' + n.a.id);
    ids.set(n.a.id, n);
  }
  const id = name => ids.get(name);
  const scripts = tags('script').filter(({ a }) => 'src' in a || !/^application\/(ld\+)?json$/i.test(a.type));
  const order = ['./assets/integration.js', './assets/site.js'];
  expect(scripts.length === 2 && order.every((url, i) => asset(scripts[i].a.src) === url),
    'index.html 脚本顺序应为 ' + order.join(' → ') + '，各一次');
  for (const { a } of scripts) {
    expect('defer' in a && !('async' in a || 'nomodule' in a) && /^(?:|(?:text|application)\/javascript)$/i.test(a.type ?? ''),
      'index.html 应使用 defer 经典脚本 ' + (a.src || '内联脚本'));
  }
  for (const [file, code] of [['integration.js', bundle], ['site.js', site], ['site-enhancements.js', extra]]) {
    expect(code.trim(), file + ' 为空');
    try { new Script(code, { filename: file }); } // Compile only, never run page code.
    catch (error) { errors.push(file + ' 语法错误 ' + error.message); }
  }

  // Check both sides of the module boundary, including calls in the final adapter.
  const compact = code => code.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').replace(/\s+/g, '').replaceAll('"', "'");
  const js = compact(site);
  const built = compact(bundle);
  const modules = {
    directory: ['createDirectory'], cards: ['createProjectCards'],
    reading: ['createReader'], digest: ['buildReleaseDigest', 'browseReleaseDigest']
  };
  const wrappers = [...built.matchAll(/const(\w+)=\(\(\)=>\{/g)];
  expect(wrappers.map(m => m[1]).join() === Object.keys(modules).join(),
    'integration.js 应包含四个模块 directory、cards、reading、digest');
  const home = built.slice(built.lastIndexOf('returnmodule.exports;') + 'returnmodule.exports;'.length);
  for (const [i, match] of wrappers.entries()) {
    const name = match[1];
    const body = built.slice(match.index, wrappers[i + 1]?.index ?? built.length - home.length);
    expect(name === 'cards' ? body.includes('return{STORAGE_KEY,CardDataError,migrateProjectCards,createProjectCards};') : body.includes('returnmodule.exports;'), 'integration.js 未返回模块 ' + name);
    if (name === 'digest') expect(home.includes('digest.buildReleaseDigest(entries,'), '缺少 digest.buildReleaseDigest 数据入口');
    for (const api of modules[name] ?? []) {
      expect(body.includes('function' + api + '(') && home.includes(name + '.' + api + '('),
        'integration.js 缺少实现或调用 ' + name + '.' + api);
    }
  }
  expect(home.includes('window.AprilfadeProjects=Object.freeze({mount,') &&
    js.includes('homeHistory.shelf=window.AprilfadeProjects?.mount('), '整合入口 AprilfadeProjects.mount 未挂接');
  for (const name of ['projectShelf', 'projectView', 'projectOrder', 'projectReading', 'projectReleases', 'digestEntries']) {
    expect(id(name) && home.includes("byId('" + name + "')"), '整合控件缺失或未连接 #' + name);
  }

  const cards = byClass('archive-card');
  const projects = ['research', 'mod', 'ai'];
  expect(cards.length === 3 && byClass('project-open').length === 3 &&
    nodes.filter(n => 'data-project' in n.a).length === 3, 'index.html 需要三张项目卡和三个唯一入口');
  for (const [i, key] of projects.entries()) {
    const card = cards[i];
    if (!card) continue;
    const buttons = byClass('project-open', card);
    const open = buttons[0];
    expect(card.tag === 'article' && card.parents.includes(id('archive')) &&
      card.parents.some(n => hasClass(n, 'archive-grid')) && card.a['data-group'] &&
      buttons.length === 1 && open.a['data-project'] === key, '项目卡结构或标识错误 ' + key);
    expect(open?.tag === 'button' && open.a.type === 'button' && open.a['aria-haspopup'] === 'dialog' &&
      tabbable(open) && open.parents.every(n => !('hidden' in n.a || 'inert' in n.a)), '项目卡键盘入口不可用 ' + key);
    for (const field of ['archive-title', 'archive-desc', 'project-state']) {
      const fields = byClass(field, card);
      expect(fields.length === 1 && fields[0].text, key + ' 缺少唯一的 .' + field);
    }
  }

  const styles = tags('link').filter(n => n.a.rel === 'stylesheet');
  expect(!tags('base').length && styles.length === 1 && asset(styles[0].a.href) === './assets/site.css',
    'index.html 需要相对样式地址 ./assets/site.css 且不能覆盖基址');
  expect(/script\.src='\.\/assets\/site-enhancements\.js(?:\?[^']*)?';/.test(js), 'site.js 增强脚本地址应为 ./assets/site-enhancements.js');
  const folder = './pcm26/', file = folder + 'index.html', progress = file + '#progress';
  const links = tags('a');
  const under = (parent, href) => links.some(n => n.parents.includes(parent) && n.a.href === href);
  expect(under(id('primaryNavLinks'), folder) && id('pcm26File')?.tag === 'a' && id('pcm26File').a.href === file,
    'index.html 缺少 PCM26 相对目录或文件入口');
  for (const [index, href] of [folder, progress].entries()) {
    expect(cards[index] && byClass('archive-detail-link', cards[index]).some(n => n.tag === 'a' && n.a.href === href),
      projects[index] + ' 项目卡相对地址应为 ' + href);
  }
  for (const { a: { href = '' } } of links) {
    if (href.startsWith('#')) expect(id(href.slice(1)), 'index.html 锚点不存在 ' + href);
    else expect(/^https:\/\//i.test(href) || [folder, file, progress].includes(href), 'index.html 非预期链接 ' + href);
  }
  expect(js.includes("location.protocol==='file:'?dossierFile.href:'./pcm26/'") && js.includes('link.href=base+link.hash'),
    'site.js 应区分本地文件和相对目录并保留锚点');

  // Scope shortcuts to their actual handlers. The embedded directory has its own key map.
  const search = id('archiveSearch');
  expect(search?.tag === 'input' && search.a.type === 'search' && tabbable(search) &&
    search.parents.includes(id('archive')) && id('projectNotes')?.a.tabindex === '-1', '项目查找或回焦目标不可用');
  expect(id('projectReading')?.tag === 'select' && id('projectReading').parents.includes(id('codexModal')) &&
    byClass('codex-close').some(n => n.tag === 'button' && tabbable(n)), '弹窗阅读导航或关闭按钮不可用');
  const move = home.match(/button\.addEventListener\('keydown',event=>\{(.*?)\}\);/)?.[1] ?? '';
  for (const [key, action] of Object.entries({ ArrowUp: 'index--', ArrowDown: 'index++', Home: 'index=0', End: 'index=visible.length-1' })) {
    expect(move.includes("event.key==='" + key + "')" + action) && move.split('];')[0].includes("'" + key + "'"),
      'integration.js 项目卡按键缺失或方向错误 ' + key);
  }
  expect(['event.isComposing', 'event.ctrlKey', 'event.preventDefault()', 'ordered.filter(project=>!project.card.hidden)',
    'locate(visible[index].button)'].every(s => move.includes(s)), 'integration.js 应避开输入法和修饰键，只定位可见项目');
  const archive = js.slice(js.indexOf("consttools=document.getElementById('archiveTools')"), js.indexOf('homeHistory.shelf=window.'));
  const keys = archive.match(/search\.addEventListener\('keydown',event=>\{(.*?)\}\);/)?.[1] ?? '';
  expect(keys.includes("event.key==='Enter'&&first") && keys.includes('locate(first)') &&
    keys.includes("event.key==='Escape'") && keys.includes('showAll()'), 'site.js 项目查找 Enter 定位或 Escape 复位缺失');
  expect(archive.includes("event.key!=='/'") && archive.includes('archive?.contains(target)') &&
    archive.includes('search.focus(') && archive.includes('target.focus('), 'site.js 项目区 / 快捷键或焦点转移缺失');
  const dialog = js.match(/document\.addEventListener\('keydown',e=>\{if\(!isOpen\(\)\)return;(.*?)\}\);/)?.[1] ?? '';
  expect(["e.key==='Escape'", 'dismiss()', "e.key==='Tab'", 'e.shiftKey', 'last.focus()', 'first.focus()'].every(s => dialog.includes(s)) &&
    js.includes('restoreTarget.focus(') && home.includes('target.focus('), '弹窗 Tab 循环、Escape 回焦或章节定位缺失');
  expect(/\.project-open:focus-visible\s*\{[^}]*outline:\s*[1-9]/.test(css) &&
    /#projectReading:focus-visible[^{]*\{[^}]*outline:\s*[1-9]/.test(css), 'site.css 项目按钮或阅读导航焦点轮廓缺失');
  return errors;
}

if (require.main === module) {
  try {
    const errors = check(sources());
    if (errors.length) throw Error(errors.join('\n'));
    console.log('PASS 主页静态检查通过，脚本顺序、四个模块、三张项目卡、相对地址及键盘导航符合预期。未检查图片。');
  } catch (error) {
    console.error('FAIL 主页静态检查\n' + error.message);
    process.exitCode = 1;
  }
}
module.exports = { sources, check };
