# O 路交接 · 首页资源与加载

## 1. 这次动了哪里

从 `43d39ee` 的工作区开始，先看状态再测基线。站点改动只有 `index.html`、`assets/paimon-badge.webp`、新增的 `assets/lumine-561.webp`。未改 PCM26、既有 JS、CSS、工作流或原有测试。未安装包、提交或推送。

## 2. 实际少下了多少

首页原先冷载 525701 B，图片占一半。派蒙缩到 288×288，两个位置共用。荧增加 561×720 候选，预加载与正文使用相同的选图规则，高清原图还在。实测 1440×900 @1x 和 390×844 @2x 降到 349884 B（省 33.4%），桌面 @2x 和手机 @3x 降到 440034 B（省 16.3%）。始终为 6 个同源请求。PCM26 没查到单页重复取数，保留原逻辑。

## 3. 怎么核对

基线、分步复测、限速交替样本和命令在 [PROGRESS-site-perf.md](PROGRESS-site-perf.md)。在本地静态服务上运行 `node scripts/measure-site-perf.cjs` 看按页排行，`node tests/home-images-browser.cjs` 查选图和双下载。第一步原有浏览器回归 12/12，最终连新增检查 13/13。18 组视口下图片布局保持一致。浏览器脚本按工作区当前版本运行，测试截图使用隔离临时目录。

## 4. 结果的边界

两张处理过的图使用有损 WebP，透明通道与缩放后相同。测试只统计本地响应体，未计站外字体、HTTP 头及线上压缩。不限速时 load 波动明显。模拟 4 Mbps 下行、40 ms 延迟时，手机 @2x 的 load 中位数从 1181 ms 降到 818 ms。额外静态验证有两项环境限制，浅克隆缺两个历史提交，发布工作流的 CRLF 使 LF 字面匹配失败。只验历史元数据和内存中规范换行的复核都通过。

## 5. 合并时留意

首页 HTML 与两份图片应一起带上，尤其别漏掉未跟踪的 `assets/lumine-561.webp`。以后如调整主图 CSS 尺寸，同步检查 head 的 imagesizes 和 img 的 sizes。开工前已有的 `assets/site.css`、`assets/site-enhancements.js`、`tests/layout-rhythm-browser.cjs`、`PROGRESS-homepage.md` 都保留。其间出现的 PCM26 和相关测试改动归另一条工作线。

HANDOFF_READY
