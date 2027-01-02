# 命令面板和站内搜索的键盘检查

已接上工作区现状。首页的站内搜索链接会前往独立的 `search.html`，子站使用 `dialog.site-search-panel` 嵌入同一页。命令面板是 `#command-panel`。两处都已使用 `showModal()`，搜索 iframe 内的键盘事件需要在子文档处理。保留各页的入口分工及独立搜索页的 Esc 行为。

用 `node --version` 查到 `v22.23.4`。本机已有 Playwright 1.56.1，未安装它默认使用的 Chromium，使用本机 Chrome 159.0.8154.113。浏览器临时文件限定在工作区，无需下载依赖。

## 修改前

先新增 `tests/panel-focus.cjs`，在三个站点脚本尚未改动时执行。下面是同一轮终端输出，错误堆栈省略。次数按场景统计，含额外的边界测试。连续按键中前一次焦点出界也会影响下一次断言。

```powershell
$env:TEMP=$env:TMP=(Get-Location).Path
$env:PLAYWRIGHT_CHANNEL='chrome'
node tests/panel-focus.cjs
```

```text
逐页检查完成，命令 15 页，搜索 40 页。
已检查快捷键、独立搜索页、命令转搜索、空结果及索引失败。
命令 模态语义 失败 16 次，首例 /ai/
命令反向循环 失败 15 次，首例 /ai/
搜索 模态语义 失败 42 次，首例 /ai/
搜索反向循环 失败 2 次，首例 /ai/
搜索正向循环 失败 42 次，首例 /ai/
命令正向循环 失败 12 次，首例 /ds-proxy/
命令关闭按钮可达 失败 12 次，首例 /ds-proxy/
首页快捷键 Esc 归还焦点 失败 1 次，首例 /
搜索 Esc 归还焦点 失败 1 次，首例 /pcm26/
搜索快捷键 Esc 归还焦点 失败 1 次，首例 /pcm26/functions/
AssertionError [ERR_ASSERTION]: 面板焦点检查未通过
10 !== 0
```

修改前两组静态校验输出如下。

```text
> node tests/command-palette-integrity.cjs
命令面板自检通过，14 个入口，50 个独立页面，含索引别名、参数、锚点、去重和新增工具。
> node tests/site-search-integrity.cjs
站内搜索校验通过，849 条，304 个地址，含新子站增量测试。
```

## 这轮改动

- `assets/command-palette.js` 和 `assets/site-search-entry.js` 给原生 dialog 补了显式的 `role="dialog"` 和 `aria-modal="true"`。调用 `showModal()` 前聚焦对应入口，让浏览器在关闭时还焦。快捷键和从命令转入搜索也有明确的返回位置。搜索快捷键检查浮层时跳过已关闭的原生 dialog。
- 命令面板保留原有输入框聚焦，正反向 Tab 在输入框与末尾按钮间回绕。读取失败时，末尾变为重试按钮。
- `search.html` 在页头为嵌入式面板注册 Esc 和 Tab，按当前可见且可用的控件确定首尾。表单解析完后，焦点仍在 body 时聚焦输入框。关闭按钮也在搜索模块加载前就能使用。`assets/site-search.js` 删除相应的重复处理，独立页仍能用 Esc 回到输入框、清空或离开输入框。
- `tests/panel-focus.cjs` 根据索引逐页读取入口脚本声明，使用 Playwright 的真实键盘事件检查模态属性、所在文档和活动元素。未指定服务时从工作区直接响应站内请求，拦截外站请求。首页、`/pcm26/`、`/pcm26/search/`、`/pcm26/functions/`、独立 `/search.html` 均已检查。命令入口比原静态测试多一个 `/works/catalog.html`。两组页面有重叠。
- 未改 CSS、匹配排序、导航目标或站点数据。未提交、未推送。

## 快按 Esc 的复现

修改前原有命令面板测试曾在 `/ai/` 从命令转入搜索后超时，原有搜索测试通过。用 Playwright 暂缓 `assets/site-search.js` 响应，看到输入框后立即按 Esc，前后输出如下。

```text
delayed module, input focused: false
Esc before module, panel closed: false
entry focused: false

delayed module, input focused: true
Esc before module, panel closed: true
entry focused: true
```

