'use strict';

// node scripts/build-site-health.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');

const root = path.resolve(__dirname, '..');
const file = path.join(root, 'site/health/health.json');
const audits = [
  ['links', '链接与资源', 'tests/link-integrity.cjs'],
  ['search', '搜索索引', 'tests/site-search-integrity.cjs'],
  ['a11y', '无障碍', 'scripts/audit-a11y.cjs'],
  ['seo', 'SEO', 'scripts/audit-seo.cjs'],
  ['html', 'HTML 规范', 'scripts/audit-html.cjs']
];

// Keep raw diagnostics, URLs, source snippets and exception stacks out of the public file.
function parse(id, output) {
  let m;
  switch (id) {
    case 'links':
      m = output.match(/^Site link and asset integrity passed: (\d+) HTML pages, (\d+) CSS files, (\d+) local references and (\d+) fragment references/m);
      if (m) return { result: m[3] + ' 个本地引用，' + m[4] + ' 个锚点引用', info: [m[1] + ' 个 HTML 页面，' + m[2] + ' 个 CSS 文件'] };
      m = output.match(/^Site link and asset integrity failed \((\d+) issue/m);
      if (m) return { result: m[1] + ' 处链接或资源问题', failed: true };
      break;
    case 'search':
      m = output.match(/^站内搜索校验通过，(\d+) 条，(\d+) 个地址/m);
      if (m) return { result: m[1] + ' 条索引，覆盖 ' + m[2] + ' 个地址' };
      if (output.includes('索引过期，请运行')) return { result: '索引过期，请重新生成搜索索引', failed: true };
      break;
    case 'seo':
      m = output.match(/^SEO audit passed: (\d+) HTML pages/m);
      if (m) return { result: m[1] + ' 个页面，0 页异常' };
      m = output.match(/^SEO audit failed: (\d+) of (\d+) HTML pages/m);
      if (m) {
        const info = [];
        for (const [, page, reason] of output.matchAll(/^((?:[a-z][\w-]*\/)*[a-z][\w-]*\.html?): (.+)$/gm)) {
          const issue = reason.startsWith('missing ') ? '缺少必要字段' :
            reason.startsWith('unexpected og:type') ? 'og:type 与页面类型不符' : '元数据异常';
          info.push(page + ' · ' + issue);
        }
        return { result: m[2] + ' 个页面，' + m[1] + ' 页异常', failed: true, info };
      }
      break;
    case 'a11y':
    case 'html':
      m = output.match(id === 'html' ? /^HTML audit: (\d+) pages, (\d+) issues/m :
        /^Static a11y: (\d+) HTML pages, (\d+) issues/m);
      if (m) {
        const info = [];
        for (const [, rule, count] of output.matchAll(/^([a-z-]+): ([1-9]\d*)$/gm)) info.push(rule + ' × ' + count);
        for (const [, location] of output.matchAll(/^ *((?:[a-z][\w-]*\/)*[a-z][\w-]*\.html?:\d+:\d+) /gm)) info.push(location);
        return { result: m[1] + ' 个页面，' + m[2] + ' 处问题', failed: !Number(m[1]) || Number(m[2]) > 0, info };
      }
      break;
  }
}

function run([id, label, script]) {
  const child = spawnSync(process.execPath, [script], {
    cwd: root, encoding: 'utf8', timeout: 120000, windowsHide: true, maxBuffer: 4 * 1024 * 1024
  });
  const output = (child.stdout || '') + '\n' + (child.stderr || '');
  const parsed = parse(id, output);
  const failed = child.error || child.status !== 0 || parsed?.failed;
  const warning = !parsed || child.stderr?.trim() || /^(?:warn(?:ing)?\b|告警|警告)/im.test(output);
  const status = failed ? 'fail' : warning ? 'warn' : 'pass';
  const info = (parsed?.info || []).slice(0, 6);
  if (parsed?.info?.length > 6) info.push('仅列出前 6 项，请运行单项命令查看全部。');
  if (parsed && status === 'warn') info.push('脚本有额外提示，请复核单项输出。');
  const result = child.error?.code === 'ETIMEDOUT' ? '审计超时' :
    child.error || child.signal ? '审计未能完成' :
    parsed?.result || (failed ? '执行失败，请运行单项命令排查' : '未识别审计摘要，请复核输出');
  // Avoid title/name/summary combinations indexed by build-search-index.cjs.
  return { id, label, script, status, exitCode: child.status, result, info };
}

function main(args) {
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    console.error('用法：node scripts/build-site-health.cjs [--check]');
    return 2;
  }
  const checks = audits.map(run);
  const summary = { total: checks.length, pass: 0, warn: 0, fail: 0 };
  for (const check of checks) {
    summary[check.status]++;
    console.log('[' + check.status + '] ' + check.label + ' · ' + check.result);
  }
  const status = summary.fail ? 'fail' : summary.warn ? 'warn' : 'pass';
  const report = { status, summary, checks };
  console.log('通过 ' + summary.pass + '，告警 ' + summary.warn + '，失败 ' + summary.fail);
  if (args[0] === '--check') {
    // The snapshot can be current even when some audits fail.
    let saved;
    try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* missing or malformed */ }
    const { generatedAt, ...previous } = saved || {};
    if (typeof generatedAt !== 'string' || !Number.isFinite(Date.parse(generatedAt)) || !isDeepStrictEqual(previous, report)) {
      console.error('health.json 缺失、损坏或过期，请运行 node scripts/build-site-health.cjs');
      return 1;
    }
    console.log('health.json 与本次审计一致。');
  } else {
    fs.writeFileSync(file, JSON.stringify({ generatedAt: new Date().toISOString(), ...report }, null, 2) + '\n');
    console.log('已生成 site/health/health.json');
  }
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch {
  console.error('无法生成站点健康报告，请检查输出目录和文件权限。');
  process.exitCode = 1;
}
