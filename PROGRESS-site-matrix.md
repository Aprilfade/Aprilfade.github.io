# 主页站浏览器回归矩阵

已写好 `tests/site-matrix.cjs`，浏览器 job 末尾追加了 `node tests/site-matrix.cjs`。没改既有测试。
脚本在 127.0.0.1 的随机端口起静态服务，扫描根目录下一层带 index.html 的公开子站，另测首页、全站搜索、站点地图和子站的 search/。每个页面用独立浏览器上下文跑 6 个宽度和 2 种系统配色偏好，高度 900px。
每组检查页面宽度、控制台、未捕获异常、HTTP 错误、主标题、主内容和各页关键控件。首页另验昼夜模式。固定配色的子站保留原样。
深色组按可见文字的计算颜色、祖先背景和透明度估算对比度，低于 3∶1 报错。渐变取首个色标，图片背景未逐像素取样。外部可选字体使用本地回退。此结果不能代替完整无障碍审核。

## 首轮发现和修复

本机有 Playwright 1.56.1，缺默认 Chromium，使用已有 Chrome 159。各轮命令相同，以下为真实输出节选。
```powershell
$env:TEMP = (Get-Location).Path; $env:TMP = $env:TEMP; $env:MATRIX_CHANNEL = 'chrome'; node tests/site-matrix.cjs
```
```text
FAIL / 1024 dark contrast 1.68:1 div.link-arrow rgb(169, 141, 85) on rgb(47,68,60)
FAIL /exesystem/ 1024 light missing or hidden #features article
FAIL /pcm26/ 360 dark overflow 1003px > 360px
FAIL /pcm26/ 390 dark overflow 1003px > 390px
FAIL /pcm26/ 768 dark overflow 1009px > 768px
FAIL /pcm26/ 1024 dark overflow 1029px > 1024px
Pages: 14 Cases: 168 Passed: 151 Failed: 17 Dark text checks: 10142
```
首轮退出码 1。8 组溢出源于 PCM26 全站搜索网格至少需要 960px。重读后只改了 `pcm26/index.html` 的这处网格，1100px 及以下让输入框独占一行、筛选框排三列，620px 及以下改为单列。宽屏沿用原规则。
另外 9 组是检测误判。首页跳过标有 aria-hidden 的纯装饰符号，考试系统检查实际显示的主题和插图，避开没有布局框的 display: contents 容器。
第二轮 PCM26 全过。同期站点地图正在更新，12 组均失败，退出码 1。未修改站点地图。
```text
FAIL /sitemap.html 360 light HTTP 404 /assets/site-guide.css
FAIL /sitemap.html 360 light HTTP 404 /assets/site-guide.js
Pages: 14 Cases: 168 Passed: 156 Failed: 12 Dark text checks: 9338
```

## 变更范围核对

动手前浏览器工作流已有改动。追加时原 3652 字节的 SHA-256 前后均为 `d455465def79f1c2aa8903cfe51bb2f91dbc0a897f9f1370e6a34b8a9c3ada34`。当时按下列命令解析并逐步比对。
```text
node -e "const {yaml}=require('playwright-core/lib/utilsBundle'),b=require('fs').readFileSync('.github/workflows/browser-smoke.yml'),steps=f=>yaml.parse(f.toString()).jobs['chromium-smoke'].steps,s=steps(b);require('assert/strict').deepEqual(s.slice(0,-1),steps(b.subarray(0,3652)));console.log(s.length-1,'original steps unchanged, appended:',s.at(-1).run)"
26 original steps unchanged, appended: node tests/site-matrix.cjs
node tests/unified-search.cjs
Unified search catalogue checks passed: 4 catalogues, 41 indexed items, unique IDs and navigation targets.
node --check tests/site-matrix.cjs; Write-Output "node --check exit $LASTEXITCODE"
node --check exit 0
git diff --check -- pcm26/index.html .github/workflows/browser-smoke.yml; Write-Output "git diff --check exit $LASTEXITCODE"
git diff --check exit 0
```
统一搜索检查改前改后输出相同。恢复后工作流另增一步，复查原有步骤仍完整。未运行远端 CI。站点地图资源补齐后重跑上面的矩阵命令，退出码 0。下表每格按浅色、深色排列。
```text
node -e "const {yaml}=require('playwright-core/lib/utilsBundle'),s=yaml.parse(require('fs').readFileSync('.github/workflows/browser-smoke.yml','utf8')).jobs['chromium-smoke'].steps;console.log('steps',s.length,'matrix',s.filter(x=>x.run==='node tests/site-matrix.cjs').length,'last',s.at(-1).run)"
steps 28 matrix 1 last node tests/site-matrix.cjs
Site matrix (light/dark)
┌─────────┬──────────────────┬─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐
│ (index) │ page             │ 360px   │ 390px   │ 768px   │ 1024px  │ 1440px  │ 1920px  │
├─────────┼──────────────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤
│ 0       │ '/'              │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 1       │ '/search.html'   │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 2       │ '/sitemap.html'  │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 3       │ '/ai/'           │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 4       │ '/bililive/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 5       │ '/changelog/'    │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 6       │ '/ds-proxy/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 7       │ '/exesystem/'    │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 8       │ '/pcm26/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 9       │ '/pcm26/search/' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 10      │ '/qqbot/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 11      │ '/releases/'     │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 12      │ '/teyvat/'       │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
│ 13      │ '/works/'        │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │ 'ok/ok' │
└─────────┴──────────────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘
Pages: 14 Cases: 168 Passed: 168 Failed: 0 Dark text checks: 9926
```
