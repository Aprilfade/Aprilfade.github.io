# 站点主题对比度

用 `node tests/contrast.cjs` 检查了 844 个主题、选择器、状态和用途组合。改色前 328 项未通过，改色后全部通过。每个主题 422 项，同一选择器的同一状态跨宽度只算一项，保留最低比值。下表数字是失败项数。

| 主题 | 正文等普通文字 | 大字 | 链接 | 按钮 | 标签 | 边框 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 浅色，改前 | 29 | 0 | 20 | 49 | 74 | 85 | 257 |
| 深色，改前 | 3 | 2 | 3 | 1 | 16 | 46 | 71 |
| 浅色，改后 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 深色，改后 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 哪些颜色变了

- `assets/site.css` 的 295 项涉及导航、资料、项目卡、时间线、筛选、地区和元素按钮等。加深浅底上的次要文字、强调色和控件边线，提亮深底上的文字和边线。夜间资料字段悬停时原有的白色叠层过亮，已降低该背景色的 alpha。保留地区和元素之间的色相区别。
- `assets/site-search.css` 的 10 项共用边线变量，浅色和深色一起调整。
- `teyvat/timeline3d/style.css` 的 21 项涉及日间辅助文字、金色文字和两套边线色。`en/style.css` 的 2 项来自深色横幅上的金色文字。
- 仅调整 CSS 配色，包括少数状态需要的显式颜色声明。未改布局、字号、页面结构或交互逻辑。命令面板、AI 笔记和 DS Proxy 的抽样组合通过，保留原色。未提交、未推送。

| 主题及样本 | 改前 | 改后 | 门槛 |
| --- | ---: | ---: | ---: |
| 浅色 `.hero .en` | 2.525 | 5.399 | 4.5 |
| 浅色 `.nav-links a` | 3.670 | 5.547 | 4.5 |
| 浅色 `.mode-toggle` 文字 | 4.427 | 5.810 | 4.5 |
| 浅色 `.mode-toggle` 边框 | 1.299 | 3.949 | 3.0 |
| 浅色 `.archive-card:nth-child(1) .archive-type` | 2.786 | 5.485 | 4.5 |
| 深色 `.profile-field:hover strong` | 1.003 | 5.553 | 4.5 |
| 深色 `.query` 边框 | 1.498 | 4.238 | 3.0 |
| 深色英文页 `.hero a.text-link:hover` | 4.386 | 4.883 | 4.5 |

## 检查范围

`tests/contrast.cjs` 只用 Node 内置模块。用页面对应的选择器路径和状态读取七份实际 CSS，地区按钮的色板取自首页。处理日夜属性、深色媒体查询、`light-dark()`、变量、已用的选择器优先级与继承。首页采样宽度为 390、768、1024、1440、1920 CSS px，其他样式表采样 1440 px。包括普通、悬停、部分聚焦、选中和展开状态，以及七个地区、七种元素。

按 WCAG 的 sRGB 相对亮度计算，先叠加透明颜色，再用未舍入的比值判定。普通文字、链接、按钮字样和小标签按 4.5∶1。只有明确达到 24 CSS px 的标题用大字 3∶1，其余文字从严。抽查的控件和标签边框统一与外侧相邻底色比较，按 3∶1 检查。装饰性分隔线和纯装饰图案不在统计中。十六进制色值为便于阅读而取整。

这是对选定组合的静态检查。渐变枚举色标及父级背景的组合，最差组合可能位于文字实际范围之外。脚本不计算图片、画布、滤镜、动画中间帧或浏览器实际像素，也不遍历每个页面的每个节点。未做浏览器和实机验证。

## 改色后的复测

`node --check tests/contrast.cjs` 和 `git -c core.whitespace=cr-at-eol diff --check -- assets/site.css` 均无输出，退出码 0。运行 `node tests/contrast.cjs` 退出码 0。

```text
day failures/checks: text 0/71, large 0/11, link 0/73, button 0/80, label 0/93, border 0/94
night failures/checks: text 0/71, large 0/11, link 0/73, button 0/80, label 0/93, border 0/94
WCAG AA: 844 checks, 0 failures
```

`--all` 会另外输出每项生效的颜色选择器。检查通过条数及无效结果的命令和输出如下。

```powershell
$rows = node tests/contrast.cjs --all
($rows | Select-String '^PASS ').Count
($rows | Select-String 'undefined|NaN').Count
```

```text
844
0
```

复核时把 `::placeholder` 与输入框本身的级联分开，发现第一轮改色后夜间占位文字只有 1.907∶1。为该状态指定了独立颜色，验证结果如下。这是修复期间的回归，原始基线未计入此项。

```text
FAIL night assets/site.css 390px text body[data-mode="night"] .frame .chronicle-search input::placeholder #52685a/#2b3d39 1.907:1 AA 4.5
PASS night assets/site.css 390px text body[data-mode="night"] .frame .chronicle-search input::placeholder #bdcebf/#2b3d39 6.971:1 AA 4.5  [body[data-mode="night"] .chronicle-search input::placeholder]
```

