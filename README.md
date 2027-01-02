# 伴星不摸鱼 · 提瓦特旅者档案

一个以《原神》提瓦特世界观为灵感的个人主页。用旅行者档案、羊皮纸质感、七国氛围与七元素共鸣、派蒙互动，展示个人链接、项目和 PCM26 研究记录。

**线上地址：** https://aprilfade.github.io/  
**最新正式版本：** [PCM26 Research Archive v0.6.0](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.6.0)（2026-12-20，正式版）

## 2026-12-27 首页更新

- **打开页面就能看到个人资料。** 名称、英文副标题、简介、标签和社交链接随 HTML 一起加载。即使脚本加载缓慢或已禁用，也能直接打开 B 站空间、直播间和 GitHub。
- **减少外部请求。** 首页使用设备上已有的字体，不再向第三方字体服务请求样式和字体文件。
- **隐藏来源页地址。** 首页采用 `no-referrer` 策略。点击外链时，浏览器不会通过 `Referer` 请求头发送当前页面的地址。

[查看线上首页](https://aprilfade.github.io/) · [查看本次改动和测试记录 #184](https://github.com/Aprilfade/Aprilfade.github.io/pull/184)

## 页面内容

- **旅行者档案**：个人介绍、社交入口与荧的角色主视觉。
- **提瓦特传送锚点**：个人主页、常用网站和开发工具的快捷入口。
- **正在进行的冒险**：PCM26 逆向研究、游戏 Mod 开发和 AI 工具相关项目。
- **研究足迹**：主页保留精简时间线；独立 PCM26 研究档案提供研究记录、专题索引、知识图谱、证据溯源链、函数—字段交叉引用报告、任务工作台、包含图谱关系的证据审阅、修订历史与统一搜索；v0.6 关系审计记录见 `docs/PCM26_V0.6_EVIDENCE_AUDIT.md`。
- **七国氛围**：蒙德、璃月、稻妻、须弥、枫丹、纳塔、至冬七种国度视觉氛围切换，并记住本地选择。
- **七元素共鸣**：风、岩、雷、草、水、火、冰主题切换；与七国氛围是两套独立设置。
- **派蒙互动**：派蒙对话会响应当前国度；蒙德保留页面区块情境台词，首页与滚动陪伴入口共用回复逻辑。

## 设计与体验

- 提瓦特风格的羊皮纸底色、金色装饰、星轨与角色视觉。
- 响应式布局，适配桌面与移动设备。
- 明暗主题、七国氛围、七元素主题和轻量交互。
- 支持键盘导航、跳至主要内容、Escape 关闭浮层，以及系统减少动态效果偏好。
- 页面包含基础 SEO、Open Graph、Twitter Card、canonical、robots 与 sitemap 配置。
- 纯静态页面，无构建步骤、无 JavaScript 框架或运行时依赖。

## 仓库结构

```
.
├── index.html                    # 页面结构、站点内容与 SEO 元数据
├── README.md                     # 项目说明
├── pcm26/
│   ├── index.html                # PCM26 独立研究档案页
│   ├── graph/
│   │   └── index.html            # 可搜索证据关系图谱
│   ├── search/
│   │   └── index.html            # PCM26 统一搜索
│   ├── records/
│   │   └── <record-id>/index.html # 研究记录详情页
│   ├── review/
│   │   └── index.html            # 只读证据审阅中心
│   ├── workbench/
│   │   └── index.html            # 本地研究任务工作台
│   ├── functions/
│   │   └── index.html            # 函数与 API 索引
│   ├── fields/
│   │   └── index.html            # 数据库字段索引
│   └── data/
│       ├── research-index.json   # 结构化研究索引
│       ├── research-graph.json   # 证据关系数据
│       ├── function-index.json   # 函数证据索引
│       └── database-field-index.json # 数据库字段索引
├── CHANGELOG.md                  # 正式版本变更记录
├── RELEASE_NOTES_v0.2.0.md       # v0.2.0 用户可见发布说明
├── RELEASE_NOTES_v0.3.0.md       # v0.3.0 用户可见发布说明
├── RELEASE_NOTES_v0.4.0.md       # v0.4.0 用户可见发布说明
├── RELEASE_NOTES_v0.5.0.md       # v0.5.0 正式发布说明
├── RELEASE_NOTES_v0.6.0.md       # v0.6.0 正式发布说明
├── TODO.md                       # 发布门禁与后续路线图
├── robots.txt                    # 搜索引擎爬虫规则
├── sitemap.xml                   # 站点地图
├── avatar.jpg                    # 站点头像与社交分享图
├── favicon.png                   # 站点图标
├── tests/
│   ├── browser-smoke.cjs          # Chromium 多视口与交互回归
│   ├── search-browser.cjs         # PCM26 统一搜索专项回归
│   ├── record-evidence-browser.cjs # PCM26 研究记录证据边界与任务面板回归
│   ├── research-navigation-browser.cjs # PCM26 首页到来源证据的端到端导航回归
│   ├── catalog-performance-browser.cjs # PCM26 索引体积与加载预算回归
│   ├── actionable-research-tasks.cjs # PCM26 未闭环研究任务的下一步验证约束
│   ├── data-integrity.cjs         # PCM26 知识库数据完整性检查
│   └── link-integrity.cjs         # 全站本地链接、锚点与资源审计
├── .github/workflows/
│   ├── browser-smoke.yml          # Chromium 桌面/移动端交互测试
│   ├── live-pages-smoke.yml       # 对真实 GitHub Pages 域名执行浏览器回归
│   ├── lighthouse.yml             # Lighthouse 移动端性能审计
│   ├── site-quality.yml           # HTML/CSS/JS 与无障碍静态检查
│   └── publish-release.yml        # 手动创建 SemVer GitHub Release
└── assets/
    ├── site.css                  # 独立样式表
    ├── site.js                   # 首屏核心交互
    ├── site-enhancements.js      # 空闲时加载的次级交互
    ├── lumine.webp               # 荧的主视觉
    └── paimon-badge.webp         # 派蒙互动形象
```

## 修改个人资料

在 `assets/site.js` 顶部的 `CONFIG` 中修改个人资料。名称、副标题、简介、标签和社交链接还需要同步更新 `index.html` 中的 `#name`、`#en`、`#bio`、`#tags` 和 `#socials`，确保脚本加载前后显示一致。浏览器测试会核对两种状态下的标签和社交链接。

- `name`、`en`、`bio`：首页名称、英文副标题和简介；`bio` 按纯文本显示，不解析 HTML。
- `tags`：个人标签。
- `socials`：首屏社交链接。
- `paimonLines`：派蒙点击时的对话。
- `groups`：传送锚点分组及其链接。外部入口只接受 HTTPS 地址，显示文本和图标按文本处理，不执行配置中的 HTML。
- `footerLeft`：页脚文字。

主页 PCM26 项目介绍与精简研究时间线仍位于 index.html；完整研究档案入口为 pcm26/index.html。修改研究成果时，请以已验证的研究记录为准，区分直接证据、推断和待确认事项，避免把未完成工作写成已完成结论。

## 自动质量检查

Pull Request 指向 `main` 或向 `main`、`design/teyvat-premium` 推送时，会运行 `.github/workflows/site-quality.yml`。检查包含 PCM26 知识库完整性、递归本地链接/片段/CSS 资源/Sitemap 审计、内联 JavaScript 语法、CSS 花括号结构、重复 ID、ARIA 引用、图片替代文本与固有尺寸、新标签页链接安全属性，以及标题、描述和 canonical SEO 元数据。检查通过是合并前的基础门槛，不替代真实浏览器中的桌面端、移动端、键盘和视觉验收。

## 本地预览与检查

本项目没有构建步骤。可直接用浏览器打开 `index.html`，也可以在仓库目录启动任意静态文件服务器。

提交前建议检查：

1. 页面脚本语法是否通过。
2. HTML `id` 是否重复，片段链接和 ARIA 引用是否有效。
3. 七元素切换、主题切换、派蒙交互、导航和时间线搜索是否正常。
4. 七国氛围切换、七元素主题切换及派蒙国度专属对话是否一致。
5. 移动端布局、键盘操作和减少动态效果模式是否正常。
6. 用真实浏览器检查控制台、网络请求、图片加载和视觉布局。

静态语法检查不能代替真实浏览器验收。

## GitHub Pages 部署

仓库使用 GitHub Pages 的 GitHub Actions 工作流部署。开发中的改动先提交到独立分支，通过 Pull Request 审阅和自动化检查后再合并到 `main`；不要直接把未验收的改动推送到生产分支。

每次合并到 `main` 后，检查仓库 Actions 中的 `pages build and deployment` 工作流，确认 build 与 deploy 两个阶段均成功。部署成功后，Live Pages Browser Smoke 会对真实生产域名执行 Chromium 回归。发布后检查：

https://aprilfade.github.io/

同时确认 `robots.txt`、`sitemap.xml`、canonical 地址与静态资源加载正常。

## 版本发布流程

正式版本通过 GitHub Actions 手动发布，避免普通代码提交意外创建版本。进入仓库 Actions → Publish GitHub Release → Run workflow，填写符合 SemVer 的 Tag（正式版如 `v0.2.0`，候选版如 `v0.2.0-rc.1`）、版本标题、目标分支或提交，以及 Markdown 发布说明。带预发布后缀的 Tag 会自动创建为 GitHub Pre-release；正式版 Tag 创建为正式 Release。工作流会校验输入，并在同名 Release 已存在时拒绝覆盖。发布前应先确保目标提交已通过质量门禁、浏览器测试和部署验收。

## v0.5.0 正式发布

- 正式版本：[`v0.5.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.5.0)，于 2026-12-19 发布（非 Pre-release）。
- Tag 与发布提交：`f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`。
- 新增阶段内任务排序、任务历史筛选与独立 JSON 导出、14 天无更新任务识别。
- 任务数据继续本地优先；不引入云端同步，也不改变研究证据状态。
- v0.x 以桌面网页为主要验收目标；移动端专项适配安排在 v1.0。

## v0.6.0 开发方向

- 聚焦研究证据溯源、函数/字段/图谱关系完整性和研究记录修订对比。
- 保留来源记录 ID 与证据状态边界；不根据关键词共现自动推断技术关系。

## v0.4.0 正式发布

- 正式版本：[`v0.4.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.4.0)，于 2026-12-19 发布（非 Pre-release）。
- Git Tag 指向冻结提交：`e9caec3973d02e8c0ee77eb3943204bb7e5f0e35`。
- 新增研究任务工作台、任务状态历史与 JSON 备份恢复。
- 新增只读证据审阅中心，集中查看研究记录、函数和数据库字段的证据边界。
- 新增研究任务与知识图谱证据关系联动。
- 新增递归站内链接、片段、资源与 Sitemap 完整性审计。
- Site Quality、Desktop Browser Smoke、Desktop Lighthouse、GitHub Pages 部署与真实域名桌面端回归均已通过。
- 移动端专项适配仍计划在 v1.0 阶段开展；v0.x 以桌面网页为主要验收目标。

## v0.2.0 发布记录

- 发布主题：七国氛围切换、七国派蒙对话与移动端体验打磨。
- 正式版本：[`v0.2.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.2.0)，于 2026-12-19 发布（非 Pre-release）。
- Git Tag 指向验收提交：`bb8e7d4c5d27eea42d14509ce76b49777b3fbc3d`。
- Lighthouse Mobile：Performance 93、Accessibility 100、Best Practices 100、SEO 100；LCP 2931 ms、TBT 135 ms、CLS 0。
- Static Quality、Chromium 多视口回归及真实 GitHub Pages 域名浏览器测试通过。

## v0.1.0 发布记录

- 发布主题：Teyvat Premium 个人主页视觉升级。
- 正式合并提交：`eb79f176511fbe4e413c9ed1a6e4e243be0199ae`。
- Lighthouse Mobile：Performance 94、Accessibility 100、Best Practices 100、SEO 100；LCP 2851 ms、CLS 0、TBT 120 ms。
- Chromium 桌面、平板、手机与紧凑屏幕测试通过。
- GitHub Pages 的 build 与 deploy 工作流均已成功。

v0.1.0 的 Git tag 与 GitHub Release 已发布。后续版本使用上述手动工作流创建，不要仅凭 Pages 部署成功就认为 Release 已发布。

## 许可与素材

页面代码、个人信息和角色图片可能具有不同的使用条件。转载或复用前，请分别确认相关素材与第三方品牌内容的授权要求。
