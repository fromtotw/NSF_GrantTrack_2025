# GrantTrack 项目交接（Gemini CLI）

本文根据当前源码、`README.md`、包脚本和可见 Git 历史整理，供后续开发使用。只描述已核对的代码行为；部署账户、数据库分支、环境变量实际值、计划任务是否已启用等运行信息，必须由项目维护者在对应控制台确认。

## 先读什么

1. 先读本文和 `README.md`，再按需要查看对应代码。
2. **`replit.md` 含有过时架构说明**：它仍把资助数据写成文件存储、称数据库未使用并称无认证；这些说法与当前代码冲突。请以当前代码和 `README.md` 为准，不要把旧文中的功能清单或数据量当作现状。
3. 不要读取、打印、提交或粘贴 `.env`、`cookies.txt`、浏览器 Cookie、令牌、数据库连接串、私钥或任何密钥值。检查文件名和变量名即可。
4. 改动前确认当前工作分支、Git 状态及用户要求；不要擅自改部署、数据库数据、认证方式或支付配置。

## 架构与数据流

- **前端**：`client/` 下是 React 18、TypeScript、Vite 单页应用，使用 Wouter 路由、TanStack Query、Tailwind CSS 和 Radix UI。`client/src/lib/api.ts`、`queryClient.ts` 封装同源 `/api/...` 请求。
- **服务端**：`server/index.ts` 启动 Express；`server/routes.ts` 注册路由。开发时由 Vite 提供前端；生产时由 Express 提供构建后的静态文件。默认监听 `0.0.0.0:5000`，可用 `PORT` 改端口。
- **共享定义**：`shared/schema.ts` 定义 Drizzle PostgreSQL 表、Zod 校验和共享类型。`drizzle.config.ts` 从 `DATABASE_URL` 读取目标库。
- **资助数据**：NSF Awards API → `NSFApiService` → `server/services/grantStore.ts` → PostgreSQL `grants` 表。应用查询、筛选、统计、导出及 `app_meta.grantsLastUpdated` 均由数据库提供。按主键 ID 忽略重复插入。`data/` 和 `FileManager` 仍在仓库中，但不再是网站资助查询的权威来源。
- **刷新**：`scripts/refresh.ts` 是一次性刷新入口；读取最近更新时间，至少回溯 7 天并留 2 天重叠，然后写入同一个主数据库并退出。应用本身也会启动时检查数据时效，并设置三天间隔的进程内定时刷新。进程休眠或停止时，进程内计时器不能保证执行；是否另有计划部署需由维护者确认。
- **通知与 AI**：通知订阅保存在 PostgreSQL；通知调度器通过 NSF、Gemini 和邮件服务处理订阅。旧版 Agent 配置当前写在 `data/agent-config.json`，不是数据库表。
- **支付**：当前挂载的 `server/routes/payments.ts` 调用 Square 服务；代码库仍含 Stripe 服务和 Stripe 环境变量，不能据此推断它是当前 `/api/payments` 路由实际使用的支付实现。

### PostgreSQL 表

表定义均见 `shared/schema.ts`：

| 表 | 用途 |
| --- | --- |
| `grants` | NSF 资助项目；资助数据的主来源 |
| `app_meta` | 键值元数据；`grantsLastUpdated` 为网站/主库刷新标记 |
| `users` | 用户资料、认证关联、管理员及订阅状态 |
| `sessions` | Replit Auth 的 Express/Passport 会话 |
| `user_keywords`、`user_agents` | 用户关键词与 Agent 配置关联 |
| `subscription_plans` | 订阅方案与价格信息 |
| `notification_subscriptions` | 用户通知订阅 |
| `user_sessions` | 旧认证服务使用的会话记录 |
| `notifications` | 通知发送记录 |
| `webhook_events` | Stripe 服务中的 webhook 幂等记录 |

数据库可能还含有源码未描述的对象；执行变更前先检查目标环境和备份。不要在含重要数据的库上直接试跑结构同步或导入脚本。

## 认证、接口与权限

应用默认登录流程是 Replit OIDC：`/api/login`、`/api/callback`、`/api/logout`，会话写入 `sessions` 表。`isAuthenticated` 校验登录状态及过期令牌，必要时尝试刷新。`requireAuth` 基于该 Replit 登录再加载数据库用户，`requireAdmin` 另外检查 `users.isAdmin`。

`/api/auth` 下还挂载了兼容/旧式认证路由（Google、Apple OAuth、`/me`、关键词等）；它和 Replit 登录并存。涉及身份、Cookie、用户 ID 或登录回调的改动，先查 `server/routes/auth.ts`、`server/replitAuth.ts`、`server/middleware/auth.ts` 及前端 `client/src/hooks/useAuth.ts`，不要假设这些流程是同一套会话。

