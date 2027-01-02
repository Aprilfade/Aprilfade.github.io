# 微缩图鉴第二轮

重读了上一轮的报告、展台代码、首页入口和两个生成器。首页已有一条指向 `./works/` 的导航。改前磁盘上的 sitemap 恰好已经列了作品页，但当前 HTML 有 `noindex, follow`，从源码重扫会丢掉它。旧搜索索引和重扫结果都没有作品页。

在站点根目录运行下面的命令，保留了输出。

```text
> node works/check.mjs
models/windrest.glb 2643636 bytes, 41297 triangles
models/blossom.glb 4341076 bytes, 50922 triangles
PASS: one homepage link, two embedded GLBs, six WebP shots, local resources and imports only.
Exit 0
> node tests/site-search-integrity.cjs
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
Exit 0
> node tests/link-integrity.cjs
Site link and asset integrity passed: 46 HTML pages, 12 CSS files, 604 local references and 201 fragment references checked.
Exit 0
```

浏览器沿用 `PROGRESS-site-works.md` 中的 PowerShell 函数 `Test-SiteBrowser`，仅把临时目录统一替换为 `works/.verify2`。用已有 Chrome 和 Playwright，静态服务仅监听本机回环地址。以下为改前输出。

```text
> Test-SiteBrowser works/browser.cjs
works/browser.cjs
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
Exit 0
> Test-SiteBrowser tests/site-search-browser.cjs
tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、全部入口、筛选、键盘、直达链接和加载失败。
Exit 0
> Test-SiteBrowser tests/browser-smoke.cjs
tests/browser-smoke.cjs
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
Exit 0
```

## 公路车和旧截图

只读用户指定的 `strada-26.glb`。源文件有 80 个网格、17 种材质，没有动画、外置贴图或其他外部资源。用一次性 Node 脚本在内存里重打包，仓库里只放 `works/models/strada-26.glb`。按网格包围盒的中心和最大半边长做平移与等比缩放，位置改用归一化的 16 位有符号整数，法线改用归一化的 8 位有符号整数。颜色保留原浮点数，量化后属性完全一致的顶点共用索引，三角形顺序不变。站内的 GLTFLoader 支持 `KHR_mesh_quantization`，没有加解码器或新依赖。

用 `node -` 在标准输入中执行转换和对照检查。检查时用展台自己的 GLTFLoader 分别读两份 GLB，将每个三角形的三个顶点按索引变换到世界坐标，逐项比较位置、法线夹角、顶点颜色、材质和三角形面积。坐标量化有少量误差，以下是两个命令的输出。

```text
bytes 7310420 -> 3690452 MiB 3.52 saved 49.5%
vertices 239335 -> 177049 triangles 242322 max error 0.012897 mm 0.3808 degrees
bounds (m) 1.676000 1.003198 0.480704
bounds (m) 1.676000 1.003198 0.480704
80 meshes, 17 materials unchanged, 242322 triangles, vertex colors identical
max error 0.012897 mm 0.3808 degrees, degenerate faces 0 -> 0 new 0
```

第三件的直链为 `/works/#strada`。展台仍按需加载，切换回来复用模型。公路车单独使用浅色背景和地面投影，三个机位分别看整车、传动和车把。返回浮岛后恢复原来的天空、灯光和视角。窄屏将三枚按钮单独排一行，避免站名折行。

用本机浏览器在 1920 × 1440 下打开公路车，隐藏工具栏和边框，依次取三个机位的画面。用 `python -B` 和已有 Pillow 缩到 1440 × 1080，WebP 质量 88，供看图和无 WebGL 时使用。三张共 291,918 字节。调整机位后的最终输出如下。

```text
strada.webp 1440 1080 99902
drive.webp 1440 1080 129166
bars.webp 1440 1080 62850
Exit 0
```

上一轮的 `works/.regression` 仍有 28 张 PNG 和 1 张 JPG。确认目录位于展台内且没有重解析点，核对截图的文件名、数量和字节数后，使用 `Remove-Item -LiteralPath` 逐文件清理并移除空目录。保留 `works/shots` 的正式图片，站点根目录的截图未动。

```text
> Get-ChildItem -File -Recurse -Force -LiteralPath works/.regression | Measure-Object -Sum Length | Select-Object Count,Sum
Count      Sum
-----      ---
   29 44751017
> Test-Path -LiteralPath works/.regression
False
```

## 收录情况

移除了展台的 robots 标签并更新了描述。两个生成器遇到 `noindex` 都会忽略整页，遇到目录下的 `index.html` 会保留目录的尾斜杠。作品选择通过 URL 片段完成，三个模型共用 `/works/` 一个页面地址。首页和两份生成脚本均未改。生成前重读时，C1 的更新志也已出现在扫描范围内。对比 `require('./scripts/build-sitemap.cjs').build()`、`require('./scripts/build-search-index.cjs').build()` 与当时的磁盘文件，再按要求用原命令生成，两份共享产物都保留自动扫描结果。

