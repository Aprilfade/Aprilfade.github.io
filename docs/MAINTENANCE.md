# 怎么更新站点

在仓库根目录用 Node.js 22 运行下面的命令，无需安装依赖。只想确认当前文件是否同步时，直接运行第 3 步。

1. 修改页面或源数据。需要发布更新志时，手工维护 `changelog/index.html`，核对 `CHANGELOG.md`、对应的发布说明或项目进度记录。增删条目时同步维护 `changelog/check.cjs` 里的条目清单和核对项。
2. 运行 `node scripts/build-site.cjs`。它依次执行下表中的步骤。查看生成文件的差异，特别留意新增、删除和改名的页面。
3. 运行 `node scripts/build-site.cjs --check`。退出码为 0 表示全部通过。这个命令只读，适合在发布前复查。

| 顺序 | 现有入口 | 默认操作 | `--check` 的行为 |
| --- | --- | --- | --- |
| 1 | `scripts/build-news.cjs`、`changelog/check.cjs` | 先更新首页最新动态，再核对更新志条目、来源、首页入口和链接 | 只读比对首页动态并校验更新志 |
| 2 | `scripts/build-site-guide.cjs` | 更新 `sitemap.html` 和 `404.html` 的 `site-guide` 标记区 | 调用原脚本的 `--check` |
| 3 | `scripts/build-sitemap.cjs` | 扫描页面并写入 `sitemap.xml` | 在内存里生成 XML 并与文件比对 |
| 4 | `scripts/build-search-index.cjs` | 扫描页面和数据并写入 `search-index.json` | 在内存里生成 JSON 并与文件比对 |
| 5 | `scripts/build-feeds.cjs` | 从更新志、发布页和作品图鉴生成全站 `feed.xml`，同时维护 `changelog/feed.xml`、`releases/feed.xml` | 在第 1 步前只读核对三份 RSS |

单独更新首页用 `node scripts/build-news.cjs`，只读检查用 `node scripts/build-news.cjs --check`。保留 `index.html` 里 `site-news:start` 和 `site-news:end` 两个注释。列表合并 `changelog/index.html` 和 `releases/index.html` 的条目，取有明确日期的最近 5 条。发布记录也可以使用 `pcm26/phases/index.html` 所载同产品同版本的发布包日期。同日先列更新志，各自保持原顺序。无日期的条目跳过，日期无效或可用条目不足 5 条时停止并报错。运行 `node tests/build-news.cjs` 可复测排序、重复构建和过期检测。

单独生成或检查订阅可运行 `node scripts/build-feeds.cjs` 或 `node scripts/build-feeds.cjs --check`。全站 RSS 优先采用条目日期或同版本发布包日期。未注明时使用站点地图中的页面更新日，并在摘要说明。地图缺少该页时按页面文件的 UTC 修改日期处理。首次构建缺少 RSS 时，会在更新志检查链接前先生成，再随第 5 步更新日期。

导览先更新，后两步才能读到最新页面。请保留导览生成区两端的注释。XML 和 JSON 比对时兼容 LF、CRLF 换行。`sitemap.xml` 的 `lastmod` 取自页面文件的 UTC 修改日期，重新检出后可能只有日期变化。

脚本会在开始前检查入口是否齐全。只有在 RSS 脚本和全部订阅文件都不存在的旧版站点上，才会跳过首页动态和第 5 步。遇到错误会停止并返回非零退出码，已完成的写入会保留。缺脚本时按报错路径恢复文件，更新志核对失败时检查条目和来源，生成物过期或缺失时重跑第 2、3 步。导览的两个 HTML 模板需要事先存在。

维护入口本身的回归测试用 `node tests/build-site.cjs` 运行。它用临时副本验证缺脚本时的报错，再检查当前站点能否只读通过。
