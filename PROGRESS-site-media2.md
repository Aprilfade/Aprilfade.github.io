# 第二轮图片减重

在已有工作区上量基线，第一轮改过的首页两档主图和派蒙徽章都计入起点。按续接指令排除 `works/` 和 `changelog/`，测试产物 `artifacts/` 也不计入站点。工具为 Node 22.23.4、Playwright 1.56.1、本机 Chrome 159.0.8154.113、Python 和 Pillow 13.0.0。未装包。未找到 sharp、cwebp、magick 或 ffmpeg，Pillow 的 WebP 编解码可用。

**站点和报告原有 27 份图片，共 4,812,759 B，改后 28 个共 1,152,045 B，净减 3,660,714 B（76.1%）。** 新增的一份是直播页的小屏背景。三张报告截图占了大头，原来 4,153,828 B，现为 619,550 B，少了 85.1%。这次测量的 45 页都没有请求这三张图。单算页面可用的文件，含备用分辨率、分享头像和图标，合计 658,931 → 532,495 B，减了 19.2%。

## 哪些图变了

- `shots/` 三份 PNG 用 Pillow 转 WebP，质量 92，method 6，保留原像素尺寸。逐张确认格式、可解码和尺寸，再移除原 PNG。更新了 [原报告的三个链接](PROGRESS-site-teyvat3d.md) 和 `tests/teyvat3d-browser.cjs` 的可选导出。今后 `TEYVAT3D_SHOTS=1` 直接用浏览器 Canvas 输出质量 0.92 的 WebP，无需额外运行 Python。场景复位比较仍使用原来的无损截图。
- `assets/` 两档荧用质量 82，派蒙用 85，均为 method 6。尺寸、预加载、候选图和首屏优先级不变。透明通道逐像素相同，颜色有损。高倍屏选中大图加徽章时，两份文件合计 179,486 → 133,242 B。
- `bililive/dusk.webp` 保留 1440×900，质量 83。又用改前图 Lanczos 缩到 720×450，质量 85。按原布局写 `srcset` 和 `sizes`，窄屏最多显示 660px，双栏最多约 606px。两档合计 78,494 B，原文件 79,846 B。
- EXEsystem 四张、QQBot 三张界面图重新做无损 WebP 编码，quality 100，method 6。重新解码后七份 RGB 逐像素相等，保留放大图的文字和尺寸。小型 SVG 已是矢量图，保留原格式。
- `avatar.jpg` 用于社交预览和触屏图标，保留 JPEG 和现有路径，Lanczos 缩至 448×448，渐进编码质量 88。`favicon.png` 保留 64×64 的 PNG，用 256 色调色板和优化编码。两项优先照顾分享抓取器和图标兼容性。站点图标 8,323 → 3,177 B，单次冷取少 5,146 B。
- 8 份子站 HTML 仅改 19 个图片标签。首屏标志、主图和插画用 eager，两个图库的 7 张截图用 lazy。检查范围内 22 个 img 均有 loading、异步解码、宽高，原有 alt 字节一致。EXEsystem 放大窗在点击后才设置 src，初始尺寸取第一张，每次打开从所选图同步宽高。QQBot 回归改到标签切换后再解码对应图片，同时校验放大窗解码。旧脚本在等待隐藏的 lazy 图时达到 175 秒运行上限，320 宽探针测到两张隐藏图在 1.5 秒后仍未开始解码。

`python -B .media2-qa/compress.py` 的输出如下。各列是目标、改前 B、改后 B、像素尺寸、PSNR（dB）或逐像素相同。新增候选图原值记 0。PSNR 对照改前图或缩放后未编码的像素，透明图先合成到同一灰底。