```text
sitemap stored / build / removed / added 43 44 0 1
search stored / build 258 281 removed {} added { changelog: 22, works: 1 }
> node scripts/build-sitemap.cjs
sitemap.xml: 44 URLs, scan started 2027-01-02T03:24:16.080Z
Exit 0
> node scripts/build-search-index.cjs
站内搜索：281 条，139600 B，ai / bililive / changelog / ds-proxy / exesystem / 主页 / pcm26 / qqbot / releases / teyvat / works
Exit 0
stored sitemap 44 works 1
build sitemap 44 works 1
stored index 281 works 1
build index 281 works 1
> node works/check.mjs
models/windrest.glb 2643636 bytes, 41297 triangles
models/blossom.glb 4341076 bytes, 50922 triangles
models/strada-26.glb 3690452 bytes, 242322 triangles
PASS: one homepage link, three embedded GLBs, nine WebP shots, local resources and imports only.
Exit 0
> node tests/site-search-integrity.cjs
站内搜索校验通过，281 条，277 个地址，含新子站增量测试。
Exit 0
> node tests/link-integrity.cjs
Site link and asset integrity passed: 47 HTML pages, 13 CSS files, 681 local references and 229 fragment references checked.
Exit 0
```

第一次改后跑浏览器，三个模型的桌面交互都通过了。手机模拟在双指缩放后立即改视口并点击公路车，首次触摸只收到触摸事件，没有生成 click。站内搜索浏览器测试在 `/bililive/` 检测到两个入口。主冒烟脚本在中断前只看到部分输出，续跑后的完整结果见下文。

```text
> Test-SiteBrowser works/browser.cjs
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
locator.waitFor: Timeout 18000ms exceeded.
  - waiting for getByRole('heading', { name: '公路车', exact: true }) to be visible
Exit 1
> Test-SiteBrowser tests/site-search-browser.cjs
AssertionError [ERR_ASSERTION]: /bililive/
2 !== 1
Exit 1
```

## 中断后复核

续跑时重读了本报告和展台文件。两份生成脚本的 SHA-256 前 12 位与改前相同。全站搜索的入口脚本和浏览器测试在这期间有其他工作线的修改，直接重跑当前版本已通过，未改它们。

```text
> Get-FileHash -Algorithm SHA256 -LiteralPath scripts/build-search-index.cjs,scripts/build-sitemap.cjs | ForEach-Object {Write-Output ((Split-Path $_.Path -Leaf)+' '+$_.Hash.Substring(0,12))}
build-search-index.cjs 26702000D204
build-sitemap.cjs 842E785B147B
> Test-SiteBrowser tests/site-search-browser.cjs
tests/site-search-browser.cjs
全站搜索交互通过，覆盖手机、桌面、子站面板、11 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
Exit 0
> Test-SiteBrowser tests/browser-smoke.cjs
tests/browser-smoke.cjs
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
Exit 0
```

用本机 Chrome 记录手势事件，模拟双指缩放结束后约 50 毫秒内再轻触，浏览器偶发不派发 click。展台测试改为先在 320 像素下由公路车直链进入，触摸切换并检查缓存，再在 390 像素下验证花信直链和双指缩放。保留了触摸、缩放断言。无 WebGL 的回归曾在切换时取到上一件作品的链接，现改为等对应标题出现后分别验证公路车、花信的静态海报与大图。

重复检查时还遇到一次复位像素比较失败。单独连续六次检查公路车，每次复位都能恢复原图。现在用连续两张相同的局部截图确认画面稳定，最多截四次，仍要求复位画面与初始画面逐字节相等。这些调整仅在 `works/browser.cjs` 里。下面先列两次中间失败的关键行，再列最后连续三次通过的相同输出。

```text
> Test-SiteBrowser works/browser.cjs
locator.click: Timeout 18000ms exceeded.
  - waiting for locator('article:visible .shots a').first()
    - locator resolved to <a href="./shots/strada.webp">…</a>
Exit 1
> Test-SiteBrowser works/browser.cjs
AssertionError [ERR_ASSERTION]: Reset must restore the original scene
Exit 1
> foreach ($round in 1..3) { Write-Output "Run $round"; Test-SiteBrowser works/browser.cjs; if ($LASTEXITCODE -ne 0) {break} }
Run 1
works/browser.cjs
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
Exit 0
Run 2
works/browser.cjs
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
Exit 0
Run 3
works/browser.cjs
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
Exit 0
```

用同一个回环服务另测了公路车全屏、刷新直链和 320 到 1920 像素的 16 种布局。初次在 PowerShell 里用管道传入中文查询时，默认 us-ascii 把中文变成了问号，第二个词等待超时。设为 UTF-8 后重新跑。下面是 `node - works/browser.cjs` 的内联 Playwright 检查片段，`url` 为服务根地址，`page` 为新建的浏览器页面。