最初把处理放在页面末尾时，独立页自动聚焦仍有一次失败，原命令测试也曾在 `/pcm26/functions/` 和 `/ai/` 超时。以下为原测试超时及临时按键记录的摘录。

```text
locator.waitFor: Timeout 8000ms exceeded.
  - waiting for locator('dialog.site-search-panel') to be detached
test-log /search.html keydown Escape loading true BODY true prevented false
test-log /search.html focusin  loading true q false
```

Esc 早于表单初始化。最终把监听移到页头，同时给独立页补上聚焦。新测试还会暂缓样式表响应让解析停在页尾脚本前，以及单独阻断一次搜索模块加载。未延长旧测试的等待时间。

## 修改后实跑

沿用上面的 PowerShell 环境设置，执行 `node tests/panel-focus.cjs`，退出码 0。

```text
逐页检查完成，命令 15 页，搜索 40 页。
已检查解析中按 Esc、重复打开及搜索模块不可用时的键盘操作。
已检查快捷键、独立搜索页、命令转搜索、空结果及索引失败。
面板焦点检查通过。
```

```powershell
foreach ($file in @('assets/command-palette.js','assets/site-search-entry.js','assets/site-search.js','tests/panel-focus.cjs')) {
  node --check $file
  if ($LASTEXITCODE) {exit $LASTEXITCODE}
  Write-Output "OK $file"
}
node tests/command-palette-integrity.cjs
node tests/site-search-integrity.cjs
node -e "const fs=require('fs');const paths=['assets/command-palette.js','assets/site-search-entry.js','assets/site-search.js','search.html','tests/panel-focus.cjs'];for(const file of paths){const s=fs.readFileSync(file,'utf8');if(/[ \t]+$/m.test(s)||!s.endsWith('\n'))throw Error(file); if(file==='search.html')for(const [,body] of s.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(body)} console.log('Whitespace and inline scripts OK')"
```

```text
OK assets/command-palette.js
OK assets/site-search-entry.js
OK assets/site-search.js
OK tests/panel-focus.cjs
命令面板自检通过，14 个入口，50 个独立页面，含索引别名、参数、锚点、去重和新增工具。
站内搜索校验通过，849 条，304 个地址，含新子站增量测试。
Whitespace and inline scripts OK
```

旧脚本需要本地 HTTP 服务。以下命令在回环地址临时启动服务，结束即关闭。原搜索测试未读取浏览器通道设置，启动时给它传入已安装的 Chrome，未修改旧测试文件和断言。

```powershell
@'
import http.server, os, subprocess, sys, threading
class Static(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def copyfile(self, *args):
        try: super().copyfile(*args)
        except ConnectionError: pass
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js":"text/javascript", ".json":"application/json"}
with http.server.ThreadingHTTPServer(("127.0.0.1",0), Static) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    os.environ["SITE_BASE_URL"]="http://127.0.0.1:%d/"%server.server_port
    result = 0
    for test in sys.argv[1:]:
        args = ["node", "tests/"+test+".cjs"]
        if test=="site-search-browser":
            args = ["node","-e","const {chromium}=require('playwright');const launch=chromium.launch.bind(chromium);chromium.launch=options=>launch({...options,channel:'chrome'});require('./tests/site-search-browser.cjs')"]
        print(">",test,flush=True)
        result |= subprocess.call(args)
    server.shutdown()
    sys.exit(result)
'@ | python -B - command-palette-browser site-search-browser
```

```text
> command-palette-browser
1440px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
1440px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
1440px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
320px · 14 个入口通过，索引按需读取，打开、关闭和焦点还原正常。
320px · Ctrl/Meta+K、/、↑↓ 循环、Enter、Esc、主题、搜索、工具页、锚点和子站跳转通过。
320px · 输入保护、中文组字、空结果、其他浮层、失败重试和延迟返回的新条目通过。
> site-search-browser
全站搜索交互通过，覆盖手机、桌面、子站面板、15 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
```

两项旧浏览器测试最终合并退出码 0。以上是本机 Chrome 自动化验证，未使用读屏器、其他浏览器或真实移动设备实测。

TASK_DONE