改色前后还运行了以下检查。性能预算只摘录末行，两次输出相同。

```powershell
node tests/perf-budget.cjs | Select-Object -Last 1
node tests/site-search-integrity.cjs
node tests/command-palette-integrity.cjs
node tests/teyvat3d-integrity.cjs
node tests/ai-workflow-integrity.cjs
```

```text
PASS performance budget: 55 pages, 0 issues
站内搜索校验通过，849 条，304 个地址，含新子站增量测试。
命令面板自检通过，14 个入口，50 个独立页面，含索引别名、参数、锚点、去重和新增工具。
Teyvat 3D passed: 8 volumes, 50 entries, 17 meshes, 15504 triangles.
PASS AI workflow: both entries, canonical, sitemap, references and 4 notes.
```

<details>
<summary>负例验证，故意把正文、大标题和浅色搜索边线变透明</summary>

只在该 Node 进程内改写读取结果，未写入 CSS。退出码 1，报出 7 项失败，未影响深色搜索边线。

```powershell
@'
const fs = require('node:fs');
const read = fs.readFileSync;
fs.readFileSync = (file, ...args) => {
  const s = read(file, ...args);
  if (String(file).endsWith('site.css')) {
    return s + 'body[data-mode="day"] .hero .bio, body[data-mode="night"] .hero .name {color:transparent}';
  }
  if (String(file).endsWith('site-search.css')) {
    return s.replace('light-dark(#687f70, #89a995)', 'light-dark(transparent, #89a995)');
  }
  return s;
};
require('./tests/contrast.cjs');
'@ | node
```

```text
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .hero#home .bio #f7f9f1/#f7f9f1 1.000:1 AA 4.5
FAIL day assets/site-search.css 1440px border body .query #fffdf7/#f7f3e8 1.090:1 AA 3.0
FAIL day assets/site-search.css 1440px border body .meta kbd #fffdf7/#f7f3e8 1.090:1 AA 3.0
FAIL day assets/site-search.css 1440px border body #filters button #e6efe5/#e6efe5 1.000:1 AA 3.0
FAIL day assets/site-search.css 1440px border body #filters button:hover #e6efe5/#e6efe5 1.000:1 AA 3.0
FAIL day assets/site-search.css 1440px border body button#more #fffdf7/#f7f3e8 1.090:1 AA 3.0
FAIL night assets/site.css 390px large body[data-mode="night"] .frame .hero#home h1.name #243631/#243631 1.000:1 AA 3.0
day failures/checks: text 1/71, large 0/11, link 0/73, button 0/80, label 0/93, border 5/94
night failures/checks: text 0/71, large 1/11, link 0/73, button 0/80, label 0/93, border 0/94
WCAG AA: 844 checks, 7 failures
```

</details>

## 原始基线

网关中断后检查了工作区，接手时已有样式改动和一项只测夜间项目分类标签的浏览器测试。以当时磁盘上的 CSS 为准。使用本机 Node v22.23.4，未安装依赖。

运行 `node tests/contrast.cjs` 的初次结果如下。退出码 1。浅色 257 项、深色 71 项未达标。每个主题各有 422 项。下方保留脚本打印的具体选择器、最差样本宽度和合成色值。

```text
day failures/checks: text 29/71, large 0/11, link 20/73, button 49/80, label 74/93, border 85/94
night failures/checks: text 3/71, large 2/11, link 3/73, button 1/80, label 16/93, border 46/94
WCAG AA: 844 checks, 328 failures
```

<details>
<summary>改色前的完整失败清单</summary>

