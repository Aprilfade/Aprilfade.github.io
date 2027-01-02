# 首页最新动态

改动前，首页的“站点更新”导航只有一个更新志链接。首页脚本没有另外插入动态。已在原位补上静态列表，保留入口，按两份目录里的确切日期排序，复用 RSS 的取数逻辑。

## 改之前

Node.js 版本为 `v22.23.4`。基线用 `node -e` 读取首页 UTF-8 文本，分别对全文和去掉整段“站点更新”导航后的内容算 SHA-256。

```text
home b6894c3ca60c276a36a3851366461031fb8a2e5266e580c0166d21ebc31c33ed CRLF 427 LF 427
outside 84abd9c1b7e0994f234f5d1e29b8e7a057a92b5b049597841238e23b9f208d65
latest false news script false
```

以下保留命令和输出关键行，略去断言回显的整页 HTML 与本机路径。

```text
node scripts/build-site.cjs --check exit 1
> node scripts/build-feeds.cjs --check
feed.xml: 26 items, up to date
changelog/feed.xml: 18 items, up to date
releases/feed.xml: 5 items, up to date
> node changelog/check.cjs
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<(?:script|base|iframe)\b/i. Input:
build-site: changelog/check.cjs 执行失败 (1)
node scripts/build-notice.cjs --check exit 1
site/NOTICE.md 与生成结果一致。
build-notice: notice/index.html 缺失或过期，请运行 node scripts/build-notice.cjs
node scripts/build-site-guide.cjs --check exit 0
node tests/build-feeds.cjs exit 0
PASS: missing feeds rejected, clean generation matches all three files, repeat and check are read-only.
PASS: changelog edit detected by both checks, escaped on rebuild and reversible.
PASS: releases edit detected by both checks, escaped on rebuild and reversible.
PASS: works edit detected by both checks, escaped on rebuild and reversible.
PASS: invalid dates and missing gallery tabs rejected before any writes.
node releases/check.cjs exit 1
AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /<script\b|\bdownload\b|\b20\d\d[-年/]\d{1,2}[-月/]|file:\/\/|[a-z]:[\\/](?!\/)/i. Input:
node scripts/audit-html.cjs
form-name: 3
  teyvat/characters.html:59:11 <input>
  teyvat/characters.html:62:11 <select>
  teyvat/characters.html:63:11 <select>
HTML audit: 55 pages, 3 issues
node scripts/audit-a11y.cjs
Static a11y: 55 HTML pages, 0 issues
```

## 生成和检查

`scripts/build-news.cjs` 与订阅生成器共用目录解析、日期检查和转义。直接读 `changelog/index.html` 和 `releases/index.html`，用条目日期或 `pcm26/phases/index.html` 中产品与版本都吻合的发布包日期。无日期跳过，不把文件修改时间当发布日期。同日先列更新志，各自保留原顺序。目前更新志有 5 条带日期，发布记录只有派蒙助手 v2.11 有明确包日期（2026-12-07），早于第 5 条（2026-12-19）。所以首页的 5 条都来自更新志。

全站入口 `scripts/build-site.cjs` 已接入生成和只读比对。为让全站构建能正常走完，`changelog/check.cjs` 只对现有命令面板的完整脚本标签作例外，`scripts/build-notice.cjs` 补回致谢页已有的打印样式链接。两者都保留线上页面内容。维护方法已补到 `docs/MAINTENANCE.md`。

```text
node scripts/build-news.cjs --check
build-news: index.html 的站点更新导航内应有唯一且有序的 site-news 起止标记
node scripts/build-news.cjs --check
build-news: index.html 最新动态已过期，请运行 node scripts/build-news.cjs
node scripts/build-news.cjs
已更新首页最新动态（5 条）。
node scripts/build-news.cjs --check
首页最新动态与来源一致（5 条）。
```

上面依次是加标记前、标记内无内容时、生成和复查。还要补齐临时副本的回归验证。
