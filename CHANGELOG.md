# Changelog

## [0.6.0] — 2026-12-20

### 证据溯源与关系审阅
- 增强研究记录 → 函数/字段 → 图谱关系 → 任务的来源链导航，保留每一跳的来源记录 ID。
- 增加图谱关系端点、关系类型、证据状态和来源记录一致性检查，并加入负向 fixtures。
- 新增函数—字段双向交叉引用报告，展示已登记关系及尚无已登记关系的覆盖缺口；不把缺失边解释为关系不存在。
- 证据审阅中心纳入图谱关系，支持 Partial 与 Bounded negative 待闭环优先筛选，不修改原始证据状态。

### 修订历史审计
- 为 GitHub 提交增加按需字段级比较，递归展示 JSON 对象字段和数组索引变化。
- 检查同一提交是否触及派生审阅索引；明确该检查是文件清单观察，不等同于语义同步证明。
- 保留历史提交与原始研究文件，不覆盖或重写历史版本。

### 证据治理与验收
- 明确 canonical research data 与只读派生投影的维护顺序，禁止通过关键词或主题相似度自动生成技术关系。
- 对现有 10 条图谱关系和 4 条函数—字段关系逐条复核，保留所有未闭环边界；本版本未新增技术关系或提升证据状态。
- Site Quality、Chromium Desktop Smoke、Lighthouse Desktop、Pages Build/Deployment 与 Live Pages Browser Smoke 全部通过。

### 正式发布
- v0.6.0 已于 2026-12-20 正式发布（非 Pre-release）。
- GitHub Release：[`v0.6.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.6.0)；发布说明由仓库 `RELEASE_NOTES_v0.6.0.md` 维护，并通过 Release notes sync 工作流同步。
- Git Tag 指向提交：`21d020ba7f61f441fe99e846b13d7ae346f55f76`。
- Publish GitHub Release 工作流 Run #50519706188、Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 与 Live Pages Browser Smoke 均通过。


## [0.5.0] — 2026-12-19

### 研究任务工作台
- 增加 Phase 分组内排序：默认顺序、优先级、截止日期与最近修改时间。
- 增加任务历史筛选：全部变更、状态变更与字段变更。
- 支持将完整本地任务事件历史独立导出为 JSON，并附带任务标题。
- 增加 14 天无更新任务统计、标记与筛选；只对有有效历史记录的未完成任务进行判断，不把无历史任务误判为停滞。

### 验收与边界
- Chromium 回归覆盖排序、历史筛选、历史导出及停滞检测。
- Site Quality、Desktop Lighthouse、Pages Build/Deployment 与真实域名桌面端回归通过。
- 任务状态与研究证据状态继续严格分离；用户数据仍保存在当前浏览器，备份通过 JSON 导入/导出迁移。
- 正式版本：[`v0.5.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.5.0)，于 2026-12-19 发布（非 Pre-release）。
- Git Tag 指向提交：`f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`。
- Publish GitHub Release 工作流、Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 与 Live Pages Browser Smoke 均通过。

## [0.4.0] — 2026-12-19

### 研究工作流
- 新增 PCM26 研究任务工作台：支持状态、优先级、负责人、目标日期、下一步计划与验证结果备注。
- 记录任务状态变更历史和最近完成时间；JSON v2 备份包含任务状态与活动记录，并兼容旧版任务备份。
- 任务完成与技术证据验证状态严格分离；本地任务备注不会自动提升研究结论可信度。
- 任务可跳转关联研究记录、函数、数据库字段及有直接来源支持的证据图谱关系。

### 证据审阅与治理
- 新增只读证据审阅中心，集中展示研究记录、函数和数据库字段的证据与未解决边界。
- 审阅队列支持搜索、类型/状态筛选与排序；不自动修改证据状态。
- 新增知识库完整性与证据状态一致性检查，防止下游索引超出来源证据。
- 新增递归站点链接与资源审计，覆盖本地页面、片段、CSS 资源引用及 Sitemap 路由。
- Sitemap 已覆盖 PCM26 档案导航页与研究记录详情页，并已随 PR #56 合并。

