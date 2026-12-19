# TODO · v0.5.0 发布门禁与后续路线图

> v0.5.0 已于 2026-12-19 正式发布。后续工作转入 v0.6.0 规划；除明确列为 v1.0 的项目外，不提前开展移动端专项适配。\n> 最近一次 main 验收：`bf2899f7671f3aa7d7988d254c18ecf7229147d1`；Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 与 Live Pages Browser Smoke 均通过。

## v0.5.0 发布门禁

- [x] 对 main 执行最终全量静态质量与知识库完整性检查（Site Quality：通过）。
- [x] 对桌面端核心页面执行 Chromium 回归，并检查控制台错误、资源加载与导航（Desktop Browser Smoke：通过）。
- [x] 复核任务工作台：排序、筛选、历史导出、完整备份/恢复与损坏数据保护（Chromium 回归覆盖上述路径）。
- [x] 复核研究索引、函数/字段索引、证据图谱、审阅队列和任务之间的引用一致性（Site Quality 数据完整性检查：通过）。
- [x] 核对 README、CHANGELOG、发布说明、Sitemap 与正式版本记录（v0.4.0 归档说明已纠正；v0.5.0 仍明确标记为未发布）。
- [x] 完成 v0.5.0 功能冻结：基线 `f04542bf82d05bf71b30a19e721319b3d1291293`；最终 Release Tag 将指向本 PR 合并后、重新通过全部门禁的 main 提交。冻结后不再加入功能。
- [x] 冻结提交 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e` 通过 Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 和真实域名桌面端回归。
- [x] 通过 Publish GitHub Release 工作流创建 v0.5.0 正式 Tag 与 Release（Run #50485097261：success）。
- [x] 发布后核对 Tag 指向、Release 类型与发布说明：`v0.5.0` 为正式版，Tag 指向 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`；生产部署及 Live Pages Browser Smoke 已通过。

## v1.0 以后

- [ ] 移动端专项适配与移动端可用性验收。
- [ ] 评估跨设备同步/多人协作需求；在明确数据模型、隐私和冲突策略前不引入云同步。
- [ ] 根据真实使用反馈决定是否增加提醒、任务模板或更多工作台视图。

## 明确不纳入 v0.5.0

- 不新增未经研究证据支持的 PCM26 技术结论。
- 不把任务完成状态自动升级为 Verified。
- 不实现云端同步或多人协作。
- 不开展移动端专项重构。
