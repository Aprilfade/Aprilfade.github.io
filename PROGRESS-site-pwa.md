# 首页离线壳

这轮只处理首页。工作区原来已有首页、样式、脚本和测试等改动，以磁盘上的版本为基线，保留原改动。没有安装依赖。

## 动手前

首页直接加载 site.css、site.js，空闲时再插入 site-enhancements.js。首屏用到两档主图和共享徽章。搜索由 search.html 单独加载 search-index.json，后面会让这些请求继续走原来的网络路径。

以下是改动前在仓库根目录运行的命令和输出。两条语法检查都退出 0，没有输出。HTML 审计只摘录汇总行。

```text
> node --version
v22.23.4
> node --check assets/site.js
> node --check assets/site-enhancements.js
> node scripts/audit-html.cjs
HTML audit: 48 pages, 0 issues
> node scripts/audit-a11y.cjs
Static a11y: 48 HTML pages, 0 issues
> node tests/site-search-integrity.cjs
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
```

```text
> node scripts/audit-seo.cjs
SEO audit passed: 48 HTML pages, descriptions <= 160 characters, canonical URLs, OG/Twitter images and JSON-LD checked.
> node -e "const fs=require('node:fs');console.log('PWA check:', ['sw.js','manifest.webmanifest','assets/pwa-register.js'].filter(x=>!fs.existsSync(x)).join(', ') || 'ready')"
PWA check: sw.js, manifest.webmanifest, assets/pwa-register.js
```

## 已接入首页

index.html 的 head 里增加 manifest 链接和延迟执行的 assets/pwa-register.js，保留现有 favicon 和 Apple 触摸图标。manifest.webmanifest 使用首页标题、浅色主题色和相对路径，安装后以 standalone 模式从 ./ 启动。

图标用已有 Pillow 从方形头像生成。源图边长 448，512 版做了轻微放大，两版都转为 256 色 PNG 以控制大小。原图未改。下面是 PowerShell 命令和回读输出。

```powershell
@'
from PIL import Image
with Image.open("avatar.jpg") as avatar:
    print("avatar.jpg", avatar.size)
    for n in (192, 512):
        target = f"assets/icon-{n}.png"
        avatar.convert("RGB").resize((n,n), Image.Resampling.LANCZOS).quantize(256).save(target, optimize=True)
        with Image.open(target) as icon:
            print(target, icon.format, icon.size)
            icon.verify()
'@ | python -
```

```text
avatar.jpg (448, 448)
assets/icon-192.png PNG (192, 192)
assets/icon-512.png PNG (512, 512)
```

sw.js 安装时一次性添加清单，包含首页、样式、主脚本、延后加载的增强脚本、注册脚本、两档主图、徽章、favicon、manifest 和两张图标。仅处理与清单完整 URL 相符的 GET，站点根目录与 index.html 共用一个离线副本。网络优先，正常同源 200 响应在后台更新副本，网络请求失败时才回退。HTTP 错误照常返回。外链、模型、带查询参数的请求、分段请求、搜索页和索引都不经过这层缓存。搜索继续沿用浏览器和服务器原有的 HTTP 缓存规则。

发布新版离线壳时，把 sw.js 的 VERSION 从 v1 递增，和对应的静态文件一同发布。注册使用 updateViaCache: 'none'，安装会重新获取清单。安装失败时不会切换到不完整版本。旧版控制的标签页全部关闭后，新版激活，按当前作用域前缀清除旧版本，并接管页面。首次安装也会接管已打开的首页。

新增 tests/site-pwa-integrity.cjs 检查脚本语法、清单和图标内容，tests/site-pwa-browser.cjs 验证离线与搜索。网关中断前，Chrome 已输出离线首页、旧缓存和搜索换版三项通过。恢复后文件仍在，继续收集退出状态和原有回归结果。

## 恢复后的复核

工作区同期仍在变，页面数从 48 增加到 53。首页又直接引入了命令面板。用 Node 将首页 script、stylesheet 的本地引用同清单比对，补齐前输出如下。

```text
Shell misses: [ './assets/command-palette.css', './assets/command-palette.js' ]
```

这两项已补入清单，静态检查也会从首页提取本地脚本和样式逐一核对。面板按需加载的搜索模块、索引不进离线清单。没有修改命令面板、搜索实现、索引或子站。

### 本地检查

下列检查都退出 0。语法检查和 diff 检查成功时没有输出。网关恢复后搜索校验一度在工作区更新期间报 ERR_ASSERTION，索引文件随后从 208776 字节变到 209352 字节，原命令复查通过。

```text
> node --check sw.js
> node --check assets/pwa-register.js
> node --check assets/site.js
> node --check assets/site-enhancements.js
> node --check tests/site-pwa-browser.cjs
> node tests/site-pwa-integrity.cjs
PWA syntax, manifest, icons and request exclusions passed.
Offline shell: 14 files, 659069 bytes.
> node tests/site-search-integrity.cjs
站内搜索校验通过，845 条，300 个地址，含新子站增量测试。
> node tests/command-palette-integrity.cjs
命令面板自检通过，14 个入口，48 个独立页面，含索引别名、参数、锚点、去重和新增工具。
> node scripts/audit-a11y.cjs
Static a11y: 53 HTML pages, 0 issues
> git diff --check -- index.html
```

