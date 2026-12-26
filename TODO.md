# TODO · 发布记录与 v0.6.0 路线图

> v0.6.0 已于 2026-12-20 正式发布（非 Pre-release）。后续工作转入 v0.7.0 规划；除明确列为 v1.0 的项目外，不提前开展移动端专项适配。


## v0.5.0 发布记录

- [x] 对 main 执行最终全量静态质量与知识库完整性检查（Site Quality：通过）。
- [x] 对桌面端核心页面执行 Chromium 回归，并检查控制台错误、资源加载与导航（Desktop Browser Smoke：通过）。
- [x] 复核任务工作台：排序、筛选、历史导出、完整备份/恢复与损坏数据保护（Chromium 回归覆盖上述路径）。
- [x] 复核研究索引、函数/字段索引、证据图谱、审阅队列和任务之间的引用一致性（Site Quality 数据完整性检查：通过）。
- [x] 核对 README、CHANGELOG、发布说明、Sitemap 与正式版本记录（v0.5.0 正式发布状态已写入仓库文档）。
- [x] 完成 v0.5.0 功能冻结；正式发布提交为 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`。
- [x] 发布提交 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e` 通过 Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 和真实域名桌面端回归。
- [x] 通过 Publish GitHub Release 工作流创建 v0.5.0 正式 Tag 与 Release（Run #50485097261：success）。
- [x] 发布后核对 Tag 指向、Release 类型与发布说明：`v0.5.0` 为正式版，Tag 指向 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`；生产部署及 Live Pages Browser Smoke 已通过。

## v0.6.0 · 证据溯源与关系完整性

> 目标：提升研究结论的可追溯性与关联可靠性；不改变原始研究证据，不自动提升证据状态。v0.6.0 已正式发布；本节为已交付功能记录。

- [x] 建立研究记录 → 函数/字段 → 图谱关系 → 任务的来源链视图；每一跳保留明确来源记录 ID，并通过 Chromium 搜索、筛选、深链接回归。
- [x] 为关系边增加一致性检查：来源记录、实体端点、边方向/类型字段与证据状态约束均纳入质量门禁，并补充缺失类型、自环和 bounded-negative 负向 fixtures。
- [x] 为函数—字段关系增加双向可发现性与覆盖报告；4 条显式关系可从两端跳转，6 个函数和 13 个字段明确标记为“尚无已登记关系”，不推断关系不存在。
- [x] 增加研究记录修订对比：按需读取真实 Git 提交父/子版本，递归显示 JSON 字段差异与派生审阅索引同提交更新情况；不覆盖历史版本。
- [x] 增加“来源证据不足/关系待闭环”审阅视图：纳入图谱关系，并支持 Partial + Bounded negative 优先筛选；不修改原始证据状态。
- [x] 为以上能力补充数据完整性 fixtures、负向测试和 Chromium 桌面回归；图谱闭环与修订差异均纳入 CI。
- [x] 更新研究数据维护说明，明确唯一事实来源、人工维护的权威索引与派生审阅投影的同步顺序及验证命令。
- [x] 发布前逐条复核现有 10 条图谱关系与 4 条函数—字段关系：来源记录均可解析，关系状态不超过来源证据状态；复核清单见 `docs/PCM26_V0.6_EVIDENCE_AUDIT.md`。本轮未新增技术关系。

## v0.6.0 明确不做

- 不自动把 partial 或 bounded-negative 提升为 verified。
- 不把关键词共现、同专题或任务关联当作技术关系证据。
- 不重写或删除历史研究记录。
- 不引入云端同步、多人协作或移动端专项重构。

## v1.0 以后

- [ ] 移动端专项适配与移动端可用性验收。
- [ ] 评估跨设备同步/多人协作需求；在明确数据模型、隐私和冲突策略前不引入云同步。
- [ ] 根据真实使用反馈决定是否增加提醒、任务模板或更多工作台视图。

## 已发布 v0.5.0 的范围边界

- 不新增未经研究证据支持的 PCM26 技术结论。
- 不把任务完成状态自动升级为 Verified。
- 不实现云端同步或多人协作。
- 不开展移动端专项重构。


## v0.6.0 · 正式发布门禁

- [x] v0.6.0 功能、数据治理、证据审计与自动化测试全部完成。
- [x] 主分支 Site Quality、Chromium Desktop Smoke、Lighthouse Desktop、Pages Deployment 与 Live Pages Browser Smoke 全部通过，发布提交 `21d020ba7f61f441fe99e846b13d7ae346f55f76` 已完成生产验收。
- [x] 更新 CHANGELOG 与 v0.6.0 用户可见发布说明。
- [x] 冻结发布提交并再次运行完整 CI 与生产部署验收。
- [x] 通过 Publish GitHub Release 工作流创建正式 Tag `v0.6.0` 与 GitHub Release（Run #50519706188：success；非 Pre-release）。
- [x] 核对 Tag 指向提交 `21d020ba7f61f441fe99e846b13d7ae346f55f76`、Release 正式状态（非 Pre-release）及生产部署；发布地址见 README。


## v0.7.0 · 下一阶段候选方向

> 先做可用性与研究工作流增强，不扩大未经证据支持的 PCM26 技术结论。

- [x] 完成研究档案真实用户路径审计：Chromium 与生产 Pages 均验证首页 → 搜索 → 研究记录 → 函数/字段 → 来源记录 → 档案总览；全部 10 条研究记录链接均返回 HTTP 200。
- [x] 提升统一搜索质量：跨目录相关度排序、引号短语检索、NFKC 全半角归一化、筛选状态 URL 持久化、`/` 与 `Ctrl/⌘+K` 快捷键、Esc 清空和无结果提示；Chromium 专项回归纳入 CI。
- [x] 为全部 10 条研究记录增加统一的证据状态面板：直接证据摘要、结论边界、任务状态与下一步提示；明确区分 Verified、Partial、Bounded negative、Handoff，未登记任务时显式说明，不将通用占位提示伪装成具体技术步骤。
- [x] 测量八份权威 JSON 索引总计 64,454 bytes（最大单文件 18,335 bytes）；CI 设置 100 KiB 全站/搜索索引预算与 Chromium 请求/加载回归。当前不需要分页或自定义缓存；无 Service Worker，离线能力明确暂缓，详见 `docs/PCM26_V0.7_PERFORMANCE_BASELINE.md`。
- [x] 为关键研究工作流补充桌面端端到端回归和真实 Pages 冒烟测试；生产端额外覆盖全部 10 条证据面板与来源导航路径。
- [x] 重新盘点六条未闭环研究任务，并为每条登记可执行、受证据边界约束的下一步验证动作；六条任务仍保持 Open，研究记录证据状态未改动。优先级与验证边界见 `docs/PCM26_V07_OPEN_RESEARCH_REVIEW.md`。

## v0.7.0 · 首页视觉精修（P0）
- [x] 基于日间/夜间整页截图，提升研究时间线与证据状态区的阅读层级；保留现有内容、交互和移动端策略。
- [x] 提升桌面端个人链接分组标题的层级与可读性；保留 4+3+4 个链接、原有顺序与地址。
- [x] 优化超宽桌面研究进度与证据状态卡片的阅读尺寸；保留证据分类、原文内容和状态边界。
- [x] 继续打磨个人档案、个人链接与项目展示区之间的整体视觉衔接；以桌面整页截图验证，不改动内容与链接目标。（PR #156；桌面 Chromium、Lighthouse、Site Quality 与生产 Pages 回归全部通过。）


- [x] 提升研究时间线桌面端状态标签与右侧元数据标签的阅读尺寸；以 Chromium 在 1440/1920/2560/3840px 断言最小字号，复查日间/夜间整页截图，不改动研究内容、状态语义或移动端布局。（PR #164；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K 全部通过。）

- [x] 统一研究证据板桌面端状态徽标与来源元数据的阅读尺寸；保持 VERIFIED / IN PROGRESS / NEXT 语义、卡片结构与内容不变，以 Chromium 检查所有证据卡字号及底部来源对齐，复查日间/夜间截图。（PR #165；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K 全部通过。）

- [x] 提升桌面项目卡片技术标签与所属项目类别的色彩关联和文字对比度；日间/夜间均达到 WCAG AA 4.5:1，并以 Chromium 检查全部九个标签，不改项目内容、链接或移动端布局。（PR #166；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K 全部通过；日间/夜间真实截图复核完成。）

- [x] 提升桌面项目卡片主操作按钮的文字对比度、字号与键盘焦点可见性；日间/夜间均达到 WCAG AA 4.5:1，Chromium 覆盖三个项目按钮，不改变按钮动作、文案或移动端样式。（PR #167；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面项目卡片展开区的视觉层级：将摘要操作明确为完整宽度的展开控件，强化展开状态指示与说明面板的留白、边缘和日间/夜间层次；保留原生 details 交互、内容、链接与移动端布局。（PR #168；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面研究证据板的卡片信息节奏：将来源元数据稳定锚定为卡片底部，统一两行卡片的来源基线，并限制超宽屏正文行长；不改证据内容、状态语义或移动端布局。（PR #169；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面研究时间线的信息层级：Phase 标记与状态眉题纵向对齐，明确右侧技术标签栏为研究主题；检查 1200–3840px 日间/夜间截图，保留研究记录、交互与移动端布局。（PR #170；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K 全部通过；日间/夜间全页与时间线截图复核完成。）
- [x] 修复桌面研究时间线右侧元数据栏的长标签溢出：允许较长英文技术标签在窄栏内自然换行，并以 Chromium 断言所有标签均处于栏内；检查 1200–3840px 日间/夜间布局，不改变研究内容、顺序或移动端样式。（PR #171；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面研究时间线展开详情的阅读体验：为展开内容建立清晰的证据说明面板层级，提升展开控件辨识度；Chromium 验证展开/收起、ARIA 状态与键盘可访问性，不改变研究内容与移动端样式。（PR #172；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面项目卡片摘要的阅读行长：在宽屏下限制摘要最大行宽并改善自然换行，保持三张卡片等高、主操作基线一致；Chromium 检查 1101–3840px 无横向溢出，不改项目文案、标签、链接或移动端布局。（PR #173；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K 全部通过。） 
- [x] 强化桌面项目卡片标题层级：提升标题字号与行距，并让标题色彩呼应各项目类别；Chromium 检查日间/夜间标题层级和三类颜色区分，保持卡片等高、操作位置与移动端样式不变。（PR #174；Site Quality、Chromium Desktop Smoke、Lighthouse Desktop/4K、Pages Deployment 与生产 Live Pages Browser Smoke 全部通过。）
- [x] 优化桌面研究证据板六张卡片的间距节奏：分别调整列间距与行间距，保持三列两行结构、每行等高、来源基线对齐及日间/夜间层级；Chromium 检查 1101–3840px 无溢出，不改变证据内容、状态语义或移动端布局。（已合并：PR #175）

- [x] 提升桌面旅者档案属性元数据的可读性：适度提高四项属性标签与辅助说明字号、行距，保持档案卡片结构、等高与星图交互；Chromium 检查 1101–3199px 日间/夜间字号与溢出，3840px 保留既有超宽屏规则，不改移动端。（已合并：PR #177）
- [x] 修复 3200px 起旅者档案被通用桌面样式覆盖的问题。同步放大身份简介和四项属性，在 3200px、3840px 检查字号层级、等高与溢出。
- [x] 分离桌面链接区标题与窄屏装饰线，消除日夜模式的渐变压字，让下划线与标题留出完整间距。保留三组入口、链接顺序与窄屏样式。
- [x] 在三个进行中的项目下增加「精选仓库」，展示提瓦特纪念站、EXEsystem、鱼鱼猫代理和 PCM 2026 汉化与派蒙助手。检查日夜双栏排版、窄屏单栏、键盘焦点与 GitHub 链接。
- [x] 精简首屏简介，保留主播身份和群号，用标签补充游戏汉化、直播工具方向。1101px 起突出 B站空间，保持直播间和 GitHub 同排，检查日夜配色与键盘焦点。
- [x] 收紧桌面研究时间线。1200px 起状态与标题同排，统一标题起点，保留全部记录、字号、筛选和展开操作。检查日夜模式的标题、摘要与主题栏无重叠。
- [x] 为精选仓库增加四枚线条图标和独立配色，按公开 README 标注技术特点。保留整行链接、日夜焦点和双栏结构，窄屏隐藏装饰图标。
