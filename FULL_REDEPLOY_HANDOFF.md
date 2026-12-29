# GrantTrack 全量重新部署交接

> 当前线上架构见 [Cloudflare Worker](./CLOUDFLARE_WORKER.md)。以下为迁移前的 Express 部署记录，关于代理、跳转和登录的说明已经过时。

本文供新的 Agent 从 GitHub 获取项目后，接手完整部署、重新配置域名和第三方服务时使用。文档记录的是当前代码结构和最后核实过的部署边界；它不包含任何密钥，也不代表每个服务现在都可用。

## 目标与安全边界

用户希望新的 Agent 从 GitHub 获取代码，并重新部署网站及其域名、邮件发送、AI 生成和其他 API。开始前先确认：

1. 新站的确切域名，以及旧站何时停止接流量。
2. 是否保留 Replit 登录，还是正式迁移登录和账户数据。
3. AI 功能最终使用 Gemini、OpenAI，还是两者都需要。
4. 邮件服务商、已验证的发件域名和收件测试地址。
5. Square 是否继续作为正式支付服务；不要仅因代码里存在 Stripe 类就启用 Stripe。

**当前已选的安全边界：**Cloudflare `workers.dev` 是公开资助数据预览；Replit 站点仍是当前登录、账户和邮件处理站点。Cloudflare Worker 只提供静态页面和公开资助 GET API，不能当成完整 Express 后端。用户现在要求全量重新部署，但没有提供新域名或明确批准正式切换登录和生产流量。先搭建并验证新环境；在域名、登录、数据库和支付迁移方案确认前，不改 DNS、不关闭旧站、不切生产流量。

## 从 GitHub 获取当前代码

当前仓库是 `fromtotw/NSF_GrantTrack_2025`。GitHub 的默认分支是大写 `MAIN`；小写 `main` 也存在。最后核实二者指向相同提交 `29821008c5cf237c57e40b15297401c3eb43fa86`。

```bash
git clone --branch MAIN --single-branch https://github.com/fromtotw/NSF_GrantTrack_2025.git
cd NSF_GrantTrack_2025
git rev-parse HEAD
npm ci
```

不要假定 GitHub 中的 `.env`、Replit Secrets、Cloudflare Secrets、Neon 连接、OAuth 客户端或第三方 API 凭证可以由新 Agent 自动取得。不要打开或打印 `.env`、`cookies.txt`、数据库连接串、私钥、Cookie 或任何密钥值。只使用变量名称清单，并通过各平台的安全 Secrets / 环境变量设置界面重新配置。

先运行不触碰线上数据的检查：

```bash
npm run check
npm run build
npm run build:cloudflare
```

记录检查结果。不要为了让旧功能启动而关闭认证、伪造环境变量或改用生产数据。`npm run dev` 不会自动加载 `.env`。

## 当前部署结构与最后核实状态

| 部分 | 当前代码/状态 | 重新部署时的处理 |
| --- | --- | --- |
| GitHub | 默认分支 `MAIN`；大小写两个分支最后核实时提交相同 | 从 `MAIN` 克隆；新改动只推到用户确认的目标分支 |
| 原网站 | `https://grant-track.replit.app`；Worker 把登录和账户页面转回这里 | 这是当前回退/认证目标，不等于新域名。新站验证前保留 |
| Cloudflare 预览 | Worker `nsf-grants-preview`，地址 `https://nsf-grants-preview.112299a.workers.dev/` | 最近一次可核实的部署验证在 2026-12-22；重新部署前要重新检查 Worker、域名、绑定和日志 |
| Cloudflare Worker 能力 | `ASSETS` 静态资源、`HYPERDRIVE` PostgreSQL 绑定、`nodejs_compat`；每日 `04:00 UTC` cron，刷新代码还会检查是否已满 72 小时。2026-12-28 复核：本地按 `MAIN` 构建的静态资源和 Worker 脚本与线上逐字节一致 | 此 Worker 只处理公开资助接口和静态站点。2026-12-28 已补 `wrangler.toml`、`npm run build:cloudflare`、`npm run deploy:cloudflare`，绑定按线上配置写入；核对结果和域名准备见 [`CLOUDFLARE_WORKER.md`](./CLOUDFLARE_WORKER.md) |
| Neon | 主服务使用 PostgreSQL；公开资助数据可由 Worker 经 Hyperdrive 查询；Worker 刷新只应写 grants 和必要的 `app_meta` | 核实账号、项目、生产分支、备份和角色权限；不要把管理员连接放入 Worker |
| 自定义域名 | 2026-12-28 已处理：`sequencingmaster.com` 的 DNS 从 Squarespace 迁到 Cloudflare（账号 `112299a@gmail.com`），原有 17 条记录已复制；Worker `nsf-grants-preview` 直接绑定 `https://grant.sequencingmaster.com/`（Workers Custom Domain，证书有效）。`www` 仍指向 `sequencingmaster.pages.dev`，Zoho/SMTP2GO 邮件记录保持不变 | 详见 [`CLOUDFLARE_WORKER.md`](./CLOUDFLARE_WORKER.md)；以后改域名或再迁移 DNS 时保留现有记录 |