```text
shots/teyvat3d-day.webp 1243732 174760 (1440, 982) 36.9
shots/teyvat3d-mobile.webp 1627639 262592 (780, 2420) 37.59
shots/teyvat3d-night.webp 1282457 182198 (1440, 939) 36.37
favicon.png 8323 3177 (64, 64) 40.6
avatar.jpg 71618 52020 (448, 448) 36.69
bililive/dusk-720.webp 0 24972 (720, 450) 40.06
bililive/dusk.webp 79846 53522 (1440, 900) 42.46
assets/lumine-561.webp 66540 53076 (561, 720) 41.53
assets/lumine.webp 156690 116184 (935, 1200) 42.15
assets/paimon-badge.webp 22796 17058 (288, 288) 39.26
exesystem/images/dashboard.webp 98148 62136 (1374, 798) exact
exesystem/images/grading.webp 26898 26364 (1140, 636) exact
exesystem/images/paper.webp 16656 15914 (1329, 824) exact
exesystem/images/review.webp 37564 35866 (1668, 1194) exact
qqbot/assets/landing.webp 12376 11798 (1068, 366) exact
qqbot/assets/login.webp 5002 4894 (840, 290) exact
qqbot/assets/panel.webp 15080 14120 (1424, 400) exact
```

## 每页实际加载了多少

临时 Node 服务只在本机提供原文件，未开 HTTP 压缩，拦截站外请求。每页每档新建浏览器上下文。桌面 1440×900 @1，手机模拟 390×844 @2，未滚动、未手动切换。等 networkidle 后读取同源 Resource Timing 的 encodedBodySize，按图片路径去重并对照文件长度，计入 CSS 背景和预加载选中的文件。单独列出的 favicon.png 在不同导航中时有时无，统一从两批数据扣除。站标与页内图同源同路径的 SVG 只计一次。0 表示没有独立的页面图片请求。表格为首轮实测，单位 B。

<details>
<summary>逐页取数的实际代码，可在同一页面加载到 networkidle 后复核</summary>

```js
const data = await p.evaluate(()=>{
      const entries=performance.getEntriesByType('resource').filter(e=>!e.name.endsWith('/favicon.png') && e.encodedBodySize>0 && e.name.startsWith(location.origin+'/') && /\.(png|webp|jpe?g|gif|svg|ico|avif|webm|mp4)$/i.test(new URL(e.name).pathname))
        .map(e=>[new URL(e.name).pathname,e.encodedBodySize]).sort();
      const files=[...new Map(entries)]; const images=[...document.images].map(i=>[i.getAttribute('src'),i.naturalWidth,Math.round(i.getBoundingClientRect().top),i.clientWidth]);
      return {bytes:files.reduce((s,[,n])=>s+n,0),files,images};
    });
```

</details>

