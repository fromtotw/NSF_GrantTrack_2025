# GrantTrack · NSF 科研资助追踪

GrantTrack 从美国国家科学基金会（NSF）获取资助项目，支持按关键词、机构、资助计划和日期检索，查看金额统计，并按用户偏好进行项目匹配和邮件提醒。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `client/` | React、TypeScript、Vite 和 Tailwind CSS 前端 |
| `server/index.ts`、`server/routes/`、`server/routes.ts` | Express 服务入口、登录、资助查询、订阅及支付接口 |
| `server/services/` | NSF 接口、数据库查询、AI 匹配和邮件通知 |
| `shared/schema.ts` | PostgreSQL 表、索引与共享类型 |
| `drizzle.config.ts` | Drizzle 数据库配置 |
| `scripts/refresh.ts` | 独立运行一次增量更新，完成后退出 |
| `scripts/importGrants.ts` | 从旧版 `data/monthly_grants/*.json` 导入历史数据 |

## 在新环境运行

Replit 到本机、Antigravity 的迁移方式及本地安装步骤，见 [本机迁移与安装说明](./LOCAL_SETUP_AND_MIGRATION.md)。
从 GitHub 重新部署整套网站、Cloudflare、域名、邮件、AI 与支付服务，见 [全量重新部署交接](./FULL_REDEPLOY_HANDOFF.md)。

使用 Node.js 20、npm 和兼容 `@neondatabase/serverless` WebSocket 驱动的 PostgreSQL 服务。普通本地 PostgreSQL 实例需要兼容的代理或更换驱动。

1. 在项目根目录运行 `npm ci`，使用锁文件安装依赖。
2. 在运行环境中注入下表变量。不要把密钥写进源码或提交到 Git。不要假设启动命令会自动读取 `.env`。
3. 确认 `DATABASE_URL` 指向**空的开发数据库**，再执行以下命令：

```bash
npm run db:push
npx tsx scripts/refresh.ts
npm run dev
```

第一次刷新只获取最近 7 天的记录。需要恢复历史记录时，先按备份说明导入数据，再运行刷新命令。默认端口为 `5000`，可用 `PORT` 修改。

### 环境变量

| 功能 | 变量与说明 |
| --- | --- |
| 数据库 | `DATABASE_URL`，网站和刷新脚本必须指向同一目标库 |
| 会话 | `SESSION_SECRET`，生产环境至少 32 个字符，使用随机生成的独立密钥 |
| 网站和登录 | `BASE_URL`、`FRONTEND_URL`；Google 登录使用 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`；Replit 登录依赖 `REPLIT_DOMAINS`、`REPL_ID` |
| AI 服务 | `OPENAI_API_KEY`、`GEMINI_API_KEY`；部分客户端会在模块加载时初始化，请在启动前配置 |
| 邮件 | 按使用的服务配置 `RESEND_API_KEY`、`SENDGRID_API_KEY` 或 SMTP 参数 |
| 支付 | Stripe 使用 `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`；Square 使用 `SQUARE_ACCESS_TOKEN`、`SQUARE_APPLICATION_ID`、`SQUARE_LOCATION_ID` 和 Webhook 签名配置。开发时使用测试环境 |

## 构建与验证

```bash
npm run check   # TypeScript 类型检查
npm run build   # 构建前端及服务端
npm run start   # 运行构建后的应用
```

启动后，查看 `/api/stats` 的 `totalGrants` 和 `lastUpdated`，再访问 `/api/grants?sortBy=date&pageSize=3` 检查最新项目。若恢复后数量不符，先核对目标数据库及备份时间，不要直接覆盖已有数据。

## Cloudflare Worker（nsf-grants-preview）

`wrangler.toml` 记录了线上 Worker 的配置：静态资源 `ASSETS`、Neon 的 `HYPERDRIVE` 绑定、每日刷新 cron，以及自定义域名 `https://grant.sequencingmaster.com/`（Workers Custom Domain）。2026-12-28 核对：本仓库 `MAIN` 构建出的前端和 Worker 脚本与线上 `https://nsf-grants-preview.112299a.workers.dev/` 逐字节一致，公开资助 API 已经由这个 Worker 提供；`sequencingmaster.com` 的 DNS 也已迁到 Cloudflare。

```bash
npm run build:cloudflare      # 生成 dist/cloudflare/worker.mjs（先跑 npm run build 生成 dist/public）
npm run deploy:cloudflare     # 重新部署 Worker（上线动作，需要 Cloudflare 登录和业主同意）
```

Worker 只做静态页面和公开资助 GET API；登录、账户、支付、邮件、AI 仍走 Replit 后端。域名绑定现状、准备步骤和限制见 [CLOUDFLARE_WORKER.md](./CLOUDFLARE_WORKER.md)。

## 数据更新与恢复边界

- `grants` 保存资助项目，`app_meta` 中的 `grantsLastUpdated` 记录刷新时间。网站不再依赖旧版 CSV 或 JSON 文件查询项目。
- `npx tsx scripts/refresh.ts` 根据上次更新时间扩大回溯范围，并预留两天重叠期。重复的项目 ID 会跳过。该命令不能重建完整历史库。
- 网站启动时会检查数据时效，进程持续运行时每三天触发刷新。进程休眠或停止时，不能依靠这个定时器保证准时更新。
- `npm run db:push` 只同步表结构，不恢复表内数据。不要在有重要数据的数据库上直接尝试恢复。先在隔离环境核对记录数、日期范围和接口响应。
- 用户资料、登录会话、订阅、通知和支付事件属于敏感数据。不要将这些表的明文导出、Cookie、数据库连接串或私钥提交到 GitHub。恢复演练时关闭真实邮件和支付服务。
