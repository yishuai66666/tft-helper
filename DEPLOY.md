# 静态页部署指南（支持手机端直连 & 主屏幕 PWA）

本项目是纯前端静态站点（Vite + React + TypeScript），已配置相对路径 `base: './'` 与 PWA `manifest.json`，构建后的产物位于 `dist/` 目录，可一键部署到任意静态托管平台。

---

## 方案对比

| 方案 | 是否免费 / 开源 | 国内手机直连体验 | 自动更新版本排行 | 推荐指数 |
| --- | --- | --- | --- | --- |
| **Cloudflare Pages** | 免费额度极高 | 较快、稳定、无限流量 | 连接 GitHub 后自动构建 | ★★★★★（推荐） |
| **GitHub Pages** | 免费 | 部分网络较慢/不稳定 | 内置定时 Action 每日同步 | ★★★★☆ |
| **腾讯云 EdgeOne Pages / 阿里云 ESA Pages** | 有免费个人版 | 国内直连极快、免备案可用 | 连接仓库自动部署 | ★★★★★（国内首选） |
| **开源 CLI / 自建（`gh-pages` / Surge / Coolify / Dokploy）** | 开源工具 | 取决于所选服务器节点 | 配合 Cron / CI | ★★★☆☆ |

---

## 方式一：Cloudflare Pages（推荐）

1. 将本仓库推送到 GitHub。
2. 登录 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
3. 构建配置填写：
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 点击部署；或本地命令行直接部署：
   ```bash
   npm run build
   npx wrangler pages deploy dist --project-name=tft-s19-helper
   ```

---

## 方式二：GitHub Pages（已内置自动工作流）

本仓库已包含 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)，推送代码即可自动构建，且每天北京时间 **06:00** 会自动执行 `npm run sync-data` 拉取最新 MetaTFT 阵容/羁绊强弱数据并重新发布。

1. 在本地初始化并推送到 GitHub `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "feat: static deploy, mobile UI, meta rankings & 2C2T core planner"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin main
   ```
2. 打开 GitHub 仓库 → **Settings** → **Pages** → **Source** 选择 **GitHub Actions**。
3. 等待 Actions 完成后，手机访问 `https://<你的用户名>.github.io/<你的仓库名>/`。

---

## 方式三：腾讯云 EdgeOne Pages / 阿里云 ESA Pages（国内免梯直连）

1. 本地运行 `npm run build` 生成 `dist/`（或绑定 Git 仓库）。
2. 在 **腾讯云 EdgeOne Pages** 或 **阿里云 ESA Pages** 创建项目，上传 `dist/` 目录或填写：
   - 构建命令：`npm run build`
   - 输出目录：`dist`
3. 绑定默认分配的 HTTPS 域名，国内手机 4G/5G 即可秒开。

---

## 方式四：开源 CLI / 自建 PaaS

- **gh-pages（开源）**：`npx gh-pages -d dist`
- **Surge（开源）**：`npm run build && npx surge dist`
- **自建 VPS（Coolify / Dokploy / Nginx）**：将 `dist/` 挂载到 Nginx 静态目录即可，推荐搭配香港/内地云节点。

---

## 手机端「添加到主屏幕」（类原生 App 体验）

部署完成后，用手机打开网址：
- **iOS (Safari)**：点击底部分享按钮 → **添加到主屏幕** → 添加。
- **Android (Chrome / Edge / 夸克)**：点击右上角菜单 → **安装应用 / 添加到主屏幕**。

启动后将以无浏览器地址栏的独立窗口运行（深色主题 + 图标已配置）。