| 页面 | 桌面改前 | 桌面改后 | 手机改前 | 手机改后 |
| --- | ---: | ---: | ---: | ---: |
| `/` | 89336 | 70134 | 89336 | 70134 |
| `/404.html` | 0 | 0 | 0 | 0 |
| `/ai/` | 4909 | 4909 | 4909 | 4909 |
| `/bililive/` | 80181 | 25307 | 80181 | 25307 |
| `/ds-proxy/` | 6649 | 6649 | 6649 | 6649 |
| `/exesystem/` | 106897 | 113163 | 150451 | 113163 |
| `/pcm26/` | 0 | 0 | 0 | 0 |
| `/pcm26/checkpoint/` | 0 | 0 | 0 | 0 |
| `/pcm26/cross-references/` | 0 | 0 | 0 | 0 |
| `/pcm26/database/` | 0 | 0 | 0 | 0 |
| `/pcm26/fields/` | 0 | 0 | 0 | 0 |
| `/pcm26/functions/` | 0 | 0 | 0 | 0 |
| `/pcm26/graph/` | 0 | 0 | 0 | 0 |
| `/pcm26/gui/` | 0 | 0 | 0 | 0 |
| `/pcm26/history/` | 0 | 0 | 0 | 0 |
| `/pcm26/issues/` | 0 | 0 | 0 | 0 |
| `/pcm26/mods/` | 1732 | 1732 | 1732 | 1732 |
| `/pcm26/phases/` | 2583 | 2583 | 2583 | 2583 |
| `/pcm26/progress/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/gui-script-data-binding/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-110-method-table-scan/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-130-vm-stack-count/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-135-join-registration/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-157-handoff/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-25-26-coach-schema/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-40-pak-index/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-53-vm-loader/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/phase-91-addinterface/` | 0 | 0 | 0 | 0 |
| `/pcm26/records/staff-hire-fire-flow/` | 0 | 0 | 0 | 0 |
| `/pcm26/review/` | 0 | 0 | 0 | 0 |
| `/pcm26/search/` | 0 | 0 | 0 | 0 |
| `/pcm26/staff/` | 0 | 0 | 0 | 0 |
| `/pcm26/timeline/` | 0 | 0 | 0 | 0 |
| `/pcm26/traceability/` | 0 | 0 | 0 | 0 |
| `/pcm26/vm/` | 0 | 0 | 0 | 0 |
| `/pcm26/workbench/` | 0 | 0 | 0 | 0 |
| `/qqbot/` | 38245 | 36599 | 38245 | 36599 |
| `/releases/` | 3683 | 3683 | 3683 | 3683 |
| `/search.html` | 0 | 0 | 0 | 0 |
| `/sitemap.html` | 0 | 0 | 0 | 0 |
| `/teyvat/` | 6967 | 6967 | 6967 | 6967 |
| `/teyvat/act.html` | 0 | 0 | 0 | 0 |
| `/teyvat/chapters.html` | 0 | 0 | 0 | 0 |
| `/teyvat/entries.html` | 0 | 0 | 0 | 0 |
| `/teyvat/timeline3d.html` | 0 | 0 | 0 | 0 |

首页少 21.5%，直播页少 68.4%。EXEsystem 桌面首次对比反而多 6,266 B，原因是改前没请求 paper 和 grading，改后多请求了这两张。浏览器可能在脚本切换可见状态前预取靠近视口的 lazy 图。为把请求集合和文件变小的效果分开，在同一服务用保存的改前文件与现版各重测五次。EXEsystem 桌面全部有效观察范围为改前 106,897–150,451 B、改后 70,885–113,163 B。QQBot 也观察到过只取首张截图的 19,907 B。不要把偶尔没加载的图当作固定收益。

| 五次复测 | 桌面改前中位数 | 桌面改后 | 手机改前中位数 | 手机改后 | 同口径降幅 |
| --- | ---: | ---: | ---: | ---: | ---: |
| EXEsystem | 150451 | 113163 | 150451 | 113163 | 24.8% |
| QQBot | 38245 | 36599 | 38245 | 36599 | 4.3% |

## 命令和验证记录

下列 `.media2-qa/` 是工作区内的一次性脚本、原始副本和隔离的浏览器目录，验证后清理。`run.cjs` 启动本机服务，逐个执行 Node 脚本，给直播检查附加 `--browser`。Playwright 默认 Chromium 缺失，用预加载脚本切到已安装的 Chrome。检查范围排除了两处并行目录及指向它们的入口、临时 QA 目录。只在测试进程内从目录枚举、首页链接和 sitemap 输入里过滤这些入口，没有修改链接检查文件或站点链接。外站请求被拦截。未实机验证手机，未测线上缓存，未提交或推送。