全站 HTML、SEO 检查各退出 1。下面摘录全部报错项和汇总。报错在两个本轮未改的页面。

```text
> node scripts/audit-html.cjs
form-name: 3
  teyvat/characters.html:44:11 <input>
  teyvat/characters.html:47:11 <select>
  teyvat/characters.html:48:11 <select>
HTML audit: 53 pages, 3 issues
> node scripts/audit-seo.cjs
pcm26/flow/index.html: unexpected og:type
teyvat/characters.html: missing canonical, og:type, og:title, og:description, og:url, og:site_name, og:locale, og:image, og:image:alt, twitter:card, twitter:title, twitter:description, twitter:image, twitter:image:alt
SEO audit failed: 2 of 53 HTML pages with errors.
```

单验首页时，第一次过滤目录会让 SEO 检查找不到原有图片，改为直接调用原审计函数并保留完整文件视图。未修改审计脚本。

```powershell
@'
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync('index.html','utf8');
console.log('Homepage HTML issues:', require('./scripts/audit-html.cjs').audit(html).length);
const source = fs.readFileSync('scripts/audit-seo.cjs','utf8');
const audit = new Function('require','__dirname',source.slice(0, source.lastIndexOf('let count = 0;')) + '\nreturn audit;')(require, path.resolve('scripts'));
console.log('Homepage SEO issues:', audit('index.html').length);
'@ | node
```

```text
Homepage HTML issues: 0
Homepage SEO issues: 0
```

### Chrome 回归

Playwright 1.56.1 的默认浏览器缺失，使用本机 Chrome 159.0.8154.113。每个测试在独立浏览器上下文和仓库内临时目录执行。通过 PowerShell 将临时 Node 启动代码传给 node，用 127.0.0.1 随机端口服务当前工作区并设置 SITE_BASE_URL。启动器把 Playwright 的 channel 指向 chrome，阻止外部域名解析。下面按实际执行的测试入口列命令，未改原测试代码。测试输出省略了临时目录名和重复的浏览器版本行。

改动前图片、搜索和冒烟均退出 0，冒烟完整通过项与下面复跑相同，这里摘录首尾。

```text
> node tests/home-images-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
> node tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、12 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
> node tests/browser-smoke.cjs
PASS: desktop layout and interactions
PASS: forced-colors mode preserves high-contrast keyboard focus
```

补入命令面板前，命令面板检查也通过了桌面和手机两组测试。补入后，冒烟测试有一次在多个 Chrome 实例并行时超时，输出为 `locator.waitFor: Timeout 10000ms exceeded.` 和 `waiting for locator('#introScreen') to be visible`。单独运行相同脚本即通过，未改超时值。其余入口均通过，以下为最终结果。

```text
> node tests/home-images-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
> node tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、14 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
> node tests/browser-smoke.cjs
PASS: desktop layout and interactions
PASS: desktop-compact layout and interactions
PASS: desktop-medium layout and interactions
PASS: tablet layout and interactions
PASS: mobile layout and interactions
PASS: compact-mobile layout and interactions
PASS: PCM26 archive, unified cross-index search, evidence filters, empty state, topic pages and navigation
PASS: evidence links and asynchronous task deep link
PASS: desktop hero and project grid audited at 1280, 1366, 1920, 2560 and 3840px; viewport baselines captured
PASS: animated intro can be bypassed immediately by keyboard
PASS: ultra visual mode scales particles, persists explicit choice, and remains keyboard reversible
PASS: forced-colors mode preserves high-contrast keyboard focus
> node tests/command-palette-browser.cjs
1440px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
1440px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
1440px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
320px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
320px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
320px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
> node tests/site-pwa-browser.cjs
PWA install and scoped cache cleanup passed: 14 files.
Offline home and index.html passed: CSS, scripts, images and theme toggle.
Search loaded both index revisions without adding cache entries.
```

还用 PowerShell 管道启动 Node 临时服务把站点挂在 /demo/ 下。只在内存里将首次 sw.js 的 v1 替换为 v0，随后恢复 v1 并调用 registration.update()，关闭旧标签页。再给在线首页返回新响应头，等待缓存更新，断开服务端连接并刷新。实际输出如下，退出 0。

```text
Subdirectory: v1 waited with v0 still active.
After last old tab closed: only v1 remains.
Server disconnected: reload served the updated homepage, index fetch failed as expected.
```

正常部署需要 HTTPS 或本机回环地址，并至少联网访问一次，等首次安装完成。浏览器站点数据被清除后需要重新联网。这里只验证了本机 Chrome，未验证生产部署、手机实机或安装到主屏幕。未提交或推送。