以下是当前 Express 注册的主要 API。未注明时，GET 数据接口不要求登录；“已登录”指 Replit Auth 的 `isAuthenticated` / `requireAuth`。

| 方法 | 路径 | 访问边界与用途 |
| --- | --- | --- |
| `GET` | `/api/grants` | 公开检索资助记录；Zod 校验筛选项 |
| `GET` | `/api/grants/export` | 公开导出筛选结果为 CSV |
| `POST` | `/api/grants/refresh` | 已登录；手动触发近期刷新 |
| `POST` | `/api/grants/fetch-historical` | 已登录；启动历史数据抓取并立即返回 |
| `GET` | `/api/stats`、`/api/stats/current-month` | 公开统计 |
| `GET` | `/api/categories`、`/api/fund-programs` | 公开月份/项目筛选项 |
| `GET` | `/api/auth/user` | 已登录 Replit 用户信息 |
| `GET` | `/api/agent/config` | 已登录；Agent 配置 |
| `POST` | `/api/agent/config`、`/api/agent/test` | 已登录；保存/测试 Agent |
| `POST` | `/api/test-email` | 已登录；发送测试邮件 |
| `GET`、`POST` | `/api/notification-subscriptions` | 已登录；列出或创建当前用户订阅 |
| `GET`、`PUT`、`DELETE` | `/api/notification-subscriptions/:id` | 已登录，更新和删除会限定为当前用户自己的订阅 |
| `GET` | `/api/payments/plans` | 公开可用方案 |
| `POST` | `/api/payments/create-checkout-session` | 已登录；创建 Square 结账链接 |
| `GET` | `/api/payments/subscription` | 已登录；当前订阅状态 |
| `POST` | `/api/payments/webhook` | 支付服务回调；配置并核实 Square 签名验证 |
| `GET`、`POST` | `/api/nmin_123/users...`、`/api/nmin_123/stats` | 先通过登录，再要求管理员权限；管理用户、订阅和统计 |
| `GET`、`POST` 等 | `/api/auth/*` | 旧/兼容认证路由；准确方法和状态逻辑见 `server/routes/auth.ts` |

管理员 API 的前缀是源码中实际注册的 `/api/nmin_123`，不是旧文档中可能出现的通用 `/api/admin`。公开读取接口会返回公开资助数据；不要在 Cloudflare 预览中暴露用户、会话或管理接口。

## Cloudflare 预览边界

`cloudflare/worker.mjs` 和 `cloudflare/neon-api.mjs` 实现独立 Worker 预览：

- 静态资源通过 `env.ASSETS` 提供。
- Worker 可通过 `env.HYPERDRIVE.connectionString` 连接 PostgreSQL。`HYPERDRIVE` 是 Cloudflare binding，不是应写进浏览器代码的环境值。
- Worker 直接从 Neon 查询公开资助接口：`GET /api/grants`、`/api/grants/export`、`/api/stats`、`/api/stats/current-month`、`/api/categories`、`/api/fund-programs`。这些公开 API 的 Worker 路径拒绝非 GET 请求。
- 预览会把登录、账户相关页面重定向至 Replit 站点；账户 API 不通过 Worker 提供。只有 `/api/payments/plans` 作为 GET 代理到 Replit；其他未明确允许的 `/api/` 请求会被拒绝。
- Worker 定时处理 `cloudflare/refresh.mjs`，写入 `grants` 和 `app_meta` 刷新标记。其连接应使用经维护者核准的最小权限数据库角色，只能访问资助和元数据所需对象；不得给 Worker 用户、会话、订阅、通知或支付表的访问权。Replit 仍负责账户写入与邮件。
- 主站的 Replit 数据库连接、Neon 镜像写连接和 Cloudflare Hyperdrive 是不同的配置边界。不要把高权限连接放进 Worker。修改 Worker 构建时使用 `npm run build:cloudflare`；配置和绑定值由维护者在相应 Cloudflare 环境提供并核实。

## 环境变量与安全配置

以下仅为从代码中核实到的**变量名称**，不代表每个部署都已配置，也不表示所有功能均启用。通过 Replit Secrets/环境变量、Cloudflare Worker Secrets 与绑定，或经维护者批准的本地运行环境配置；不要把实际值写入文档、源码、命令历史或 Git。`README.md` 特别说明启动命令不会自动加载 `.env`。