```text
python -B .media2-qa/inventory.py
# 改前与改后各运行一次，输出节选
pages 45 images 22 missing {'loading': 16, 'decoding': 19, 'width': 1, 'height': 1}
media 27 4812759 bytes
pages 45 images 22 missing {'loading': 0, 'decoding': 0, 'width': 0, 'height': 0}
media 28 1152045 bytes
alt identical True
net saving 3660714
$env:MEASURE='before'
node .media2-qa/run.cjs .media2-qa/measure.cjs
pages 46 samples 92 errors []
.media2-qa/measure.cjs exit 0
# 续接前额外采到作品页，未修改该目录。续接后剔除这一页的两个样本，上表保留 45 页。
$env:MEASURE='after'
node .media2-qa/run.cjs .media2-qa/measure.cjs
pages 45 samples 90 errors []
.media2-qa/measure.cjs exit 0

$env:ORIGINAL=1
$env:MEASURE='multi-before'
node .media2-qa/run.cjs .media2-qa/repeat.cjs

/exesystem/ 150451 150451 150451 150451 150451 150451 150451 150451 150451 150451
/qqbot/ 38245 38245 38245 38245 38245 38245 38245 38245 38245 38245
pages 2 samples 20 errors []
.media2-qa/repeat.cjs exit 0
Remove-Item Env:ORIGINAL
$env:MEASURE='multi-after'
node .media2-qa/run.cjs .media2-qa/repeat.cjs
/exesystem/ 113163 113163 113163 113163 113163 113163 113163 113163 113163 113163
/qqbot/ 36599 36599 36599 36599 36599 36599 36599 36599 36599 36599
pages 2 samples 20 errors []
.media2-qa/repeat.cjs exit 0
```

首次给五次复测做对照重放时，服务返回原文件，校验却取了新版的磁盘长度。已让两者读同一份副本并重新采样，以上五次复测均通过字节校验。

改前检查节选。子站自带的四个检查用改前副本重放。EXEsystem 浏览器检查曾在收集请求的数组上失败，同一份原文件重跑通过。发布页静态规则见后文。

```text
node .media2-qa/run.cjs tests/link-integrity.cjs tests/qqbot-integrity.cjs tests/ai-workflow-integrity.cjs tests/pcm26-project-integrity.cjs
Site link and asset integrity passed: 45 HTML pages, 12 CSS files, 667 local references and 208 fragment references checked.
PASS QQBot and homepage: 71 local references, JSON-LD, 4 scripts, 3 screenshots.
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
node .media2-qa/run.cjs tests/home-images-browser.cjs tests/qqbot-browser.cjs tests/ai-workflow-browser.cjs tests/ds-proxy-browser.cjs tests/pcm26-project-browser.cjs tests/teyvat3d-browser.cjs
Homepage image selection, preload reuse and shared badge passed at six screen settings.
tests/home-images-browser.cjs exit 0
PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
tests/qqbot-browser.cjs exit 0
PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
tests/ai-workflow-browser.cjs exit 0
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
tests/ds-proxy-browser.cjs exit 0
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
tests/pcm26-project-browser.cjs exit 0
AssertionError [ERR_ASSERTION]: reset should restore the stopped scene
$env:ORIGINAL=1
node .media2-qa/run.cjs bililive/check.cjs exesystem/check.cjs releases/check.cjs releases/browser.cjs
PASS biliLive-tools project entry, sources, benchmarks and public text
PASS biliLive-tools navigation, layout, preview, keyboard and no-script fallback
bililive/check.cjs exit 0
EXEsystem content, links and four lossless WebP files passed.
exesystem/check.cjs exit 1
releases/check.cjs exit 1
PASS releases: homepage round trips, touch, keyboard, no JS and 13 widths.
releases/browser.cjs exit 0
node .media2-qa/run.cjs exesystem/check.cjs
EXEsystem content, links and four lossless WebP files passed.
Homepage, gallery, keyboard, resizing and no-script checks passed.
exesystem/check.cjs exit 0
```

改后检查在新的 PowerShell 进程中执行，未启用 ORIGINAL。可选的 3D 截图输出到隔离目录，避免覆盖刚转好的文件。默认 Chrome 下，改前的场景复位全等断言重复失败。抽取两帧比较，597,600 个像素中 3 个像素的单通道相差 1。使用 `--disable-gpu-rasterization --disable-partial-raster --force-color-profile=srgb` 后原断言通过，未调整断言或容差。