Cloudflare Worker 中的 `REPLIT_ORIGIN` 目前写为 `https://grant-track.replit.app`。登录、个人资料、通知和 Agent 页面会被重定向到该站；`/api/payments/plans` 也会代理到该站。换域名时必须核对并更新这些回退/代理目标，重新部署后检查浏览器地址、Cookie、OAuth 回调和支付返回地址。

当前 Cloudflare Worker 没有承载 Express 登录、用户隔离、订阅、通知调度或完整支付后端。若目标是“全站完全离开 Replit”，先选一个能运行当前 Node/Express 服务的后端，或单独规划并实现 Worker 后端改造；仅上传 Vite 静态文件不会完成迁移。

## 第三方服务清单

配置前按源码确认调用路径。存在密钥变量不代表对应服务已启用。

| 服务 | 当前代码用途 | 重部署要求 |
| --- | --- | --- |
| NSF Awards API | 获取 NSF grant 数据；代码直接调用公开接口 | 通常不需要 API 密钥；验证抓取、分页、限流和失败处理 |
| Neon PostgreSQL | grants、用户、会话、订阅、通知、支付相关数据 | 使用独立开发库验证结构；生产库先备份、核实分支和行数，不要直接 `db:push` 或导入 |
| Replit OIDC | 当前 Express 默认登录；依赖 Replit 域名和 `REPL_ID` | 保留 Replit 登录时为目标域配置允许域名和回调；迁出 Replit 时必须规划身份映射、会话和用户数据迁移，不能只换域名 |
| Google / Apple OAuth | 代码中保留的旧式 OAuth 路由 | 只有确认产品仍要开放这些登录方式时才重新配置客户端与回调地址 |
| Gemini | Agent 和通知订阅的 grant 匹配分析；当前代码使用 `gemini-2.5-flash` | 仅在 Node 后端设置 `GEMINI_API_KEY`；运行受控测试并检查配额、日志与降级行为 |
| OpenAI | `server/services/openai.ts` 定义了 GPT 分析服务，代码中未发现它被路由或其他服务调用 | `OPENAI_API_KEY` 单独配置并不代表 GPT 功能已连通；先确认要启用的产品流程，再接入并核对当前可用模型，不要把密钥发到浏览器 |
| 邮件服务 | `MultiEmailService` 按配置依次尝试 Resend、Gmail、Outlook、Mailgun、SMTP；订阅通知和 Agent 邮件走此服务 | 选定一个生产发件服务，验证发件域名和 SPF/DKIM/DMARC；先只向维护者地址测试 |
| SendGrid | 旧的 `EmailService` 代码仍存在；不在 `MultiEmailService` 的候选提供商列表中 | 仅配置 `SENDGRID_API_KEY` 不会让当前多服务发送流程切到 SendGrid；先改好调用路径并单独验证 |
| Square | 当前 `/api/payments` 路由调用 Square 创建结账并接收 webhook | 先用 Square 沙盒；配置正确的 webhook URL、签名密钥、应用和 location；真实交易前由用户确认 |
| Stripe | Stripe 服务代码和 webhook 中间件仍存在，但当前支付路由使用 Square | 不要因为代码或环境变量存在就创建 Stripe 产品、启用收费或迁移订阅 |
| Cloudflare | 静态 Worker、Hyperdrive 和定时刷新 | 使用用户授权的正确 Cloudflare 账号；绑定只用受限 Neon 角色，检查 Worker 变量、路由、cron 和自定义域名 |

### 邮件和 AI 的重要代码细节

- 多服务邮件发送顺序由环境变量决定，Resend 在列表前面；每次成功发送后停止后续提供商。
- 当前邮件模板/调用中仍出现 `onboarding@resend.dev`、`grants@nsftracker.app` 等发件地址。正式上线前必须确认发件域属于用户、已由提供商验证，并让代码使用该地址；不能只加 API key。
- `server/services/openai.ts` 中的 GPT 实现目前没有被其他代码引用。当前实际的通知/Agent 分析走 Gemini。新 Agent 应先确认用户说的“GPT 生成”具体指哪一项功能，再补上真实调用路径和验证，不能宣称 OpenAI 已启用。
- Cloudflare Worker 的定时刷新不发送邮件。用户之前选择“只有有新 grants 才发总结邮件”；邮件仍由 Node/Replit 侧处理。迁移时只保留一个邮件调度/发送主体，避免重复发送。

