# 站点 CSP 静态体检

扫描 55 个 HTML 页面和直接引用的 41 个同站 JS/CSS 文件。同源基准为 https://aprilfade.github.io。

- 20 段可执行脚本和 30 段内联样式需要授权。去重后分别为 18 个脚本哈希、18 个样式哈希。已有 nonce 属性的分别为 0 和 0 段。
- 另有 25 段数据或非活动内容（如 JSON-LD）、0 段空白内容，均从上述需求中扣除。
- 49 个 style 属性，0 个事件属性。强制执行候选策略会拦截这些属性。元素 nonce 和下表的块哈希无法授权属性，建议改用 CSS 类和 addEventListener。
- 表单与提交按钮目标共 8 处。同源提交可用 `form-action 'self'`，缺省或空 action 指向当前文档。跨源提交需逐项确认。

## 保留现有功能所需的源

按指令列出静态命中。仅在使用对应功能的页面放行外源。普通跳转、canonical、结构化数据和正文中的网址不作为资源请求。

| 指令 | 源 | 引用处数 |
|---|---|---:|
| connect-src | `'self'` | 15 |
| connect-src | `https://api.github.com` | 1 |
| connect-src | `https://raw.githubusercontent.com` | 1 |
| form-action | `'self'` | 8 |
| img-src | `'self'` | 76 |
| manifest-src | `'self'` | 1 |
| script-src | `'self'` | 89 |
| style-src | `'self'` | 103 |
| style-src | `https://fonts.loli.net` | 1 |
| worker-src | `'self'` | 1 |

### 非同源请求与特殊协议

- pcm26/history/index.html:52 · fetch → `connect-src https://api.github.com`
- pcm26/history/index.html:60 · fetch → `connect-src https://raw.githubusercontent.com`
- assets/site.js:11 · href → `style-src https://fonts.loli.net`，引用页面为 index.html

## 建议的试运行方式

1. 静态页面优先按页使用下表中的 SHA-256。保留标签内部首尾空白，换行按 HTML 解析规则归一化。内容变更后重算。有动态响应能力时也可为每次响应生成不可预测的新 nonce，同时写入响应头与相应标签。
2. 用 `node scripts/audit-csp.cjs --json` 读取 `reportOnly` 下的逐页候选值。以 `default-src 'self'` 为基础，限制 base 和表单同源，禁止 object 和内联属性。只为已识别的 HTTPS/WSS 请求及内联块补充来源。逐项复核，避免通配符与 `'unsafe-inline'`。
3. 在支持响应头的环境先试 `Content-Security-Policy-Report-Only` 并配置自己的报告端点。检查上表功能、属性拦截和下方待核对项，再决定是否强制执行。报告端点和允许谁嵌入本站的 `frame-ancestors` 需按部署条件单独确定。

## 表单目标

| 位置 | 元素与属性 | 取值 | 目标源 | 已知站内页面 |
|---|---|---|---|---|
| 404.html:71 | form.action | 显式 | 'self' | search.html |
| exesystem/index.html:205 | form.action | 缺省 | 'self' | 当前页 |
| notice/index.html:50 | form.action | 缺省 | 'self' | 当前页 |
| qqbot/index.html:109 | form.action | 缺省 | 'self' | 当前页 |
| search.html:71 | form.action | 显式 | 'self' | search.html |
| sitemap.html:43 | form.action | 缺省 | 'self' | 当前页 |
| teyvat/timeline3d.html:94 | form.action | 缺省 | 'self' | 当前页 |
| works/index.html:192 | form.action | 缺省 | 'self' | 当前页 |

## 按页面定位

单元格列出起始行号，重复行号对应同一行的多个命中。