```text
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .hero#home .en #a09475/#eaedde 2.525:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .hero#home .art .paimon-hint #98aa94/#eaedde 2.074:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame footer #879487/#eaedde 2.667:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .companion-bubble.is-visible #647b65/#fcf9ee 4.361:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .intro-screen .intro-inner .intro-title #718d79/#dce8dc 2.871:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .intro-screen .intro-inner .intro-sub #9aa996/#dce8dc 1.958:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame .site-nav .nav-links a #718477/#f7f6ed 3.670:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame .site-nav .nav-links a[aria-current="location"] #9b8050/#f7f6ed 3.455:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame footer a #6e9b83/#eaedde 2.641:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame footer a:hover #8a6d38/#eaedde 4.079:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .site-nav button.mode-toggle #637b6b/#fcfbf7 4.427:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .site-nav button.mode-toggle #d2dcd0/#f7f6ed 1.299:1 AA 3.0
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .site-nav button.mode-toggle:hover #cdb890/#f7f6ed 1.776:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .site-nav button.mode-toggle.visual-mode-toggle[aria-pressed="true"] #795b26/#e9d7a6 4.415:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .site-nav button.mode-toggle.visual-mode-toggle[aria-pressed="true"] #c5a15d/#f7f6ed 2.241:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.waypoint-trigger #748d75/#eef3e7 3.202:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.waypoint-trigger #d8cdb2/#eaedde 1.331:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.waypoint-trigger:hover #9b8050/#fdfef8 3.691:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.waypoint-trigger:hover #b69a62/#eaedde 2.265:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.waypoint-trigger[aria-expanded="true"] #9b8050/#fdfef8 3.691:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.waypoint-trigger[aria-expanded="true"] #b69a62/#eaedde 2.265:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] button#top.show #6e9b83/#edf4eb 2.806:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] button#top.show #c1d5c8/#d8e0cc 1.141:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] button#top.show:hover #6e9b83/#edf4eb 2.806:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] button#top.show:hover #b39765/#d8e0cc 2.057:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .site-nav button.nav-menu-toggle #718d79/#fcfcf8 3.517:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .site-nav button.nav-menu-toggle #cedbcc/#f7f6ed 1.324:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .hero#home .tag #648574/#f5f7f0 3.776:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .hero#home .eyebrow #789b83/#eaedde 2.589:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .hero#home .art .traveler-seal #8b9b86/#fafbf3 2.829:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #archive .section-kicker #a48a57/#eaedde 2.778:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .hero#home .tag #cbd9cb/#eaedde 1.230:1 AA 3.0
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .hero#home a.social #cad8cb/#eaedde 1.242:1 AA 3.0
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .hero#home a.social:hover #ccb68d/#eaedde 1.654:1 AA 3.0
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .hero#home a.social:first-child #cad8cb/#eaedde 1.242:1 AA 3.0
FAIL day assets/site.css 1440px border body[data-mode="day"] .frame .hero#home a.social:first-child:hover #fffef6/#fdfdf7 1.009:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel .waypoint-heading #a48b59/#eaf2e6 2.854:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel .region-title #a48b59/#eaf2e6 2.854:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel .region-status #9a8969/#eaf2e6 2.975:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel .waypoint-note #9aa694/#eaf2e6 2.218:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame .waypoint-panel a.waypoint-link #637d68/#edf4e9 4.016:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel a.waypoint-link #dce5db/#eaf2e6 1.123:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link .waypoint-copy small #98a393/#edf4e9 2.343:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link .waypoint-glyph #aa8c55/#edf4e9 2.842:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame .waypoint-panel a.waypoint-link:hover #637d68/#fffdf5 4.421:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel a.waypoint-link:hover #d3c099/#eaf2e6 1.560:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link:hover .waypoint-copy small #98a393/#fffdf5 2.579:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link:hover .waypoint-glyph #aa8c55/#fffdf5 3.128:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] #637d68/#fffdf5 4.421:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] #b69a62/#eaf2e6 2.352:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] .waypoint-copy small #98a393/#fffdf5 2.579:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] .waypoint-glyph #aa8c55/#fffdf5 3.128:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice #778c78/#f3f7f0 3.343:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice #d6e1d4/#eaf2e6 1.172:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="mondstadt"][aria-pressed="true"] #82a98c/#fbfdfa 2.561:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="mondstadt"][aria-pressed="true"] #82a98c/#eaf2e6 2.288:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="mondstadt"]:hover #82a98c/#fbfdfa 2.561:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="mondstadt"]:hover #82a98c/#eaf2e6 2.288:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="mondstadt"] .frame .hero#home .eyebrow #82a98c/#eaedde 2.204:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="mondstadt"] .frame #archive .section-kicker #82a98c/#eaedde 2.204:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="mondstadt"] .frame .hero#home .art .traveler-seal #8b9b86/#eaecdf 2.464:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="mondstadt"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #82a98c/#e2eede 2.188:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="liyue"][aria-pressed="true"] #c69b58/#fbfdfa 2.491:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="liyue"][aria-pressed="true"] #c69b58/#eaf2e6 2.225:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="liyue"]:hover #c69b58/#fbfdfa 2.491:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="liyue"]:hover #c69b58/#eaf2e6 2.225:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="liyue"] .frame .hero#home .eyebrow #c69b58/#eaedde 2.144:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="liyue"] .frame #archive .section-kicker #c69b58/#eaedde 2.144:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="liyue"] .frame .hero#home .art .traveler-seal #8b9b86/#f4ead7 2.469:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="liyue"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #c69b58/#e2eede 2.127:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="inazuma"][aria-pressed="true"] #9a83bd/#fbfdfa 3.225:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="inazuma"][aria-pressed="true"] #9a83bd/#eaf2e6 2.882:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="inazuma"]:hover #9a83bd/#fbfdfa 3.225:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="inazuma"]:hover #9a83bd/#eaf2e6 2.882:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="inazuma"] .frame .hero#home .eyebrow #9a83bd/#eaedde 2.776:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="inazuma"] .frame #archive .section-kicker #9a83bd/#eaedde 2.776:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="inazuma"] .frame .hero#home .art .traveler-seal #8b9b86/#ede6e7 2.402:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="inazuma"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #9a83bd/#e2eede 2.755:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="sumeru"][aria-pressed="true"] #8da96f/#fbfdfa 2.550:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="sumeru"][aria-pressed="true"] #8da96f/#eaf2e6 2.279:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="sumeru"]:hover #8da96f/#fbfdfa 2.550:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="sumeru"]:hover #8da96f/#eaf2e6 2.279:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="sumeru"] .frame .hero#home .eyebrow #8da96f/#eaedde 2.195:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="sumeru"] .frame #archive .section-kicker #8da96f/#eaedde 2.195:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="sumeru"] .frame .hero#home .art .traveler-seal #8b9b86/#ebecdb 2.466:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="sumeru"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #8da96f/#e2eede 2.178:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="fontaine"][aria-pressed="true"] #78a9bb/#fbfdfa 2.502:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="fontaine"][aria-pressed="true"] #78a9bb/#eaf2e6 2.236:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="fontaine"]:hover #78a9bb/#fbfdfa 2.502:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="fontaine"]:hover #78a9bb/#eaf2e6 2.236:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="fontaine"] .frame .hero#home .eyebrow #78a9bb/#eaedde 2.154:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="fontaine"] .frame #archive .section-kicker #78a9bb/#eaedde 2.154:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="fontaine"] .frame .hero#home .art .traveler-seal #8b9b86/#e8ece6 2.468:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="fontaine"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #78a9bb/#e2eede 2.137:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="natlan"][aria-pressed="true"] #c77c59/#fbfdfa 3.175:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="natlan"][aria-pressed="true"] #c77c59/#eaf2e6 2.837:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="natlan"]:hover #c77c59/#fbfdfa 3.175:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="natlan"]:hover #c77c59/#eaf2e6 2.837:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="natlan"] .frame .hero#home .eyebrow #c77c59/#eaedde 2.733:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="natlan"] .frame #archive .section-kicker #c77c59/#eaedde 2.733:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="natlan"] .frame .hero#home .art .traveler-seal #8b9b86/#f4e5d8 2.396:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="natlan"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #c77c59/#e2eede 2.712:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="snezhnaya"][aria-pressed="true"] #8caec6/#fbfdfa 2.281:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="snezhnaya"][aria-pressed="true"] #8caec6/#eaf2e6 2.038:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="snezhnaya"]:hover #8caec6/#fbfdfa 2.281:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .waypoint-panel button.region-choice[data-region-choice="snezhnaya"]:hover #8caec6/#eaf2e6 2.038:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="snezhnaya"] .frame .hero#home .eyebrow #8caec6/#eaedde 1.964:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="snezhnaya"] .frame #archive .section-kicker #8caec6/#eaedde 1.964:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"][data-region="snezhnaya"] .frame .hero#home .art .traveler-seal #8b9b86/#ebede8 2.497:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"][data-region="snezhnaya"] .frame .traveler-profile .constellation-node[aria-pressed="true"] #8caec6/#e2eede 1.948:1 AA 3.0
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .traveler-profile .profile-desc #657663/#ebf3e6 4.272:1 AA 4.5
FAIL day assets/site.css 1024px text body[data-mode="day"] .frame .traveler-profile .constellation-caption #617a68/#e2eede 3.897:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-title #a28b60/#e2eede 2.736:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-rarity #aa8b52/#e2eede 2.683:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .constellation-heading #a28a59/#e2eede 2.772:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .constellation-heading span #899989/#e2eede 2.508:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field small #718775/#f5f9f4 3.644:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field strong #607b63/#f5f9f4 4.382:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field span #718273/#f5f9f4 3.843:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field:hover small #718775/#f9fbf8 3.723:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field:hover strong #607b63/#f9fbf8 4.477:1 AA 4.5
FAIL day assets/site.css 1024px label body[data-mode="day"] .frame .traveler-profile .profile-details .profile-field:hover span #718273/#f9fbf8 3.927:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .traveler-profile button.constellation-node #a88d58/#f6faf4 2.998:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame .traveler-profile button.constellation-node #d4c9ac/#e2eede 1.377:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame .traveler-profile button.constellation-node:hover #a88d58/#eaf2e7 2.774:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame .traveler-profile button.constellation-node:hover #8eaf8e/#e2eede 2.019:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame .traveler-profile button.constellation-node[aria-pressed="true"] #82a98c/#e2eede 2.188:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #groups .group.group-primary .group-title #719b8c/#eaedde 2.606:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #groups .group.group-primary .group-title .group-count #719b8c/#eaedde 2.606:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame #groups .group.group-primary a.link .link-desc #849287/#f0f4e9 2.919:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #groups .group.group-primary a.link #d9e3d7/#eaedde 1.107:1 AA 3.0
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-primary a.link:hover .link-name #6a9a84/#eef5eb 2.873:1 AA 4.5
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-primary a.link:hover .link-desc #849287/#eef5eb 2.929:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #groups .group.group-primary a.link:hover #c7d8c8/#e5eedf 1.255:1 AA 3.0
FAIL day assets/site.css 390px link body[data-mode="day"] .frame #groups .group.group-primary a.link:focus-visible .link-desc #849287/#f0f4e9 2.919:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #groups .group.group-primary a.link:focus-visible #d9e3d7/#eaedde 1.107:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #groups .group.group-secondary .group-title #719b8c/#eaedde 2.606:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #groups .group.group-secondary .group-title .group-count #719b8c/#eaedde 2.606:1 AA 4.5
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-secondary a.link .link-desc #849287/#eef3e9 2.900:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #groups .group.group-secondary a.link #d9e3d7/#eaedde 1.107:1 AA 3.0
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-secondary a.link:hover .link-name #6a9a84/#eef3e9 2.844:1 AA 4.5
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-secondary a.link:hover .link-desc #849287/#eef3e9 2.900:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #groups .group.group-secondary a.link:hover #d0c2a4/#eaedde 1.476:1 AA 3.0
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #groups .group.group-secondary a.link:focus-visible .link-desc #849287/#eef3e9 2.900:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #groups .group.group-secondary a.link:focus-visible #d9e3d7/#eaedde 1.107:1 AA 3.0
FAIL day assets/site.css 390px text body[data-mode="day"] .frame #archive .project-status-board .project-status-heading p #77796f/#ecf2e7 3.891:1 AA 4.5
FAIL day assets/site.css 1440px text body[data-mode="day"] .frame #archive .project-status-board .project-status-footnote #77796f/#ebf1e4 3.837:1 AA 4.5
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .archive-card:nth-child(1) .archive-type #a58b58/#e7f0e4 2.786:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #archive .archive-card:nth-child(1) .project-chip #d1dfcf/#edf4ea 1.238:1 AA 3.0
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .archive-card:nth-child(2) .archive-type #a88a55/#e9eee0 2.759:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #archive .archive-card:nth-child(2) .project-chip #d1dfcf/#edf4ea 1.238:1 AA 3.0
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .archive-card:nth-child(3) .archive-type #8293b2/#e4ede6 2.586:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #archive .archive-card:nth-child(3) .project-chip #d1dfcf/#edf4ea 1.238:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #archive .archive-card .archive-actions button.project-open #6f9279/#f7faf6 3.303:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #archive .archive-card .archive-actions button.project-open #cddbca/#edf4ea 1.285:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #archive .archive-card .archive-actions button.project-open:hover #a1844d/#fdfef8 3.496:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame #archive .archive-card .archive-actions button.project-open:hover #b59a63/#edf4ea 2.412:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #archive .archive-card details summary #72967d/#edf4ea 2.940:1 AA 4.5
FAIL day assets/site.css 1024px button body[data-mode="day"] .frame #archive .archive-card details summary:hover #4f7658/#dfeadd 4.164:1 AA 4.5
FAIL day assets/site.css 1024px button body[data-mode="day"] .frame #archive .archive-card details[open] summary #4f7658/#dee9dc 4.131:1 AA 4.5
FAIL day assets/site.css 1024px link body[data-mode="day"] .frame #archive .archive-card details[open] .archive-more a.archive-detail-link #557d65/#f2f6ef 4.260:1 AA 4.5
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-verified .status-label #527c5b/#edf2ec 4.215:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-verified .status-evidence #8a7858/#f9fbf8 4.120:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-verified p #77796f/#f9fbf8 4.258:1 AA 4.5
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-partial .status-label #98743a/#f2f0e5 3.757:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-partial .status-evidence #8a7858/#f9fbf8 4.120:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-partial p #77796f/#f9fbf8 4.258:1 AA 4.5
FAIL day assets/site.css 1440px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-next .status-label #687fa6/#ecf0f0 3.529:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-next .status-evidence #8a7858/#f9fbf8 4.120:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame #archive .project-status-board .status-entry.is-next p #77796f/#f9fbf8 4.258:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame #archive .repo-shelf a.repo-link.repo-story:hover span.repo-meta small #276b5c/#d1dccb 4.439:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame #archive .repo-shelf a.repo-link.repo-chat:hover span.repo-meta small #78518a/#d7dacf 4.444:1 AA 4.5
FAIL day assets/site.css 390px link body[data-mode="day"] .frame #archive .repo-shelf a.repo-link.repo-ride:hover span.repo-meta small #865421/#d8dac7 4.489:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-search input #657c68/#f6f7f1 4.215:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-search input::placeholder #a3ad9e/#f6f7f1 2.165:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-empty #99a794/#eaedde 2.123:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-count #9ba895/#eaedde 2.093:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-shortcut #a2ad9f/#eaedde 1.957:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .chronicle-shortcut kbd #7e947e/#f4f6ee 2.990:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card p #8a998b/#eef4e9 2.674:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .frame .timeline-item.is-open .timeline-card .timeline-more div p #829184/#eef4e9 2.960:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .chronicle-search #d1dcce/#eaedde 1.187:1 AA 3.0
FAIL day assets/site.css 390px border body[data-mode="day"] .frame .chronicle-search:focus-within #9bb89b/#eaedde 1.814:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"] .frame .timeline-phase #a58b58/#eaedde 2.742:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card .timeline-status #8b9b84/#eef4e9 2.633:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card .timeline-status.is-checkpoint #a68b5c/#eef4e9 2.898:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card .timeline-tags span #879c86/#eef4e9 2.629:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.chronicle-filter #879984/#f1f3ea 2.718:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.chronicle-filter #d5dfd0/#eaedde 1.155:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.chronicle-filter:hover #617e65/#edf3e9 3.973:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.chronicle-filter:hover #9bb89b/#eaedde 1.814:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame button.chronicle-filter[aria-pressed="true"] #617e65/#edf3e9 3.973:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .frame button.chronicle-filter[aria-pressed="true"] #9bb89b/#eaedde 1.814:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card button.timeline-toggle #a48b59/#eef4e9 2.922:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card button.timeline-toggle:hover #a48b59/#eef4e9 2.922:1 AA 4.5
FAIL day assets/site.css 1024px text body[data-mode="day"] .frame #elements .section-sub #657b6b/#eaedde 3.836:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn #7d9381/#f5f7f0 3.056:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn #d0dccd/#e2e9d7 1.140:1 AA 3.0
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn:hover #557b69/#edf5eb 4.264:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn:hover #a3bfa5/#e2e9d7 1.598:1 AA 3.0
FAIL day assets/site.css 1024px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="anemo"][aria-pressed="true"] #548c70/#e0eedd 3.264:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="anemo"][aria-pressed="true"] #9dc6a9/#e2e9d7 1.518:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="anemo"] .frame #groups .group-title #719b8c/#eaedde 2.606:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="hydro"][aria-pressed="true"] #5e91b3/#eff7fb 3.135:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="hydro"][aria-pressed="true"] #9fc5dc/#e2e9d7 1.464:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="hydro"] .frame #groups .group-title #6c9dbd/#eaedde 2.452:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="electro"][aria-pressed="true"] #8374b0/#f5f1fb 3.705:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="electro"][aria-pressed="true"] #b8add8/#e2e9d7 1.681:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="electro"] .frame #groups .group-title #9382bd/#eaedde 2.860:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="pyro"][aria-pressed="true"] #b87559/#fcf1eb 3.304:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="pyro"][aria-pressed="true"] #dfb39c/#e2e9d7 1.521:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="pyro"] .frame #groups .group-title #bd866b/#eaedde 2.600:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="geo"][aria-pressed="true"] #ad8b4e/#fbf6e8 2.956:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="geo"][aria-pressed="true"] #d5bd82/#e2e9d7 1.472:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="geo"] .frame #groups .group-title #aa894e/#eaedde 2.758:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="dendro"][aria-pressed="true"] #638d63/#f1f7ec 3.488:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="dendro"][aria-pressed="true"] #a8c49a/#e2e9d7 1.526:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="dendro"] .frame #groups .group-title #6b9468/#eaedde 2.911:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="cryo"][aria-pressed="true"] #6697aa/#eef7f9 2.938:1 AA 4.5
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #elements .element-dock button.element-btn[data-theme="cryo"][aria-pressed="true"] #a7cfda/#e2e9d7 1.337:1 AA 3.0
FAIL day assets/site.css 390px label body[data-mode="day"][data-element="cryo"] .frame #groups .group-title #6c9eae/#eaedde 2.471:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-lead #7f8f80/#eaf1e7 2.968:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-content #718173/#eaf1e7 3.583:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-content code #718173/#dee6db 3.239:1 AA 4.5
FAIL day assets/site.css 390px text body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-content h4 #607b63/#eaf1e7 4.042:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-kicker #a48b59/#eaf1e7 2.842:1 AA 4.5
FAIL day assets/site.css 390px label body[data-mode="day"] .codex-modal.is-open .codex-panel .codex-tags span #829780/#eaf1e7 2.727:1 AA 4.5
FAIL day assets/site.css 390px button body[data-mode="day"] .codex-modal.is-open .codex-panel button.codex-close #8d986f/#f6f9f4 2.878:1 AA 4.5
FAIL day assets/site.css 390px border body[data-mode="day"] .codex-modal.is-open .codex-panel button.codex-close #ccd7c6/#eaf1e7 1.290:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #archive .archive-card details summary #c4d4c4/#edf4ea 1.381:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #archive .archive-card details summary:hover #a5bca6/#edf4ea 1.816:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #archive .archive-card details[open] summary #a9bfaa/#edf4ea 1.751:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #archive .archive-card details[open] .archive-more a.archive-detail-link #ccdbcc/#f2f6ef 1.321:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #archive .archive-card details[open] .archive-more a.archive-detail-link:hover #c7b48a/#f2f6ef 1.855:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card button.timeline-toggle #ccdacc/#edf4e9 1.299:1 AA 3.0
FAIL day assets/site.css 1024px border body[data-mode="day"] .frame #chronicle .timeline-item .timeline-card button.timeline-toggle:hover #bfaf88/#edf4e9 1.924:1 AA 3.0
FAIL day assets/site-search.css 1440px border body .query #d8d7c5/#e6efe5 1.235:1 AA 3.0
FAIL day assets/site-search.css 1440px border body .meta kbd #d8d7c5/#e6efe5 1.235:1 AA 3.0
FAIL day assets/site-search.css 1440px border body #filters button #d8d7c5/#e6efe5 1.235:1 AA 3.0
FAIL day assets/site-search.css 1440px border body #filters button:hover #d8d7c5/#e6efe5 1.235:1 AA 3.0
FAIL day assets/site-search.css 1440px border body button#more #d8d7c5/#e6efe5 1.235:1 AA 3.0
FAIL day teyvat/timeline3d/style.css 1440px text body #status #425f72/#9fcae6 3.878:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px text body .toolbar #425f72/#9fcae6 3.878:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px text body footer #425f72/#9fcae6 3.878:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px label body .masthead #805020/#9fcae6 3.909:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px label body button.region small #425f72/#9fcae6 3.878:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px label body button.region[aria-pressed="true"] small #805020/#9fcae6 3.909:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px button body button.region:hover #805020/#9fcae6 3.909:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px button body button.region[aria-pressed="true"] #805020/#9fcae6 3.909:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px border body button#motion #b6af99/#9fcae6 1.256:1 AA 3.0
FAIL day teyvat/timeline3d/style.css 1440px button body button#motion:hover #805020/#a3c3d2 3.645:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px border body .toolbar button #b6af99/#9fcae6 1.256:1 AA 3.0
FAIL day teyvat/timeline3d/style.css 1440px button body .toolbar button:hover #805020/#a3c3d2 3.645:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px border body #journal .catalog-title button #cebb9c/#eff3ee 1.664:1 AA 3.0
FAIL day teyvat/timeline3d/style.css 1440px border body .mode #b6af99/#9fcae6 1.256:1 AA 3.0
FAIL day teyvat/timeline3d/style.css 1440px link body a.back:hover #805020/#9fcae6 3.909:1 AA 4.5
FAIL day teyvat/timeline3d/style.css 1440px border body dialog .act-links a #cfb485/#fff7dd 1.866:1 AA 3.0
FAIL night assets/site.css 390px text body[data-mode="night"] .frame .hero#home .art .paimon-hint #718572/#243631 3.227:1 AA 4.5
FAIL night assets/site.css 390px text body[data-mode="night"] .intro-screen .intro-inner .intro-title #718d79/#dce8dc 2.871:1 AA 4.5
FAIL night assets/site.css 390px text body[data-mode="night"] .intro-screen .intro-inner .intro-sub #9aa996/#dce8dc 1.958:1 AA 4.5
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .site-nav button.mode-toggle #4b5f53/#1f2e29 2.055:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .site-nav button.mode-toggle:hover #4b5f53/#1f2e29 2.055:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .site-nav button.mode-toggle.visual-mode-toggle[aria-pressed="true"] #4b5f53/#1f2e29 2.055:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame button.waypoint-trigger #5b6f5c/#243631 2.350:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame button.waypoint-trigger:hover #5b6f5c/#243631 2.350:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame button.waypoint-trigger[aria-expanded="true"] #5b6f5c/#243631 2.350:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .site-nav button.nav-menu-toggle #506455/#1f2e29 2.205:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .hero#home .tag #495d52/#243631 1.804:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .hero#home a.social #4b5f54/#243631 1.869:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .hero#home a.social:first-child #4b5f54/#243631 1.869:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel .region-title #a48b59/#253831 3.801:1 AA 4.5
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel a.waypoint-link #465a50/#253831 1.687:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel a.waypoint-link .waypoint-glyph #aa8c55/#30443c 3.291:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel a.waypoint-link:hover .waypoint-copy small #a9b8aa/#3b5245 4.084:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel a.waypoint-link:hover .waypoint-glyph #aa8c55/#3b5245 2.659:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] .waypoint-copy small #a9b8aa/#3b5245 4.084:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .waypoint-panel a.waypoint-link[aria-current="location"] .waypoint-glyph #aa8c55/#3b5245 2.659:1 AA 4.5
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="mondstadt"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="liyue"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="inazuma"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"][data-region="inazuma"] .frame .hero#home .eyebrow #9a83bd/#243631 3.865:1 AA 4.5
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="sumeru"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="fontaine"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="natlan"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"][data-region="natlan"] .frame .hero#home .eyebrow #c77c59/#243631 3.926:1 AA 4.5
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .waypoint-panel button.region-choice[data-region-choice="snezhnaya"]:hover #485d50/#253831 1.751:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .traveler-profile .profile-details .profile-field:hover small #b9cbb8/#ced1d1 1.114:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .traveler-profile .profile-details .profile-field:hover strong #c6d9c3/#d0d4d3 1.003:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .frame .traveler-profile .profile-details .profile-field:hover span #b9cbb8/#ced1d1 1.114:1 AA 4.5
FAIL night assets/site.css 390px button body[data-mode="night"] .frame .traveler-profile button.constellation-node:hover #d1bd86/#3c5547 4.389:1 AA 4.5
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-primary a.link #536d5d/#31453c 1.819:1 AA 3.0
FAIL night assets/site.css 1024px link body[data-mode="night"] .frame #groups .group.group-primary a.link:hover .link-name #6a9a84/#30443c 3.254:1 AA 4.5
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-primary a.link:hover #536d5d/#31453c 1.819:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-primary a.link:focus-visible #536d5d/#31453c 1.819:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-secondary a.link #40554a/#31453c 1.279:1 AA 3.0
FAIL night assets/site.css 1024px link body[data-mode="night"] .frame #groups .group.group-secondary a.link:hover .link-name #6a9a84/#2c3f38 3.492:1 AA 4.5
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-secondary a.link:hover #40554a/#31453c 1.279:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #groups .group.group-secondary a.link:focus-visible #40554a/#31453c 1.279:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame #archive .archive-card:nth-child(1) .project-chip #4d6455/#30433c 1.632:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame #archive .archive-card:nth-child(2) .project-chip #4d6455/#30433c 1.632:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame #archive .archive-card:nth-child(3) .project-chip #4d6455/#30433c 1.632:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame #archive .archive-card .archive-actions button.project-open #576e5e/#30433c 1.889:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #archive .archive-card .archive-actions button.project-open:hover #718c73/#30433c 2.849:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame .chronicle-search #4a5f53/#243631 1.861:1 AA 3.0
FAIL night assets/site.css 390px border body[data-mode="night"] .frame button.chronicle-filter #475b50/#243631 1.761:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #elements .element-dock button.element-btn #51685a/#31453d 1.683:1 AA 3.0
FAIL night assets/site.css 390px large body[data-mode="night"][data-element="geo"] .frame h2.section-heading #8f7444/#243631 2.889:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"][data-element="geo"] .frame #groups .group-title #aa894e/#243631 3.891:1 AA 4.5
FAIL night assets/site.css 390px large body[data-mode="night"][data-element="dendro"] .frame h2.section-heading #557e58/#243631 2.744:1 AA 3.0
FAIL night assets/site.css 390px label body[data-mode="night"][data-element="dendro"] .frame #groups .group-title #6b9468/#243631 3.686:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"][data-element="cryo"] .frame #groups .group-title #6c9eae/#243631 4.342:1 AA 4.5
FAIL night assets/site.css 390px label body[data-mode="night"] .codex-modal.is-open .codex-panel .codex-kicker #a48b59/#263c34 3.608:1 AA 4.5
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #archive .archive-card details summary #586d5a/#30433c 1.879:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #archive .archive-card details[open] .archive-more a.archive-detail-link #506557/#26372f 2.002:1 AA 3.0
FAIL night assets/site.css 1024px border body[data-mode="night"] .frame #chronicle .timeline-item .timeline-card button.timeline-toggle #5a7061/#30443c 1.965:1 AA 3.0
FAIL night assets/site-search.css 1440px border body .query #435c51/#284239 1.498:1 AA 3.0
FAIL night assets/site-search.css 1440px border body .meta kbd #435c51/#284239 1.498:1 AA 3.0
FAIL night assets/site-search.css 1440px border body #filters button #435c51/#284239 1.498:1 AA 3.0
FAIL night assets/site-search.css 1440px border body #filters button:hover #435c51/#284239 1.498:1 AA 3.0
FAIL night assets/site-search.css 1440px border body button#more #435c51/#284239 1.498:1 AA 3.0
FAIL night teyvat/timeline3d/style.css 1440px border body button#motion #535759/#273c5d 1.520:1 AA 3.0
FAIL night teyvat/timeline3d/style.css 1440px border body .toolbar button #535759/#273c5d 1.520:1 AA 3.0
FAIL night teyvat/timeline3d/style.css 1440px border body #journal .catalog-title button #4f514f/#192940 1.832:1 AA 3.0
FAIL night teyvat/timeline3d/style.css 1440px border body .mode #535759/#273c5d 1.520:1 AA 3.0
FAIL night teyvat/timeline3d/style.css 1440px border body dialog .act-links a #595851/#101e35 2.320:1 AA 3.0
FAIL night en/style.css 1440px label body .hero .label #edc47e/#375e5c 4.386:1 AA 4.5
FAIL night en/style.css 1440px link body .hero a.text-link:hover #edc47e/#375e5c 4.386:1 AA 4.5
```

</details>

TASK_DONE
