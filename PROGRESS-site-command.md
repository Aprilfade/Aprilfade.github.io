# 主页站命令面板

编辑前跑了 `git status --short --branch` 和分路径检查。工作区已有不少改动，以下是这次涉及的部分输出。首页、PCM26 和两份回归脚本都有未提交修改，搜索相关文件和其他入口大多还未跟踪。保留原内容，只改接入点、提示和有关断言。

```text
## style/selected-repo-identities
 M index.html
 M pcm26/index.html
 M tests/browser-smoke.cjs
 M tests/layout-rhythm-browser.cjs
?? assets/site-search.js
?? search-index.json
?? search.html
?? tests/ds-proxy-browser.cjs
?? tests/site-search-browser.cjs
```

先在本地静态服务上用 Playwright 驱动已安装的 Chrome，阻断外站请求。按键探针逐页执行 `page.keyboard.press('Control+k')` 和 `page.keyboard.press('/')`，每次记录打开的对话框或焦点，再按 Esc 复位。改动前输出如下。

```text
index=288 urls=284 entrances=12 connected=0
Chromium 159.0.8154.113
/ Control+k BODY
/ / chronicleSearch
/ai/ Control+k site-search-panel
/ai/ / site-search-panel
/pcm26/ Control+k globalSearch
/pcm26/ / search
```

修改前的站内搜索自检和三份浏览器回归都通过。自检用原生成器在内存里比对，目录枚举时排除根目录遗留的 Playwright 运行目录，避免扫描浏览器资料。

```powershell
node -e "const fs=require('fs'),list=fs.readdirSync; fs.readdirSync=(...a)=>list(...a).filter(x=>typeof x!=='string'||!x.startsWith('playwright')); require('./tests/site-search-integrity.cjs')"
```

```text
站内搜索校验通过，288 条，284 个地址，含新子站增量测试。
PASS ds-proxy: navigation, layout, local demo, keyboard, return link and script-free content.
PASS: homepage section order and desktop vertical rhythm at 1024, 1280, 1440 and 1920px
全站搜索交互通过，覆盖手机、桌面、子站面板、12 个范围、键盘、直达链接、空结果、延迟加载和失败重试。
```
