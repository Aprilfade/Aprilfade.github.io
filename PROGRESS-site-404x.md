# 404 页找路记录

在 502 中断前已经完成页面、回归脚本和本地验收。恢复后核对了文件和 CI 入口，补齐这份记录。没有安装依赖、改写索引、提交或推送。

`404.html` 沿用搜索页的变量、结果样式和原有罗盘。候选显示标题和地址，常用入口仍由原来的导览脚本生成，收在可展开的列表里。首页、搜索链接和搜索表单直接写在 HTML 中。

`assets/site-404.js` 在加载时读取 `/search-index.json`。只取访客地址的 pathname，分段解码，统一全半角及大小写，过滤常见无意义片段，最多取 16 个不同片段。优先匹配索引地址的路径，再考虑锚点、查询值和标题。相同地址保留最高分，最多显示 5 条，有几条就显示几条。没有命中、请求失败或数据异常时保留静态入口。页面资源、表单和候选都从站点根定位，匹配在浏览器内完成。

`tests/site-404-browser.cjs` 已接入 `.github/workflows/browser-smoke.yml`，紧跟全站搜索测试。Python 默认会返回自己的错误正文。脚本先请求真实假地址，只有服务返回 404 才换成同一服务提供的 `/404.html` 正文，保留地址栏和 HTTP 404。样式、脚本、真实索引和点击后的目标页均走本地服务。验证仅覆盖本地 Chrome，未跑远端 Actions 或线上 Pages。

## 本地浏览器

用已安装的 Playwright 1.56.1 和 Chrome 159.0.8154.113。默认 Playwright 浏览器可执行文件缺失。下面列出本地启动器执行的服务和测试命令，服务只监听回环地址，测试后关闭。临时文件设在工作区，禁止页面向外站发请求。

```powershell
python -m http.server 8766 --bind 127.0.0.1
# 另一个终端
$env:SITE_BASE_URL='http://127.0.0.1:8766/'
$env:PLAYWRIGHT_CHANNEL='chrome'
node tests/site-404-browser.cjs
```

先用 Node 内联 Playwright 探针访问三个地址。按顺序累计统计对根索引的请求次数，并读取 `#results a` 数量和首项 href。页面修改前的输出为

```text
Browser 159.0.8154.113
404.html 200
pcm26/records/phase-53-vm-lost/ 404 index=0 results=0 first=-
teyvat/chapters-old.html 404 index=0 results=0 first=-
zzzzqzz/zzzq/ 404 index=0 results=0 first=-
Closed
```

新回归脚本先在旧页面上运行，退出码 1，关键输出为

```text
locator.waitFor: Timeout 8000ms exceeded.
Call log:
  - waiting for locator('#suggestions[aria-busy="false"]') to be visible
```

改后在相同地址重复探针，并加测 320px 下禁用 JavaScript 的四层路径。首页和搜索链接、搜索框仍可用，展开后有 12 个入口，未横向溢出。第一次附加探针误用了已关闭上下文的响应，改成在新上下文重新读取模板后整段退出码 0。

```text
Browser 159.0.8154.113
404.html 200
pcm26/records/phase-53-vm-lost/ 404 index=1 results=5 first=/pcm26/records/phase-53-vm-loader/
teyvat/chapters-old.html 404 index=2 results=5 first=/teyvat/chapters.html
zzzzqzz/zzzq/ 404 index=3 results=0 first=-
nojs / /search.html true
guide 12 overflow false
Closed
```

首轮完整回归在浏览器退出时超过本地启动器的 90 秒限制。测试中显式关闭页面、隔离 Service Worker 后，以 120 秒的本地启动器上限复跑 `node tests/site-404-browser.cjs`，退出码 0。每组五条均检查了可见性和点击条件，实际点击首项并核对到达地址。另实点了首页和搜索链接，并提交搜索表单。

