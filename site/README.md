# Token Monitor Website

这是一个独立的静态官网目录，使用原生 HTML、CSS 和 JavaScript，不依赖前端框架或构建步骤。

## 本地预览

在项目根目录运行：

```powershell
python -m http.server 4173 --directory site
```

然后打开 `http://127.0.0.1:4173/`。

也可以直接打开 `site/index.html`；直接打开时所有演示界面和交互仍可用，下载配置也不会向后端发起请求。

## 发布配置

编辑 `site/release.js`：

- `version`：版本号
- `fileName`：安装包文件名
- `fileSize`：文件字节数
- `releaseDate`：发布日期，格式为 `YYYY-MM-DD`
- `downloadUrl`：GitHub Releases 安装包直链
- `repositoryUrl`：GitHub 仓库地址
- `feedbackUrl`：反馈入口
- `sha256`：安装包 SHA-256

`downloadUrl` 留空时，页面会展示版本信息，并明确提示发布地址尚未绑定，不会跳转到无效链接。

## 当前演示素材

首页中的应用主面板、悬浮窗、热力图和连接设置均由 HTML/CSS 绘制，使用固定虚构数据，不读取 Token Monitor 的本地账户或当前 Electron 用户数据。
