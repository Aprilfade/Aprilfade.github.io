# Changelog

本文件记录正式版本的用户可见变化。未发布条目不会被视为已发布版本。

## [Unreleased] — 目标版本 v0.2.0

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
- 当前合并主线 Lighthouse 重测：Performance 93、Accessibility 100、Best Practices 100、SEO 100；LCP 2931 ms、TBT 135 ms、CLS 0。
- 当前合并主线 Chromium 多视口回归与 Static Quality 均通过。

### 发布状态
- 本条目仍为 Unreleased。只有在 GitHub Pages 部署、真实域名检查、Release Candidate 验收及正式 Release 完成后，才会改为已发布版本。
