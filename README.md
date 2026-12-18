# Cloudflare Worker Monitor

📊 一个轻量、现代化的 Cloudflare Worker 用量监控面板。支持按小时聚合请求数、分 Worker 用量明细、可选 Zone 流量统计，由 GitHub Actions 自动驱动并部署至 GitHub Pages。

![License](https://img.shields.io/github/license/Squarelan/cf-workers-usage)
![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/Squarelan/cf-workers-usage/update-stats.yml?label=Update%20Stats)

## ✨ 核心特性

- 📈 **按小时精准聚合** — 使用 Cloudflare GraphQL `datetimeHour` 维度与参数化变量查询，大幅压缩 `data.json` 体积并避免 `limit: 10000` 截断。
- 🧩 **分 Worker 明细与筛选** — 零额外 API 成本，支持按单个 Worker 筛选曲线与统计卡片，并提供占比/错误率排行榜。
- 📊 **准确的时间桶与补零** — `24h` 严格按本地时区连续 24 小时补零（无跨年排序 Bug），`7d`/`30d` 严格按连续 UTC 日补零，准确区分每小时均/日均请求。
- 📡 **可选流量双轴展示** — 配置 `CF_ZONE_ID` 后自动展示 Zone 流量与双 Y 轴图表，并增量保留 35 天历史流量；未配置时自动隐藏空白流量轴，界面保持清爽。
- 🌍 **中/英双语持久化** — 自动识别浏览器语言并记住手动切换偏好。
- 🌓 **防闪烁主题切换** — 默认跟随系统深浅色，手动覆盖与系统一致时自动回归系统跟随。
- ⚡ **零第三方运行依赖 & 瘦身部署** — 后端直接使用 Node.js 22 原生 `fetch`，工作流使用 `force_orphan: true` 防止 `gh-pages` 提交历史膨胀。

## 🖼️ 在线预览

- [cfw-usage.sqdev.dpdns.org](https://cfw-usage.sqdev.dpdns.org)

## 🚀 快速开始

### 1. Fork 本仓库

点击右上角的 **Fork** 按钮将仓库复制到你的账户下。

### 2. 获取 Cloudflare 凭据

1. **Account ID**：在 Cloudflare Dashboard 首页右下角获取。
2. **Zone ID**（可选）：进入域名概览页右侧边栏获取，用于抓取 Zone 流量数据。
3. **API Token**：在 [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens) 创建 Custom Token，配置以下只读权限：
   - **Account** → **Account Analytics** → **Read**（必填，用于获取 Worker 请求数）
   - **Zone** → **Analytics** → **Read**（可选，配置 `CF_ZONE_ID` 时需要）

### 3. 配置 GitHub Secrets

在仓库 **Settings** → **Secrets and variables** → **Actions** 添加：

| Secret 名称 | 必填 | 说明 |
|-------------|------|------|
| `CF_ACCOUNT_ID` | ✅ | Cloudflare 账户 ID |
| `CF_API_TOKEN` | ✅ | 只读 API Token |
| `CF_ZONE_ID` | ❌ | 域名 Zone ID（未配置时自动隐藏流量卡片与右轴） |

### 4. 启用 GitHub Pages 并初始化

1. 进入 **Actions** → **Update Worker Stats** → 点击 **Run workflow** 手动触发首次构建。
2. 进入 **Settings** → **Pages**，将 Source 设置为 `gh-pages` 分支并保存。

## 🔧 高级配置

### 修改每日额度

默认基于 Cloudflare Free 计划的 100,000 次请求/天。如需调整，请编辑 `public/app.js` 顶部的 `DAILY_LIMIT`：

```javascript
const DAILY_LIMIT = 100000;
```

### 自定义域名

在 `.github/workflows/update-stats.yml` 中修改 `cname` 字段：

```yaml
- name: Deploy to GitHub Pages
  uses: peaceiris/actions-gh-pages@v4
  with:
    github_token: ${{ secrets.GITHUB_TOKEN }}
    publish_dir: ./public
    force_orphan: true
    cname: your-custom-domain.com
```

## 📝 技术栈

- **前端**：HTML + CSS + Vanilla JS + [ECharts 5.6](https://echarts.apache.org/)
- **采集脚本**：Node.js 22 原生 `fetch`（零 npm 运行依赖）
- **CI/CD & 托管**：GitHub Actions + GitHub Pages

## 📜 许可证

MIT License
