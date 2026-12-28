# Cloudflare Worker（nsf-grants-preview）部署与域名准备

核对日期：2026-12-28。以下状态是用仓库代码、Cloudflare API 和线上 Worker 实测得到的。

## 1. 本地文件和线上 Worker 是否一致

**一致。** 用 `fromtotw/NSF_GrantTrack_2025` 的 `MAIN`（提交 `09ae307`）在本机构建，和线上 `https://nsf-grants-preview.112299a.workers.dev/` 对比：

| 文件 | 本地构建 | 线上 Worker | 结果 |
| --- | --- | --- | --- |
| 前端 JS | `dist/public/assets/index-BZEX9TSJ.js`（613,134 字节，SHA-256 `1fee97e3f7792cef…`） | `/assets/index-BZEX9TSJ.js` | 逐字节相同 |
| 前端 CSS | `dist/public/assets/index-DHaFJ7sq.css`（85,845 字节，SHA-256 `11b4dbf153f58171…`） | `/assets/index-DHaFJ7sq.css` | 逐字节相同 |
| Worker 脚本 | `dist/cloudflare/worker.mjs`（104,142 字节，SHA-256 `261a0271a32040d6…`） | 版本 11（2026-12-22 21:26 UTC 部署） | 逐字节相同 |

所以不需要“合并文件”：GitHub `MAIN` 的前端和 Worker 脚本就是线上 Worker 正在跑的那份。线上 Replit 站（`grant-track.replit.app`）用的是另一次构建（`index-Cm66Ldp4.js`），它只作为登录 / 账户 / 支付 / 邮件的回退后端，和 Worker 的静态预览不是同一份。

### 本次为了在本机可构建做的小改动（不影响线上行为）

- `package-lock.json`：74 个依赖的 `resolved` 地址原来指向 Replit 内网镜像 `http://package-firewall.replit.internal/npm/`，本机装不上，改成 `https://registry.npmjs.org/`。不改依赖版本。
- `package.json`：`build:cloudflare` 改成 `node scripts/build-cloudflare.mjs`（原脚本的单引号在 Windows cmd 下会被拆坏；esbuild 参数和原来完全一样，产物和线上逐字节相同）；新增 `deploy:cloudflare`。
- `server/middleware/auth.ts`、`server/replitAuth.ts`、`server/routes/notification-subscriptions.ts`：只改 TypeScript 类型（`Express.User` 的声明合并冲突、`req.user` 判空），不改运行时逻辑。原来 `npm run check` 报 15 个类型错误，现在通过。
- 新增 `wrangler.toml`：按 Cloudflare API 读到的线上配置写的（见下）。没有改任何线上资源。

## 2. Worker 的绑定和 API（已“绑定好”，无需再改）

`wrangler.toml` 和线上核对一致：

| 项目 | 值 |
| --- | --- |
| Worker 名称 | `nsf-grants-preview` |
| 地址 | `https://nsf-grants-preview.112299a.workers.dev/`（`workers_dev` 开，`preview_urls` 关） |
| 入口 | `dist/cloudflare/worker.mjs`（`cloudflare/worker.mjs` 打包） |
| 静态资源 | `ASSETS` ← `dist/public`；`html_handling = "none"`、`not_found_handling = "single-page-application"`、`run_worker_first = true` |
| 数据库 API 绑定 | `HYPERDRIVE` → `bbf3bb10fdee4626a5d3f5863463d066`（`nsf-grants-neon-writer`，Neon `neondb`，角色 `cf_worker_grants_writer`） |
| 兼容 | `compatibility_date = "2026-12-12"`，`nodejs_compat` |
| 定时任务 | `0 4 * * *`（每天 04:00 UTC，`refresh.mjs` 刷新公开资助数据，有 72 小时门槛） |
| 自定义域名 | **还没有**（`workers/domains` 里没有 `nsf-grants-preview` 的条目） |

Worker API 的实际分工（2026-12-28 对线上实测）：

| 路径 | 行为 | 实测 |
| --- | --- | --- |
| `/api/grants`、`/api/grants/export`、`/api/stats`、`/api/stats/current-month`、`/api/categories`、`/api/fund-programs` | GET，经 `HYPERDRIVE` 查 Neon | 200，返回真实数据（如 `totalGrants: 38523`） |
| `/api/payments/plans` | GET，代理到 Replit 站 | 200 |
| `/api/login`、`/api/logout`、`/auth`、`/profile`、`/grant-alerts`、`/agent`、`/nmin_123` | 302 跳回 `https://grant-track.replit.app` | 302 |
| 其他 `/api/*`（刷新、订阅、管理等写操作） | 401 `This preview keeps account actions on the current NSF Grants Tracker site.` | 401 |
| 其他路径 | 由 `ASSETS` 返回 SPA（`index.html`） | 正常 |

