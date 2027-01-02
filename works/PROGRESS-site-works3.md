# 微缩图鉴第三轮

只改 `works/`。从站点根目录跑，使用已有的 Node v22.23.4、Playwright 和 Chrome。浏览器用回环静态服务，临时目录在 `works/.verify3`，文末附启动命令。没有装包、换 Three 或改站点公共文件。

## 改前

`node works/check.mjs` 退出 1，输出关键行如下。

```text
AssertionError [ERR_ASSERTION]: External URL in ./works/
```

现有 canonical、og:url 和两处分享图使用本站绝对地址，旧脚本在解析模型前就拦下了它们。页面原有三组预设，百分比按钮可复位，OrbitControls 已支持触摸。原来切走只移出场景，缓存继续持有解析后的模型。

`node works/browser.cjs` 在文末服务下退出 0。

```text
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand model loading, history, deep link, pinch zoom and touch layouts at 390px / 320px
PASS: WebGL fallback, no console errors or external requests
```

用同一台浏览器跑 `node works/measure.cjs`，从风栖屿开始，依次切换共四轮。以下是改前原始输出。

```text
work ready_ms heap_MiB backing_MiB GL_buffers GLB_requests
windrest - 4.58 4.73 264 1
blossom 416 4.91 8.84 388 2
strada 536 5.59 12.29 633 3
windrest 9 5.60 12.29 633 3
blossom 5 5.64 12.29 633 3
strada 5 5.71 12.29 633 3
windrest 9 5.77 12.29 633 3
blossom 4 5.77 12.29 633 3
strada 5 5.80 12.29 633 3
windrest 7 5.82 12.29 633 3
blossom 7 5.83 12.29 633 3
strada 4 5.84 12.29 633 3
```

## 改了什么

- `index.html`、`works.css` 保留每件作品的原有机位和截图，给复位按钮加了图标，调整窄屏按钮和手势提示。参数栏列出三角面、网格、材质、文件大小。来源是各自实际加载的站内 GLB，公路车提供展台版文件。
- `gallery.js`、`viewer.js` 先显示对应作品海报，按响应流累计字节。能确定长度时显示百分比，压缩响应或没有总长时显示已读 MiB。解析时换提示，失败可重试。触控沿用 OrbitControls，单指旋转，双指缩放，禁用平移。
- 切换时中止上次请求，移除旧场景模型，去重释放几何体、材质和贴图，清空渲染列表。已经开始的解析若迟到，直接释放返回的模型。共用相机、灯光、地面和渲染器。仅缓存已解析成功的三个原始 GLB Blob，回看时重新解析。
- `check.mjs` 只豁免既有的四个本站元数据标签。其他外链拦截、资源检查和 Three 版本断言保留。增加每件作品的来源、网格和材质核对。改后原版 `node works/browser.cjs` 已通过，输出与基线相同，随后扩充触摸、加载和重试用例。

## 改后的第一轮测量

`node works/measure.cjs` 输出如下。

```text
work ready_ms heap_MiB backing_MiB GL_buffers GLB_requests
windrest - 4.31 4.74 264 1
blossom 559 3.55 6.41 124 2
strada 727 4.02 5.76 245 3
windrest 63 4.75 4.74 268 3
blossom 89 3.94 6.41 128 3
strada 107 4.27 5.76 245 3
windrest 69 4.89 4.74 268 3
blossom 89 4.07 6.41 128 3
strada 95 4.46 5.76 245 3
windrest 66 5.08 4.74 268 3
blossom 85 4.19 6.41 128 3
strada 104 4.51 5.76 245 3
```

扩充 `node works/browser.cjs` 后，首次执行新增单指用例时遇到以下断言。

```text
AssertionError [ERR_ASSERTION]: Touch reset must restore the original scene
```

用同一浏览器的 CDP 发送滑动，记录 `touchstart`、`touchend`、`click`。原始记录节选如下，第一列为画面是否复原，随后是缩放、全景选中状态、事件和页面滚动量。

```text
reset same as original: false [ '100%', 'false', 'touchstart:SPAN:scale,touchend:SPAN:scale', 0 ]
reset2 same as original: true [
  '100%',
  'true',
  'touchstart:SPAN:scale,touchend:SPAN:scale,click:SPAN:scale',
  0
]
```

工具栏按钮设为 `touch-action: manipulation`。模拟滑动和轻触间隔 300 毫秒的版本通过了一次，随后两次复跑 `node works/browser.cjs` 先后遇到以下问题，分别发生在公路车滚轮缩放后和模拟滑动后点击复位时。

```text
AssertionError [ERR_ASSERTION]: Model pixels did not settle
page.waitForSelector: Timeout 18000ms exceeded.
  - waiting for locator('[data-view="0"][aria-pressed="true"]') to be visible
```