| 功能 | 代码中使用的变量名 |
| --- | --- |
| 主数据库/Drizzle/会话 | `DATABASE_URL` |
| Replit Auth | `REPLIT_DOMAINS`、`REPL_ID`、可选 `ISSUER_URL`、`SESSION_SECRET` |
| 应用地址与端口 | `BASE_URL`、`FRONTEND_URL`、`PORT`；Replit 环境也使用 `REPLIT_DEV_DOMAIN` |
| 旧 Google/Apple OAuth | `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`APPLE_CLIENT_ID`、`APPLE_TEAM_ID`、`APPLE_KEY_ID`、`APPLE_PRIVATE_KEY` |
| AI | `GEMINI_API_KEY`、`OPENAI_API_KEY` |
| 邮件 | `RESEND_API_KEY`、`SENDGRID_API_KEY`；按实际邮件提供方选用 `GMAIL_USER`、`GMAIL_APP_PASSWORD`、`OUTLOOK_USER`、`OUTLOOK_PASSWORD`、`MAILGUN_API_KEY`、`MAILGUN_DOMAIN`、`SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASSWORD`、`SMTP_FROM` |
| Square | `SQUARE_ACCESS_TOKEN`、`SQUARE_APPLICATION_ID`、`SQUARE_LOCATION_ID`、`SQUARE_WEBHOOK_SIGNATURE_KEY` |
| 旧 Stripe 服务 | `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`；开发环境可选 `TESTING_STRIPE_SECRET_KEY` |
| 可选 Neon 资助镜像 | `NEON_GRANT_SYNC_DATABASE_URL`、`NEON_GRANT_SYNC_EXPECTED_BRANCH_ID`；`NEON_GRANT_SYNC_ALLOW_ADMIN` 是放宽角色校验的显式开关，不应作为常规配置 |
| Cloudflare Worker | `HYPERDRIVE` binding（由 Cloudflare 提供连接，不是普通前端变量） |

生产 `SESSION_SECRET` 由代码要求至少 32 个字符。首次本地运行需由维护者提供并核验 `DATABASE_URL`、Replit Auth 所需变量和会话配置；Replit Auth 初始化会因未设置 `REPLIT_DOMAINS` 而失败，数据库初始化也要求 `DATABASE_URL`。不要为方便而关闭认证、复制生产凭据或使用生产数据库进行试验。

## 数据库设置与变更注意事项

1. 使用 Node.js 20 和 npm；运行 `npm ci`。
2. 配置经确认的**隔离开发数据库** `DATABASE_URL`。网站、刷新脚本和 `drizzle-kit` 使用同一变量；确认其指向目标分支和数据库，绝不能仅凭变量名猜测目标。
3. `npm run db:push` 会根据 `shared/schema.ts` 同步表结构，不会恢复数据。先阅读 Drizzle 差异、确认目标库、备份并在隔离环境验证；不要在包含重要数据的数据库上直接确认可能有破坏性的变更。
4. 需要时执行 `npx tsx scripts/refresh.ts` 从 NSF 更新数据。该脚本是增量更新，不会重建完整历史库。
5. 只有维护者确认启用了 Neon 镜像且目标库/分支与角色权限正确时，才使用 `npm run sync:neon-grants`；此操作会复制资助记录和 `grantsLastUpdated` 元数据，不应把它当作普通开发启动步骤。镜像角色应限于 grants 的 SELECT/INSERT 与 app_meta 的 SELECT/INSERT/UPDATE；程序会核对目标分支和权限。不要为跳过检查而打开高权限放行开关。

## 本地启动与检查

```bash
npm ci
npm run dev
```

默认端口为 `5000`。启动前必须准备好项目运行所需的环境变量；具体 OAuth 回调域名、数据库分支和第三方服务值由项目维护者确认。`npm run dev` 不会自动从 `.env` 加载变量。

```bash
npm run check
npm run build
npx tsx scripts/refresh.ts
npm run build:cloudflare
```

后三个命令中，刷新脚本会访问 NSF 并写入数据库，Cloudflare 构建用于单独 Worker；不是每次本地启动都要运行。不要以生产数据或支付/邮件服务执行未经批准的测试。项目任务列表当前有一个已合并的资助价格验证提交；`npm run check` 的当前状态不要假定通过，类型修复是单独的待办。

## 当前状态（截至 2026-12-22 的可核实资料）

- 源码已使用 PostgreSQL 保存资助、用户和订阅等数据；README 也记录了数据库迁移后的运行方式。
- Git 可见历史记录了 Cloudflare Worker/Neon 资助镜像、Replit Auth 及请求来源处理，以及 2026-12-16 定价方案校验相关提交。这些提交记录不证明当前部署环境已配置或线上行为已验证。
- 任务面板显示以下跟进仍为**提议中**，不是已完成工作：
  - Task #5「防止页面打开后调价导致结账金额与展示不符」：价格在查看页面后变化时，检查结账实际金额与展示是否一致。
  - Task #6「修复用户类型错误，让全项目检查恢复可用」：修复 TypeScript 类型问题，使全项目检查可用。
- 应用架构、服务是否启用、数据库分支、Cloudflare/计划触发器配置和线上数据均未在本次文档核对中实际连接或测试。执行涉及这些内容的工作前，先向维护者核实。