```text
node .media2-qa/run.cjs .media2-qa/measure.cjs tests/link-integrity.cjs tests/qqbot-integrity.cjs tests/ai-workflow-integrity.cjs tests/pcm26-project-integrity.cjs tests/home-images-browser.cjs tests/ai-workflow-browser.cjs tests/ds-proxy-browser.cjs tests/pcm26-project-browser.cjs bililive/check.cjs exesystem/check.cjs releases/browser.cjs
Site link and asset integrity passed: 45 HTML pages, 12 CSS files, 669 local references and 208 fragment references checked.
tests/link-integrity.cjs exit 0
PASS QQBot and homepage: 71 local references, JSON-LD, 4 scripts, 3 screenshots.
tests/qqbot-integrity.cjs exit 0
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
tests/ai-workflow-integrity.cjs exit 0
PCM26 project pages passed: routes, IDs, handover rows, verification limits and static markup.
tests/pcm26-project-integrity.cjs exit 0
Homepage image selection, preload reuse and shared badge passed at six screen settings.
tests/home-images-browser.cjs exit 0
PASS AI workflow: navigation, archive, tool list, keyboard, return trip, night mode and no JS.
tests/ai-workflow-browser.cjs exit 0
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
tests/ds-proxy-browser.cjs exit 0
PCM26 project pages passed without JS: both entries, links, keyboard, rewards and 10 widths.
tests/pcm26-project-browser.cjs exit 0
PASS biliLive-tools project entry, sources, benchmarks and public text
PASS biliLive-tools navigation, layout, preview, keyboard and no-script fallback
bililive/check.cjs exit 0
EXEsystem content, links and four lossless WebP files passed.
Homepage, gallery, keyboard, resizing and no-script checks passed.
exesystem/check.cjs exit 0
PASS releases: homepage round trips, touch, keyboard, no JS and 13 widths.
releases/browser.cjs exit 0
$env:CPU_RASTER=1
$env:EXPORT_SHOTS=1
node .media2-qa/run.cjs tests/teyvat3d-browser.cjs tests/qqbot-browser.cjs
Teyvat 3D browser checks passed with Chromium 159.0.8154.113.
tests/teyvat3d-browser.cjs exit 0
PASS QQBot: both homepage entries, navigation, image decoding, gallery, keyboard and no-JS fallback.
tests/qqbot-browser.cjs exit 0
node .media2-qa/run.cjs .media2-qa/validate.cjs
biliLive 6 screen settings, exactly one expected dusk image each
EXEsystem 390 all four modal dimensions and decoding passed
EXEsystem 1440 all four modal dimensions and decoding passed
decoded [ '1440x982', '1440x939', '780x2420', '448x448', '64x64' ]
.media2-qa/validate.cjs exit 0
python -B .media2-qa/markup.py
markup: 22 images, 21 static src dimensions or SVG ratios, srcset widths OK; non-image markup and alt unchanged
```

`node --check exesystem/preview.js`、`node --check tests/qqbot-browser.cjs` 和 `node --check tests/teyvat3d-browser.cjs` 均无报错。另用 Pillow 打开导出的三个文件，并核对原报告链接，得到以下输出。

```text
teyvat3d-day.webp WEBP (1440, 982) 177604
teyvat3d-mobile.webp WEBP (780, 2420) 181008
teyvat3d-night.webp WEBP (1440, 939) 171374
preview targets 3 True
```

**仍有一条既有静态规则失败。** `node .media2-qa/run.cjs releases/check.cjs` 在原文件和现版均报 `AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression`，`operator: 'doesNotMatch'`，`releases/check.cjs exit 1`。检查第 32 行禁止任何 script，改前和改后页面均带 `../assets/site-search-entry.js`。本轮只在该页的一张插图上补属性，保留了搜索脚本和这条检查。发布页的真实浏览器回归、图片解码和 13 档宽度已通过。