截图最多采样十张，仍要求相邻两张逐字节相等。模拟滑动后紧接轻触的 click 不稳定，最终把轻触机位、轻触复位并对比原图放在滑动之前，接着验证单指旋转画面变化、缩放比例及页面滚动量不变，再测双指缩放。滑动后立即轻触复位的连贯操作未稳定验证。还增加了两个中途切走的下载、无效模型重试和解析晚到用例，后者核对旧几何体、材质收到的 dispose 事件和当前公路车机位。

## 最终复测

`node works/check.mjs` 和 `node works/browser.cjs` 依次退出 0。

```text
models/windrest.glb 2643636 bytes, 41297 triangles, 88 meshes, 79 materials
models/blossom.glb 4341076 bytes, 50922 triangles, 31 meshes, 6 materials
models/strada-26.glb 3690452 bytes, 242322 triangles, 80 meshes, 17 materials
PASS: one homepage link, three embedded GLBs, nine WebP shots, local resources and imports only.
PASS: homepage project link opens works/
PASS: windrest render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: blossom render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: strada render, drag, wheel, reset, keyboard, presets and three screenshots
PASS: on-demand models, history, deep link, single-touch rotation, reset, pinch and 390px / 320px layouts
PASS: poster, byte progress with and without totals, cancellation, failed parse and retry
PASS: late geometry and material disposal, selected model unchanged
PASS: WebGL fallback, no console errors or external requests
```

`node works/measure.cjs` 退出 0。

```text
work ready_ms heap_MiB backing_MiB GL_buffers GLB_requests
windrest - 4.33 4.74 264 1
blossom 431 3.56 6.41 124 2
strada 500 4.03 5.76 245 3
windrest 59 4.70 4.74 268 3
blossom 69 3.92 6.41 128 3
strada 146 4.24 5.76 245 3
windrest 62 4.86 4.74 268 3
blossom 79 4.03 6.41 128 3
strada 92 4.45 5.76 245 3
windrest 63 5.09 4.74 268 3
blossom 74 4.19 6.41 128 3
strada 95 4.51 5.76 245 3
```

在 1440 × 900 的本机 Chrome 无头窗口中，用脚本点击切换，计时到动画帧首次观察到目标作品的 `#stage.ready`。首屏没有点击，记为横线。等一帧并通过 CDP 主动回收垃圾后读 `Runtime.getHeapUsage` 的 `usedSize` 和 `backingStorageSize`，单位 MiB。WebGL 计数为 createBuffer 与 deleteBuffer 的累计差，包含公共地面，不能据此推算显存字节数。最后一列是累计 GLB 请求数。

| 指标 | 改前 | 最终 |
| --- | ---: | ---: |
| 首切花信 / 公路车（毫秒） | 416 / 536 | 431 / 500 |
| 后三轮九次回看中位数（毫秒） | 5 | 74 |
| 第四轮公路车 JS 堆（MiB） | 5.84 | 4.51 |
| 第四轮公路车 backing storage（MiB） | 12.29 | 5.76 |
| 第四轮风栖屿 / 花信 / 公路车的 WebGL 缓冲区数 | 633 / 633 / 633 | 268 / 128 / 245 |
| 四轮合计 GLB 请求 | 3 | 3 |

三个源文件共 10.18 MiB，作为 Blob 缓存到当前页面关闭或刷新。这部分存储未单独测量，不能把表内数值当作浏览器总内存。回看多花的时间主要用于重新解析并上传模型，后面三轮缓冲区数按作品稳定重复。测量使用本机回环服务，不包含公网延迟和屏幕合成时间。触控为 Chrome 模拟，未在实体手机上验证。未提交或推送。

## 本机复跑

在站点根目录执行下列 PowerShell。测量时只需把最后的 `works/browser.cjs` 换成 `works/measure.cjs`。

```powershell
$env:TEMP = $env:TMP = (New-Item -ItemType Directory -Force -Path works/.verify3).FullName
$env:WORKS_BROWSER='chrome'
$env:NO_COLOR='1'
[Console]::OutputEncoding=$OutputEncoding=[Text.UTF8Encoding]::new()
@'
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const server = http.createServer((req,res)=>{
  const url = new URL(req.url, 'http://127.0.0.1/');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (!/^\/(?:works\/|assets\/|shots\/|index\.html$|favicon\.png$|avatar\.jpg$|search-index\.json$)/.test(p) || /\\|\.\./.test(p)) return res.writeHead(404).end();
  fs.readFile('.'+p, (err,data)=>{
    if (err) return res.writeHead(404).end();
    const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'};
    res.writeHead(200, {'Content-Type':types[path.extname(p)] || 'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'}).end(data);
  });
});
server.listen(0,'127.0.0.1',()=>{
  process.env.SITE_BASE_URL = 'http://127.0.0.1:'+server.address().port+'/';
  const child=require('node:child_process').spawn(process.execPath, [process.argv[2]],{stdio:'inherit'});
  child.on('exit',code=>{process.exitCode=code ?? 1;server.close();});
});
'@ | node - works/browser.cjs
```