| 页面 | 脚本 | 样式块 | style 属性 | 事件属性 | 数据 / 空白 |
|---|---|---|---|---|---|
| 404.html | — | 26 | — | — | — |
| ai/index.html | 42 | — | — | — | 23 |
| bililive/index.html | — | — | — | — | 25 |
| changelog/index.html | — | — | — | — | — |
| colophon/index.html | — | — | — | — | — |
| ds-proxy/index.html | — | — | — | — | 22 |
| en/index.html | — | — | — | — | — |
| exesystem/index.html | — | — | — | — | 27 |
| index.html | — | — | 78, 110, 111, 117, 118, 119, 120, 120, 144, 145, 146, 147, 148, 149, 150, 160, 162 | — | 28 |
| links-graph.html | 192 | 23 | — | — | 191 |
| notice/index.html | — | — | — | — | — |
| pcm26/checkpoint/index.html | — | 34 | — | — | 15 |
| pcm26/cross-references/index.html | 27 | 16 | — | — | — |
| pcm26/database/index.html | — | 35 | — | — | 16 |
| pcm26/fields/index.html | 34, 34 | 16 | 34 | — | — |
| pcm26/flow/index.html | — | — | — | — | 23 |
| pcm26/functions/index.html | 27, 27 | 16 | 27 | — | — |
| pcm26/graph/index.html | 29 | 16 | — | — | — |
| pcm26/gui/index.html | — | 35 | — | — | 16 |
| pcm26/history/index.html | 18 | 17 | — | — | — |
| pcm26/index.html | 97, 100 | 23 | 37, 38, 48, 54, 55, 55, 55, 55, 55, 70, 70, 71, 71, 72, 72, 73, 73, 74, 74, 75, 75, 76, 76, 77, 79, 80 | — | — |
| pcm26/issues/index.html | — | 17 | — | — | — |
| pcm26/mods/index.html | — | — | — | — | 23 |
| pcm26/phases/index.html | — | — | — | — | 23 |
| pcm26/progress/index.html | — | 17 | 21, 22, 22, 22 | — | — |
| pcm26/records/gui-script-data-binding/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-110-method-table-scan/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-130-vm-stack-count/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-135-join-registration/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-157-handoff/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-25-26-coach-schema/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-40-pak-index/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-53-vm-loader/index.html | — | 33 | — | — | 14 |
| pcm26/records/phase-91-addinterface/index.html | — | 33 | — | — | 14 |
| pcm26/records/staff-hire-fire-flow/index.html | — | 33 | — | — | 14 |
| pcm26/review/index.html | 18 | 17 | — | — | — |
| pcm26/search/index.html | 30 | 22 | — | — | — |
| pcm26/staff/index.html | — | 35 | — | — | 16 |
| pcm26/timeline/index.html | — | 17 | — | — | — |
| pcm26/traceability/index.html | 45 | 23 | — | — | — |
| pcm26/vm/index.html | — | 35 | — | — | 16 |
| pcm26/workbench/index.html | 18 | 17 | — | — | — |
| qqbot/index.html | — | — | — | — | 27 |
| releases/index.html | — | — | — | — | — |
| search.html | 23, 29, 94 | — | — | — | — |
| site/health/index.html | — | — | — | — | — |
| sitemap.html | — | — | — | — | — |
| teyvat/act.html | — | — | — | — | — |
| teyvat/chapters.html | — | — | — | — | — |
| teyvat/characters.html | — | — | — | — | — |
| teyvat/entries.html | — | — | — | — | — |
| teyvat/index.html | — | — | — | — | — |
| teyvat/timeline3d.html | — | — | — | — | — |
| works/catalog.html | 26, 108 | — | — | — | — |
| works/index.html | — | — | — | — | — |

## 逐块哈希清单

