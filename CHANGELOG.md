# Changelog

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