### 发布状态
- 正式版本：[`v0.4.0`](https://github.com/Aprilfade/Aprilfade.github.io/releases/tag/v0.4.0)，于 2026-12-19 发布（非 Pre-release）。
- Git Tag 指向冻结提交：`e9caec3973d02e8c0ee77eb3943204bb7e5f0e35`。
- 主分支 Site Quality、Desktop Browser Smoke、Desktop Lighthouse、GitHub Pages 部署及真实域名桌面端回归均已通过。
- PCM26 网站是研究证据管理平台，不代表游戏内 Mod 功能已实现。

## [0.3.0] — 待正式 Release

### 新增
- PCM26 独立研究档案与数据库、员工系统、VM、GUI 四大技术专题。
- 结构化研究索引及证据状态标记。
- 可搜索的证据关系图谱。
- 函数与原生 API 索引。
- 数据库字段索引。
- PCM26 全站统一技术搜索，支持研究记录、函数/API、数据库字段联合检索，以及类型和证据状态筛选。
- 函数与数据库字段双向证据关联及精确锚点跳转。

### 质量与证据治理
- 为图谱、函数、字段和交叉引用增加数据完整性与浏览器回归测试。
- 交叉引用只收录现有研究记录直接支持的关系；未建立关系不代表关系不存在。
- 明确区分直接验证与部分闭环，保留尚未解决的语义边界。
- 桌面端优先；移动端专项适配延期至 v1.0。

### 发布状态
- PR #33、#34、#35、#36 已合并。
- 发布候选提交：`ef901056930924de6260746a0f5a0bf64239d94b`。
- 主分支 Static Quality、Chromium 与 Desktop Lighthouse 回归均已通过。
- GitHub Pages 生产部署及真实域名浏览器回归已通过。
- 尚未创建 v0.3.0 Git Tag / GitHub Release；本条不代表正式发布。


本文件记录正式版本的用户可见变化。未发布条目不会被视为已发布版本。

## [0.2.1] — 待正式 Release

### 修复
- 修复预先标记为 Reveal 的内容区块未注册滚动监听、导致部分内容保持透明的问题。

### 验收
- 桌面优先：Lighthouse 使用 desktop preset，保留既有质量门槛。
- Chromium 验证滚动显示动画完成，并留存 1440×900、1920×1080 完整页面截图。
- 静态检查、桌面 Lighthouse、Chromium 回归和正式域名浏览器测试均已通过。
- 已部署修复提交：`acad93714f6de2e49e5240b88e02d53a1e2a761d`；GitHub Release 与 Tag 尚未创建。

## [0.2.0] — 2026-12-19

### 新增
- 七国氛围切换：蒙德、璃月、稻妻、须弥、枫丹、纳塔、至冬拥有独立视觉氛围，并保留用户选择。
- 派蒙国度专属对话：派蒙会根据当前国度给出对应台词；蒙德继续使用页面区块情境对话。
- 七国 SVG 国度纹样、主题色与状态播报。
- 七国主题的浏览器回归覆盖，验证国度切换、键盘操作、状态持久化及派蒙台词。

### 改进
- Reveal 动画初始化改为按空闲时间分批处理，降低移动端主线程阻塞。
- 补强桌面、平板、手机与紧凑手机视口的浏览器回归。
- 补强键盘跳过动画、Ultra 视觉模式及 forced-colors 高对比模式测试。

### 质量验证
- Lighthouse Mobile：Performance 93、Accessibility 100、Best Practices 100、SEO 100；LCP 2931 ms、TBT 135 ms、CLS 0。
- Static Quality、Chromium 多视口回归及真实 GitHub Pages 域名浏览器测试全部通过。

### 发布信息
- 正式版本：`v0.2.0`（非 Pre-release）。
- Git Tag 指向提交：`bb8e7d4c5d27eea42d14509ce76b49777b3fbc3d`。
- GitHub Release 已于 2026-12-19 发布。
- 发布候选版本：`v0.2.0-rc.1`。
