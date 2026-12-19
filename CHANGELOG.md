# Changelog

本文件记录正式版本的用户可见变化。未发布条目不会被视为已发布版本。

## [0.2.0] — Release Candidate 验收完成，待正式发布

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
- 发布候选版本：`v0.2.0-rc.1`。
- GitHub Pages 生产部署、真实域名 Chromium 回归、Static Quality 与 Lighthouse 门槛均已通过。
- 本条目对应的正式 `v0.2.0` Release 尚未创建；正式发布后应将本条目状态更新为已发布。
