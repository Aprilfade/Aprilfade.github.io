# PCM26 Research Archive v0.5.0

> 正式发布说明。v0.5.0 已于 2026-12-19 发布，Tag 与 GitHub Release 均已创建；发布工作流及生产环境桌面端验收通过。

## 研究任务工作台

- **阶段内排序**：在 Phase 分组内按默认顺序、优先级、截止日期或最近修改时间排序，不打乱阶段分组。
- **任务历史筛选**：按全部变更、状态变更或字段变更查看任务历史。
- **独立历史导出**：将本地完整事件历史导出为 JSON，并包含任务标题，便于审计和归档。
- **停滞任务识别**：统计、标记和筛选连续 14 天无记录活动的未完成任务。

## 数据与证据边界

- 停滞判断只基于当前浏览器中已记录的任务活动；没有历史记录的任务不会被猜测为停滞。
- 任务状态、优先级、负责人、目标日期及备注仍是本地工作区数据，不会自动改变研究记录、函数、字段或图谱的证据状态。
- 不提供云端同步或多人协作；跨设备迁移继续使用 JSON 备份导入/导出。

## 验收

- Chromium 桌面优先浏览器回归：通过。
- Site Quality：通过。
- Lighthouse Desktop：通过。
- GitHub Pages Build / Deployment：通过。
- 真实生产域名 Chromium 桌面端回归：通过。
- 移动端专项适配仍安排在 v1.0；v0.5.0 以桌面网页为主要验收目标。

## 发布信息

- 目标版本：`v0.5.0`
- Git Tag：`v0.5.0`（指向 `f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`）。
- GitHub Release：已正式发布，非 Pre-release。
- 发布提交：`f7e5ab45480f9bee55923aaf4e7c39ab14ef589e`（2026-12-19）。Tag `v0.5.0` 精确指向该提交；该提交通过 Site Quality、Desktop Browser Smoke、Desktop Lighthouse、Pages Build/Deployment 与真实域名桌面端回归。