## 环境变量与平台设置清单

以下是源码中找到的变量名，不是密钥值，也不代表所有变量都必须使用。只在其所属后端需要的环境里配置；不要把任何密钥放入前端、GitHub、文档或 Worker 明文变量。

### Node / Express 后端

| 功能 | 代码使用的变量 |
| --- | --- |
| 数据库与会话 | `DATABASE_URL`、`SESSION_SECRET` |
| Replit 登录 | `REPLIT_DOMAINS`、`REPL_ID`、可选 `ISSUER_URL` |
| 网站地址/端口 | `BASE_URL`、`FRONTEND_URL`、`PORT` |
| Google OAuth（确认启用后） | `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET` |
| Apple OAuth（确认启用后） | `APPLE_CLIENT_ID`、`APPLE_TEAM_ID`、`APPLE_KEY_ID`、`APPLE_PRIVATE_KEY` |
| Gemini / OpenAI | `GEMINI_API_KEY`、可选 `OPENAI_API_KEY` |
| Resend | `RESEND_API_KEY` |
| Gmail / Outlook | `GMAIL_USER`、`GMAIL_APP_PASSWORD`；`OUTLOOK_USER`、`OUTLOOK_PASSWORD` |
| Mailgun | `MAILGUN_API_KEY`、`MAILGUN_DOMAIN` |
| SMTP | `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASSWORD`、可选 `SMTP_FROM` |
| Square | `SQUARE_ACCESS_TOKEN`、`SQUARE_APPLICATION_ID`、`SQUARE_LOCATION_ID`、`SQUARE_WEBHOOK_SIGNATURE_KEY` |
| 旧 Stripe（只有明确启用后） | `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`、可选 `TESTING_STRIPE_SECRET_KEY` |
| 可选 Neon grants 镜像 | `NEON_GRANT_SYNC_DATABASE_URL`、`NEON_GRANT_SYNC_EXPECTED_BRANCH_ID`；不要常规启用 `NEON_GRANT_SYNC_ALLOW_ADMIN` |

生产 `SESSION_SECRET` 至少 32 个字符。域名变更后，更新 OAuth 提供商的允许域和回调 URL、支付 return/webhook URL、反向代理 Host/协议、Cookie 与 CORS 设置。`REPLIT_DOMAINS` 需要与实际 Replit Auth 域配置一致，不能填测试占位值。

### Cloudflare Worker

- `ASSETS`：静态资源 binding。
- `HYPERDRIVE`：指向 Neon 的 Hyperdrive binding；使用单独的最小权限数据库角色。Worker 不能访问 `users`、`sessions`、`notification_subscriptions`、支付或其他账户表。
- `nodejs_compat`：当前 Worker 构建所需兼容标志。
- Cron：部署前确认计划任务仍为预期时间，并检查代码的 72 小时刷新门槛。
- 不要将 `DATABASE_URL`、`NEON_GRANT_SYNC_DATABASE_URL`、Replit/OAuth、邮件、OpenAI、Gemini、Square 或 Stripe 密钥放进 Worker；这些服务由后端处理。

## 建议的重新部署顺序

### 1. 先搭建隔离测试环境

1. 获取新的测试域名或先使用 Cloudflare `workers.dev`；确认是否需要测试后端域名。
2. 选择能运行 Express 的后端目标，配置 Node 20、`npm ci` 和启动命令 `npm start`。Cloudflare Worker 作为前端/公开 API 层时，另行部署，不要把 Express `npm start` 当作 Worker 部署命令。
3. 为测试创建隔离数据库；核实 `DATABASE_URL` 的主机、库名和 Neon branch。不要在用户生产库运行 `npm run db:push`、导入、刷新或镜像脚本。
4. 配置本环境所需的 OIDC、AI 和单一邮件服务凭证。使用平台 Secrets 面板，不通过 Agent 聊天复制密钥。
5. 使用测试域名更新 OAuth allowlist/callback、`BASE_URL`、`FRONTEND_URL`、Cookie 和支付 return URL。

### 2. Cloudflare 预览和 Neon 权限

