# 站内搜索

## 从哪里进

首页导航的“发布 / 下载”旁边和 8 个子站首页的页头都有“站内搜索”。提瓦特的章节总表、单幕和人物词条页也有入口。主页的研究年表和 PCM26 自己的研究搜索照旧可用。打开 [搜索页](search.html) 才会下载索引。

输入后立即显示结果。空格分开的词要同时命中，英文不分大小写，支持全角数字。可以点子站名缩小范围，用 ↑ ↓ 选择结果，Enter 打开，Esc 从结果回到输入框。中文输入法选字时不会抢方向键。搜索条件保存在网址里，例如 `/search.html?q=HireStaff&site=pcm26`。结果每次显示 20 条，可以继续展开。

## 新增内容后怎么更新

在站点根目录运行下面两条命令。第一条只改写 `search-index.json`，第二条还会检查它是否与当前文件一致。

```sh
node scripts/build-search-index.cjs
node tests/site-search-integrity.cjs
```

构建只用 Node 内置模块。脚本递归查找 HTML 和 JSON，用顶层目录划分子站，筛选按钮从索引生成。忽略隐藏目录、测试、截图、第三方库、构建产物和搜索页本身。新增普通子站时不用改清单。新站页头如需入口，加一个指向 `../search.html` 的链接即可，构建脚本不会改导航。

- HTML 按有锚点的章节拆分，提取标题、简介、小标题、正文片段和关键词。首页 JS 配置里的常用链接也能搜到，点开回到主页对应区域。
- JSON 会递归读取常见的标题、描述、正文、标签等字段。优先使用能核实的站内目标，找不到时回到就近首页。没有对应页面的独立数据文件会链接到 JSON 本身。
- PCM26 的研究记录、字段、函数、任务、关系和修订历史使用实际页面地址，重复的审阅数据不再额外列一份。提瓦特按 ID 合并目录和分卷正文，能直达 50 幕、51 个词条和 8 个微缩时间线章节。以后若新站自定义了参数路由，可在脚本的 `collection` 中补充对应关系。
- 标题、摘要、关键词分别限制在 96、176、168 个字符以内。长文取前中后片段，另保留部分技术名和版本号。被截去的原句可能搜不到。页面里只有执行 JS 才产生、也没有公开数据源的内容，需要另行适配。

## 收录结果

本次生成 **258 条，254 个不同地址**。PCM26 的四条函数与字段关联共用交叉引用页，所以条数比地址多四。文件 130213 字节，本地 gzip 测算 48927 字节。连续构建两次逐字节相同。主页快捷入口的描述和标签过滤掉了长数字标识。

| 范围 | 条数 | 可以试搜 |
| --- | ---: | --- |
| 主页 | 7 | OBS Studio |
| ai | 3 | 试卷 DeepSeek |
| bililive | 5 | libass |
| ds-proxy | 5 | 场控词库 |
| exesystem | 4 | 二次函数 |
| pcm26 | 102 | ０ｘ８０１ firstname |
| qqbot | 5 | Docker Compose |
| releases | 6 | 派蒙助手 |
| teyvat | 121 | 巴巴托斯、星落湖 安柏（分两次搜） |

## 验证

- Node 22 校验通过。逐条核对文件、大小写、静态和动态锚点、提瓦特阅读参数。用临时子站验证新增目录、嵌套页面、含空格的中文路径、JSON、长文、忽略脚本和外链回退。全站链接检查通过，检查了 43 个 HTML、11 个 CSS 和 558 处本地引用。
- 本地静态服务上用 Playwright 和 Chromium 141 验证。复跑时可在根目录用 `python -m http.server 8765 --bind 127.0.0.1` 起服务，另一个终端执行 `node tests/site-search-browser.cjs`。也可用 `SITE_BASE_URL` 指定本地服务地址。
- 搜索专项覆盖桌面、320 像素手机、全部入口、延迟取索引、筛选、高亮、键盘、中文输入、更多结果、无结果、刷新和返回、未知子站、加载失败。另在浏览器里核实 104 个 DOM 锚点，实跳温迪、捕风的异乡人和璃月微缩时间线。搜索页在深色模式下从 320 到 2560 像素抽测无横向溢出。
- 工作区 20 个浏览器脚本均有通过结果，含新增专项。鱼鱼猫场控首次点击手机目录超时，未改脚本，单独重跑通过。21 个 Node 静态脚本中 20 个直接通过。浅克隆缺少 `32e31f4` 和 `9427913`，原有 `research-history-integrity.cjs` 完整检查失败。设置其支持的 `PCM26_HISTORY_SKIP_GIT=1` 后历史数据通过，提交对象与改动范围未核实。
- PCM26 总览窄屏有既有横向溢出。320 像素下隐藏和显示新入口时文档宽度都是 1003 像素，页头宽度都是 288 像素，入口在视口内。此次未调整该页正文布局。

## 实跑记录

动手前没有全站搜索页。下面第一条是改入口前的基线。复测时工作区还有其他人新增的子站，页面数量的变化包括这些页面。末尾两条是隔离测试目录里的临时运行器输出，运行器在本机起静态服务，按退出码汇总结果。上面的复跑方式可直接用仓库里的测试脚本。

```text
> node tests/link-integrity.cjs
Site link and asset integrity passed: 38 HTML pages, 6 CSS files, 499 local references and 164 fragment references checked.

> node scripts/build-search-index.cjs
站内搜索：258 条，130213 B，ai / bililive / ds-proxy / exesystem / 主页 / pcm26 / qqbot / releases / teyvat
> node tests/site-search-integrity.cjs
站内搜索校验通过，258 条，254 个地址，含新子站增量测试。
> node tests/link-integrity.cjs
Site link and asset integrity passed: 43 HTML pages, 11 CSS files, 558 local references and 192 fragment references checked.
> git rev-parse --is-shallow-repository
true
> node tests/research-history-integrity.cjs
Research revision history validation failed:
1. history record phase-25-26-coach-schema: commit does not exist in repository: 32e31f46bad835746e89e4bc12d4a28affcf3783
2. history record phase-25-26-coach-schema: commit does not exist in repository: 9427913f8d4f32b3dcf7d41f006e39cd823a796c
（后续同类错误省略）
> node .f1-search-test/qa.cjs ds-proxy-browser.cjs qqbot-browser.cjs
ds-proxy-browser.cjs PASS
qqbot-browser.cjs PASS
> node .f1-search-test/qa.cjs site-search-browser.cjs
site-search-browser.cjs PASS
```

本次仅验证本地静态站，未验证线上部署。

## 文件范围

新增 `scripts/build-search-index.cjs`、`search-index.json`、`search.html`、`assets/site-search.js`、`assets/site-search.css`、`tests/site-search-integrity.cjs`、`tests/site-search-browser.cjs` 和本报告。其他改动限于入口所在的 HTML。保留并行改动，未暂存、提交或推送。