```text
1440px /pcm26/records/phase-53-vm-lost/ → /pcm26/records/phase-53-vm-loader/ (5)
320px /teyvat/chapters-old.html → /teyvat/chapters.html (5)
320px /old/v2/PCM26/func/HireStaff.html → /pcm26/functions/#fn-HireStaff (5)
1440px /teyvat/%E6%B8%A9%E8%BF%AA/ → /teyvat/entries.html?name=%E6%B8%A9%E8%BF%AA (5)
部分匹配、错误转义、重复和站外地址过滤通过。
404 无匹配、索引失败和格式异常均可回到首页或搜索，未请求外站。
```

## 静态检查与工作区变化

下列命令均在改前和改后运行。输出摘录只保留检查结果，省去本机路径和堆栈。导览和 SEO 遍历时在内存里排除了已有的 Playwright 临时目录。

```powershell
node scripts/audit-html.cjs
node scripts/audit-a11y.cjs
node tests/site-search-integrity.cjs
node -e "const fs=require('fs');console.log('404 CI steps:',fs.readFileSync('.github/workflows/browser-smoke.yml','utf8').split(/\r?\n/).filter(s=>s.trim()==='run: node tests/site-404-browser.cjs').length)"
node -e "const fs=require('node:fs'), list=fs.readdirSync; fs.readdirSync=(...args)=>list(...args).filter(item=>!/^playwright[_-]/.test(item.name||item)); require('node:module').runMain()" ./scripts/build-site-guide.cjs --check
node -e "const fs=require('node:fs'), list=fs.readdirSync; fs.readdirSync=(...args)=>list(...args).filter(item=>!/^playwright[_-]/.test(item.name||item)); require('./scripts/audit-seo.cjs')"
node -e "console.log('404 HTML',require('./scripts/audit-html.cjs').audit(require('fs').readFileSync('404.html','utf8')))"
```

改前

```text
form-name: 3
  teyvat/characters.html:45:11 <input>
  teyvat/characters.html:48:11 <select>
  teyvat/characters.html:49:11 <select>
HTML audit: 53 pages, 3 issues
Static a11y: 53 HTML pages, 0 issues
站内搜索校验通过，845 条，300 个地址，含新子站增量测试。
404 CI steps: 0
全站导览 9 个板块，49 个页面，404 含 12 个子站。
两页与磁盘一致。
SEO audit failed: 2 of 53 HTML pages with errors.
404 HTML []
```

改后

```text
form-name: 4
  links-graph.html:175:9 <input>
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
HTML audit: 55 pages, 4 issues
Static a11y: 55 HTML pages, 0 issues
AssertionError [ERR_ASSERTION]: 重复记录 /
404 CI steps: 1
全站导览 9 个板块，50 个页面，404 含 12 个子站。
两页与磁盘一致。
SEO checks: duplicateTitles=0, duplicateDescriptions=0, longDescriptions=0, brokenOgImages=0, brokenCanonicals=0, invalidJsonLd=0
SEO audit passed: 55 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
404 HTML []
```

同时还有其他页面和索引在变化。中间一次校验出现索引过期和 sitemap.html 需重新生成，末次导览已通过。最终搜索完整性检查仍报首页重复，HTML 检查的 4 项均位于其他页面。404 保留 noindex，在新索引中有 0 条记录。没有为消除这些报错修改其他页面或重建索引。

```powershell
node -e "const j=require('./search-index.json'),x=j.filter(e=>e.url==='/');console.log('index entries',j.length,'root entries',x.length,'distinct root titles',new Set(x.map(r=>r.title)).size)"
```
```text
index entries 903 root entries 55 distinct root titles 54
```

以下三条命令无报错输出。

```powershell
node --check assets/site-404.js
node --check tests/site-404-browser.cjs
git diff --check -- .github/workflows/browser-smoke.yml
```

自动审批以策略限制为由拒绝递归删除本轮浏览器临时目录。四个临时目录留在工作区，未加入 CI 或站点资源。

TASK_DONE