| 指令 | 可加入的哈希源 | 位置 |
|---|---|---|
| script-src | `'sha256-EyZ1B+oRX61QAfMvK1MdrBo7OW2Wfe7lnUxSiaQFW38='` | ai/index.html:42, search.html:23, works/catalog.html:26 |
| script-src | `'sha256-pS+7OyMOIJe5oyNcddRZq++Ak9IqstaClJg4yVHp/ss='` | links-graph.html:192 |
| script-src | `'sha256-T9wL4ty7DGzdvAv1rpQjL7yJYwy3rWBl8Qm1y9iyU/s='` | pcm26/cross-references/index.html:27 |
| script-src | `'sha256-ruto5aClPM10zi+S6/9/W6nkPf3KTk/nx4a/0Nbp2zk='` | pcm26/fields/index.html:34 |
| script-src | `'sha256-HBFqzV1zCgHqpfyy3Hiwp5cUXxGjcguZOiFSyHf9pMY='` | pcm26/fields/index.html:34 |
| script-src | `'sha256-iURIS19jhoBo0/yZZGs4H/VEgFDeFvK6mgOksGk6lw8='` | pcm26/functions/index.html:27 |
| script-src | `'sha256-9w1Nxy6jKHjyYdlIhtEccf3CIrE2emWI56GlJZFXADo='` | pcm26/functions/index.html:27 |
| script-src | `'sha256-pZmC6a8jpHQhV91CGYdFWRRosuYVPzvNz+GDyaso5dg='` | pcm26/graph/index.html:29 |
| script-src | `'sha256-jpYj/QiCH2jkPuSek6j3VInZZyH/4glNTFcmVCa2cN4='` | pcm26/history/index.html:18 |
| script-src | `'sha256-V6lwVX100qcA7pV8v7lv35EfLDegKajjV9h8LR0N5as='` | pcm26/index.html:97 |
| script-src | `'sha256-IvPNwlpzXR+zLpynx2dTVDayKjRUNpVGTeaP7MpV4+w='` | pcm26/index.html:100 |
| script-src | `'sha256-JEBUYrnOP9O0LFQ+CWrLi6grRNXZRQ755HGP+mM6nRg='` | pcm26/review/index.html:18 |
| script-src | `'sha256-r4Mz5L2K/v/gTDEVuhfCB+cDkaA/xeeNJsaFBp/eO1Q='` | pcm26/search/index.html:30 |
| script-src | `'sha256-OHXBdsYGCmOz6iaJvzIKSmeLmTZ7aOgfYY/SaC2ehZk='` | pcm26/traceability/index.html:45 |
| script-src | `'sha256-aA+Gbm//RnrboBzznPz4WcA/cCgxmc9o71Ld9OJ0AjI='` | pcm26/workbench/index.html:18 |
| script-src | `'sha256-9klo8/ZxB7TaOEhNPTrDlfs/zMEgTfaXic7Y1ubIvv4='` | search.html:29 |
| script-src | `'sha256-vwGE8PKPV/E/OeDqhq0b8w0oSnL41WwKUOPLX6euKfw='` | search.html:94 |
| script-src | `'sha256-ZwMmZntfzWZZwdGtEmCY8cDDxVWyuPQ+OHGiv0dtwco='` | works/catalog.html:108 |
| style-src | `'sha256-FfkXkXzMPstHD9MingkapmZOAiLeDuansDeKqG6NW/E='` | 404.html:26 |
| style-src | `'sha256-jgAVeC7AoBBrX//cZ7BkGws7BOKtcm67HhuKJcsrgho='` | links-graph.html:23 |
| style-src | `'sha256-/tiszc7TZ+vnhF1eWNtX/q/lg5Z9muuqjaJjgCdIAes='` | pcm26/checkpoint/index.html:34 |
| style-src | `'sha256-3oZd5S8+z2lpLQdffVFSpCYa9vUB76/Fk8B01+ZqovQ='` | pcm26/cross-references/index.html:16 |
| style-src | `'sha256-G08+XFgoyJXlsC2JSFl8gu6n8doM0x848jssBoW1mA0='` | pcm26/database/index.html:35, pcm26/gui/index.html:35, pcm26/staff/index.html:35, pcm26/vm/index.html:35 |
| style-src | `'sha256-zekUyNUagBD6VpSiqJdJ+u0R6j1CrFmFe2Pe/UgYckE='` | pcm26/fields/index.html:16 |
| style-src | `'sha256-jMA60N3aN7izIVzJP5dHdJsr5nm2xAywwIACoDdn6xo='` | pcm26/functions/index.html:16 |
| style-src | `'sha256-5rUH5qXrKNY8BmP4t0LuLwt5g7VXFs9IGpqh6wgfa1Y='` | pcm26/graph/index.html:16 |
| style-src | `'sha256-P2Yy/0giyfKji7jH6uwiEWTvueTJ/nndWTQ24JqNVXM='` | pcm26/history/index.html:17 |
| style-src | `'sha256-EMmAPFCsR1BISqkzOwd56BerGS8YVMXFzqa88Xva0xk='` | pcm26/index.html:23 |
| style-src | `'sha256-5eA4I+QSKu9qQRYa5BSphRIWXKtCN1OF5wvJNW3ZVUA='` | pcm26/issues/index.html:17 |
| style-src | `'sha256-At68caHnygnyx8JODAjTYInqn79PYqQ+KIn866kwd60='` | pcm26/progress/index.html:17 |
| style-src | `'sha256-sAxEEIaA3NC1DP4ZjCqAwc3YCCwoUnGz8TM1Midm/Ms='` | pcm26/records/gui-script-data-binding/index.html:33, pcm26/records/phase-110-method-table-scan/index.html:33, pcm26/records/phase-130-vm-stack-count/index.html:33, pcm26/records/phase-135-join-registration/index.html:33, pcm26/records/phase-157-handoff/index.html:33, pcm26/records/phase-25-26-coach-schema/index.html:33, pcm26/records/phase-40-pak-index/index.html:33, pcm26/records/phase-53-vm-loader/index.html:33, pcm26/records/phase-91-addinterface/index.html:33, pcm26/records/staff-hire-fire-flow/index.html:33 |
| style-src | `'sha256-vlHMXO0AS8VWTS5DByUvfqkuiSgNgejcvmQvTyeJS34='` | pcm26/review/index.html:17 |
| style-src | `'sha256-SkB5rG9WHCgwG/YSBMPM9qypiC32Naf0kCHFK9MaCQ4='` | pcm26/search/index.html:22 |
| style-src | `'sha256-kRcQWkfZG2sxKazYFHUEVwQo2E85/MYnBIhi67fPTIE='` | pcm26/timeline/index.html:17 |
| style-src | `'sha256-USREN+PHP3SXI6T2cg5emzLdCan8EwjXilhE4rLK57I='` | pcm26/traceability/index.html:23 |
| style-src | `'sha256-v+2PD4umtb38m+oixR3W8d9DFvjXtz4nYiOR5+Y8OP4='` | pcm26/workbench/index.html:17 |

## 待核对的引用

- pcm26/index.html:104 · fetch 动态目标
- pcm26/search/index.html:66 · fetch 动态目标
- assets/site-search-entry.js:48 · src 动态目标
- teyvat/story.js:30 · fetch 动态目标
- teyvat/characters.mjs:240 · fetch 动态目标
- teyvat/timeline3d/app.js:40 · fetch 动态目标

## 范围与复跑

- 递归读取 .html 和 .htm，跳过隐藏项、Playwright 临时目录、node_modules 和符号链接。检查 HTML 标签、属性、CSS 引用和常见 JS 请求写法。共享的本地 JS/CSS 文件只统计一次。
- 离线静态分析没有执行页面或请求远端。动态拼接、运行时生成的标签或属性、间接导入和重定向需另行验证。引用次数不代表实际网络次数。
- 第三方样式表由 `style-src` 控制。若其中还引用了字体文件，需在试运行时确认实际的 `font-src` 源，不能从样式表域名推定。
- `node scripts/audit-csp.cjs` 输出本报告。加 `--write` 更新 CSP-REPORT.md，加 `--json` 查看逐项来源、行号和候选策略。