**边界（来自 `FULL_REDEPLOY_HANDOFF.md`）**：Worker 只是静态站点 + 公开资助 GET API + 每日刷新；登录、账户、订阅、邮件、AI、支付仍由 Replit 上的 Express 后端处理。要让新域名承载完整功能，需要另选能跑 Express 的后端，或单独改造 Worker 后端；只绑域名不会把这些功能搬过来。

## 3. 命令

```bash
npm ci                        # 本机已可用（lock 里的内网镜像地址已改）
npm run check                 # tsc，通过
npm run build                 # Vite 前端 → dist/public + Express 服务端 → dist/index.js
npm run build:cloudflare      # → dist/cloudflare/worker.mjs（与线上 104,142 字节那份相同）
npx wrangler deploy --dry-run # 只验证打包和绑定，不上传
npm run deploy:cloudflare     # 会真的上传 Worker（上线动作，先得到业主同意）
```

`deploy:cloudflare` 用 `npx wrangler@4.177.0`，不需要全局安装。部署需要登录有 `nsf-grants-preview` 的 Cloudflare 账号（本机 wrangler 登录的是 `112299a@gmail.com` 账号，Workers 权限正常）。`HYPERDRIVE` 只写在 `wrangler.toml` 的 id 里；数据库密码在 Hyperdrive / Neon，不在仓库或 Worker 变量里，**不要**往 Worker 加 `DATABASE_URL` 或其他密钥。

本机 dry-run 结果：识别 4 个静态文件、绑定 `HYPERDRIVE (bbf3bb10fdee4626a5d3f5863463d066)` 与 `ASSETS`，退出码 0。

## 4. 域名重新绑定：现在卡在哪、怎么绑

**还没法直接绑，因为目标域名还没确定，也没在 Cloudflare 账号里。** 2026-12-28 核实：

- 这个 Cloudflare 账号的 22 个 zone 里没有任何 NSF / GrantTrack 域名。
- 代码里发件地址用到的 `nsftracker.app` 目前 RDAP 查不到（未注册或未配置 DNS），`nsftracker.com/.org/.ai`、`granttrack.app` 也查不到。
- Worker 上没有任何 custom domain / route。

### 确定域名后的步骤（按 `FULL_REDEPLOY_HANDOFF.md`，域名未确认前不改 DNS）

1. **确认域名**：业主给出确切域名；如果还没注册，在 Cloudflare Registrar 或其他注册商买下并把域名接入这个 Cloudflare 账号（该账号现有域名的 NS 是 `april.ns.cloudflare.com` / `jerry.ns.cloudflare.com`；新域名接入时用 Cloudflare 分配的 NS）。
2. **只要预览域名指向 Worker**（最小改动）：
   - 在 `wrangler.toml` 取消注释并填入目标域名：
     ```toml
     routes = [
       { pattern = "example.com", custom_domain = true },
       { pattern = "www.example.com", custom_domain = true },
     ]
     ```
   - 等账号里出现该 zone 后运行 `npm run deploy:cloudflare`；Cloudflare 会自动建 DNS 记录和证书。
   - Worker API 与页面同域：`https://<域名>/api/...` 直接走 Worker；公开资助接口继续用 Neon（`HYPERDRIVE`）。
3. **同时改这些地方**（如果要换掉旧站）：
   - `cloudflare/worker.mjs` 里的 `REPLIT_ORIGIN`（当前 `https://grant-track.replit.app`）：登录 / 账户 / `payments/plans` 代理 / 重定向都以它为准。
   - Replit OIDC 的 allowed domains / redirect URI（`/api/callback`）、`REPLIT_DOMAINS`、`BASE_URL`、`FRONTEND_URL`；Square 的 return URL / webhook；发件域 `nsftracker.app`（如果用它）的 SPF / DKIM / DMARC。
   - 若要把登录、支付、邮件、AI 都搬离 Replit：先选能跑 Express 的后端（Worker 目前不是完整后端），这些不在“绑域名”一步里。
4. **绑定后验收**（来自交接文档）：`/`、`/pricing`、静态资源、`/api/stats`、`/api/grants` 与导出正常；`/auth` 等按预期跳转或登录；非公开 API 仍拒绝；SSL 正常；旧站保留到确认没问题再切。
5. **回退**：保留旧 Replit 站和 DNS 旧值；出问题就把域名 route 从 Worker 撤下 / 指回旧站。

需要业主提供：**目标域名**，以及是否要在本次就把注册 / DNS 切换做掉（当前没有改任何 DNS 或域名绑定）。