```js
const assert = require('node:assert/strict');
for (const term of ['风栖屿', '花信', '自行车', '公路车', 'VETTA STRADA 26']) {
  await page.goto(url + 'search.html?q=' + encodeURIComponent(term));
  const hit = page.locator('#results a[href="/works/"]');
  await hit.first().waitFor();
  assert.equal(await hit.count(), 1);
  console.log('PASS:', term, '->', await hit.getAttribute('href'));
}
await page.locator('#results a[href="/works/"]').click();
await page.waitForSelector('#stage.ready[data-work="windrest"]');
await page.click('[data-work="strada"]');
await page.waitForSelector('#stage.ready[data-work="strada"]');
assert.equal(await page.locator('article:visible .english').innerText(),'VETTA STRADA 26');
assert.equal(new URL(page.url()).hash, '#strada');
console.log('PASS: search -> works/ -> #strada');
```

```text
PASS: 风栖屿 -> /works/
PASS: 花信 -> /works/
PASS: 自行车 -> /works/
PASS: 公路车 -> /works/
PASS: VETTA STRADA 26 -> /works/
PASS: search -> works/ -> #strada
Exit 0
```

布局和直链实测输出节选

```text
PASS: strada fullscreen enter / exit
PASS: search click opens works/, direct #strada reload requests only strada-26.glb
PASS: 16 layouts 320-1920px, no wrapping of brand, no nav or toolbar overlap
Exit 0
```

从源码再生成到内存，对照落盘内容。这也检查了两份文件中作品目录地址各出现一次。

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
const fs = require('node:fs'), assert = require('node:assert/strict');
const xml = fs.readFileSync('sitemap.xml','utf8'), search = fs.readFileSync('search-index.json','utf8');
const builtXML = require('./scripts/build-sitemap.cjs').build(), entries = require('./scripts/build-search-index.cjs').build();
const matches = entries.filter(e => e.url === '/works/');
const count = xml.split('/works/</loc>').length - 1;
console.log('sitemap', xml.split('<url>').length-1, 'works', count, 'matches build', xml === builtXML);
console.log('search', entries.length, 'works', matches.length, 'matches build', search === JSON.stringify(entries)+'\n');
assert.equal(count,1);
assert.equal(matches.length,1);
for (const name of ['风栖屿','花信','VETTA STRADA 26','公路车','自行车']) assert(JSON.stringify(matches[0]).includes(name));
console.log(matches[0].url, matches[0].title, matches[0].summary);
assert(xml === builtXML && search === JSON.stringify(entries)+'\n');
'@ | node -
Write-Output "Exit $LASTEXITCODE"
```

```text
sitemap 44 works 1 matches build true
search 281 works 1 matches build true
/works/ 微缩图鉴 · 代码建模作品 旋转三件代码建模作品，探访风栖屿与花信的浮岛风车，近看 VETTA STRADA 26 公路车的链条、飞轮与弯把。
Exit 0
```

## 最后留下的文件

本轮主冒烟测试用的 `works/.verify2/artifacts` 只有 12 张 `desktop-*.png`。核对目录和文件清单后用 `Remove-Item -LiteralPath` 清了这批图和两个空目录。初始 `works/` 总计 52,565,101 字节，扣除上轮临时图后为 7,814,084 字节。最终目录 11,800,584 字节，正式内容净增 3,986,500 字节，含旧截图在内的工作区目录净减 40,764,517 字节。

```text
> Get-ChildItem -LiteralPath works/.verify2 -File -Recurse -Force | Measure-Object -Sum Length | Format-List Count,Sum
Count : 12
Sum   : 34800001
> Get-ChildItem -LiteralPath works -Recurse -Force -File | Measure-Object -Property Length -Sum | Format-List Count,Sum
Count : 24
Sum   : 11800584
> Get-ChildItem -LiteralPath works/models,works/shots -Recurse -Force -File | Group-Object Extension | ForEach-Object {Write-Output "$($_.Name) $($_.Count) files $(($_.Group|Measure-Object -Sum Length).Sum) bytes"}
.glb 3 files 10675164 bytes
.webp 9 files 872684 bytes
> Get-ChildItem -LiteralPath works -File -Force -Recurse | Where-Object { $_.Extension -in '.png','.jpg' } | Measure-Object | Format-List Count
Count : 0
> Test-Path -LiteralPath works/.regression,works/.verify2
False
False
> git diff --check -- sitemap.xml
warning: in the working copy of 'sitemap.xml', LF will be replaced by CRLF the next time Git touches it
git diff --check exit 0
```

手工改动限于 `works/` 与这份记录。两个构建命令写入 `sitemap.xml`、`search-index.json`。没有安装依赖、提交、推送或部署。浏览器验证使用本机 Chrome 的软件 WebGL 与触屏模拟，未实机验证手机和线上站点。

TASK_DONE
