# 个人主页 / 导航页

一个纯静态的个人主页，单文件、零依赖、无构建步骤，可直接部署到 GitHub Pages。

## 文件

```
index.html     整个网站（HTML + CSS + JS 全在这一个文件里）
README.md      本说明
```

## 本地预览

直接双击 `index.html` 用浏览器打开即可，不需要服务器。

## 修改内容

用任意文本编辑器（记事本、VS Code 都行）打开 `index.html`，
找到 `<script>` 里的 **`const CONFIG = { ... }`** 这一段，只改这里就够了：

```js
const CONFIG = {
  name:   "你的昵称",
  avatar: "",                          // 头像图片地址，留空则用昵称首字母
  bio:    "一句话简介",
  tags:   ["标签一", "标签二"],         // 标签，可增删
  socials: [                            // 顶部按钮
    { icon: "📺", name: "Bilibili", url: "https://space.bilibili.com/你的UID" },
  ],
  groups: [                             // 导航分组，可增删组
    {
      title: "常用",
      items: [
        { icon: "🎬", name: "标题", desc: "小字说明", url: "https://..." },
      ]
    }
  ],
  footerLeft:  "© 2026 你的昵称",
  footerRight: "GitHub"
};
```

改完保存，刷新浏览器就能看到效果。

### 头像

- **用图片**：`avatar: "./avatar.png"`，把图片和 `index.html` 放同一目录
- **用网络图**：`avatar: "https://你的图床地址.jpg"`
- **不填**：自动用昵称第一个字 + 渐变背景

## 部署到 GitHub Pages

### 第 1 步：把文件放进仓库

把 `index.html` 放到仓库根目录，然后提交推送：

```bash
git add index.html
git commit -m "add homepage"
git push
```

### 第 2 步：开启 Pages

1. 打开仓库页面 → **Settings**
2. 左侧菜单 → **Pages**
3. **Source** 选 `Deploy from a branch`
4. **Branch** 选 `main`（或你的默认分支），目录选 `/ (root)`
5. 点 **Save**

### 第 3 步：等待并访问

等 1–2 分钟，页面顶部会显示访问地址：

```
https://<你的用户名>.github.io/<仓库名>/
```

> 如果仓库名刚好是 `<你的用户名>.github.io`，那么地址就是 `https://<你的用户名>.github.io/`，不带路径。

## 可选的优化

### 自定义域名

1. 在仓库根目录新建文件 `CNAME`，内容只有一行你的域名（如 `home.example.com`）
2. 到域名服务商添加 CNAME 记录，指向 `<你的用户名>.github.io`
3. 在仓库 Settings → Pages → Custom domain 填入域名并保存，勾选 HTTPS

### 换配色

`index.html` 顶部 `<style>` 里的 `:root` 定义了全部颜色：

```css
--bg:       #0b0d12;   /* 背景 */
--text:     #e8ecf4;   /* 正文 */
--text-dim: #98a2b8;   /* 次要文字 */
--accent:   #6ea8ff;   /* 主色（光斑、hover 边框） */
--accent-2: #a37bff;   /* 辅色 */
```

改这两个 accent 就能换掉整体色调。

### 加图标

现在用的是 emoji（📺 🎬 🔧），任何系统都能显示、不用加载额外字体。
如果想用专业图标，可以换成 SVG 或引入图标库（会增加外部依赖，加载稍慢）。

## 注意事项

- **所有链接默认新标签页打开**（`target="_blank"` 已在代码里）
- **完全响应式**，手机、平板、桌面都适配
- **无外部依赖**，不加载任何 CDN 资源，国内访问也很快
- **深色主题**，跟随系统字体渲染，不需要额外字体文件