1. 确认 Cloudflare Worker 名称、workers.dev 地址、`ASSETS`、`HYPERDRIVE`、兼容标志、cron 和自定义域名当前值。
2. 确认 Hyperdrive 连接目标的 Neon branch ID 与目标环境相符。之前出现过连接意外指向临时子分支的情况，不能仅看连接名称判断。
3. 为 Worker 使用受限角色，只授予资助公开查询和刷新所需 grants/app_meta 权限；绝不把 Replit 管理员连接或宽权限镜像连接给 Worker。
4. 部署后验证首页、`/pricing`、`/api/stats`、`/api/grants?sortBy=date&pageSize=1`、分页/导出，以及非公开接口仍被拒绝或按计划转发。
5. 登录跳转目标必须在用户确认迁移方案后再改。部署预览时保持 Replit 登录回退，检查登录、退出和账户页面是否留在用户预期域名。

### 3. 邮件、AI、支付和其他 API

1. **NSF：**在隔离环境做一次有限增量抓取，检查数据写入和错误日志。
2. **AI：**分别确认 Gemini 通知分析是否正常，以及用户是否需要激活 OpenAI GPT 功能。先执行单条测试，核对模型响应、JSON 校验、失败降级和服务费用。
3. **邮件：**确认发件地址归属和域名验证、SPF/DKIM/DMARC；测试邮件只发给维护者。验证“无新 grants 不发送总结邮件”，以及发送失败不会丢失已写入数据。
4. **通知：**测试订阅创建、权限隔离、定时到期判断、通知记录和取消订阅。
5. **Square：**使用沙盒验证 plans、登录后的 checkout、成功/取消返回和带有效签名的 webhook。确认未授权请求不能创建 checkout。不要用真实付款做测试。
6. **旧服务：**Google/Apple OAuth、SendGrid、Stripe 仅在产品确认需要时启用，并分别走完整回调或 webhook 测试。

### 4. 域名切换与回退

域名未确认前不要改 DNS。收到明确域名和切换批准后：

1. 记录 DNS 当前值和旧站回退方案，先设置 Cloudflare/后端测试子域。
2. 配置 SSL/TLS、代理规则、缓存与 API 路由；API 必须到 Express 后端，不能误被静态 Worker 的 SPA 回退吞掉。
3. 更新 Replit/OAuth 回调、Square webhook 与 return URLs、发件服务域名验证、Worker `REPLIT_ORIGIN` 或新的后端 origin。
4. 在新域完成匿名页面、登录与退出、session cookie、账户隔离、资助查询、邮件、AI、支付沙盒和 webhook 测试。
5. 取得用户确认后才切换生产 DNS/路由。保留旧站和数据库备份，观察错误率与邮件发送；出现登录、API、支付或数据问题时立刻回退 DNS/路由，不要删除旧服务。

## 上线验收表

- [ ] 新环境构建成功，`npm run check` 的结果及未解决问题已记录
- [ ] `/`、`/pricing` 和静态资源返回正确
- [ ] `/api/stats`、`/api/grants` 和导出返回新环境目标数据库的数据
- [ ] 登录、回调、退出、session cookie 和用户隔离已通过测试
- [ ] 没登录时所有账户/订阅/管理写入 API 均被拒绝
- [ ] Gemini 和用户批准启用的 OpenAI 功能已分别验证
- [ ] 只有配置的发件服务在运行；测试邮件已成功；新 grants 邮件规则正确
- [ ] Square 沙盒 checkout 与有效/无效 webhook 签名已验证
- [ ] Worker 使用受限 Hyperdrive 角色；无法读取账户、会话、订阅和支付数据
- [ ] 域名、SSL、OAuth、邮件 DNS、支付回调和 Worker 目标均使用最终确认域
- [ ] 用户批准生产切换；回退地址、DNS 旧值和数据库备份已记录

## 相关文件

- `README.md`：本地安装、数据库与构建命令。
- `GEMINI_HANDOFF.md`：源码架构、API 路径、认证边界、数据表及安全注意事项。
- `LOCAL_SETUP_AND_MIGRATION.md`：本机/Antigravity 安装说明。
- `cloudflare/worker.mjs`：Worker 路由、登录回退和公开 API 边界。
- `cloudflare/neon-api.mjs`、`cloudflare/refresh.mjs`：Worker 查询和 grants 刷新。
- `server/replitAuth.ts`、`server/routes/auth.ts`：当前认证实现。
- `server/services/alternativeEmailService.ts`：当前多服务邮件选择。
- `server/services/gemini.ts`、`server/services/openai.ts`：AI 分析实现。
- `server/routes/payments.ts`、`server/services/squareService.ts`：当前 Square 支付路由。
