# Cloudflare Worker（nsf-grants-preview）、自定义域名与 DNS

核对/操作日期：2026-12-28（UTC 已跨到 12-29 凌晨）。以下状态都用仓库代码、Cloudflare API、线上实测核对过。

## 1. 现在的结果

- **线上地址：`https://grant.sequencingmaster.com/`**，直接绑定到 Cloudflare Worker `nsf-grants-preview`（Workers Custom Domain，Cloudflare 自动管理 DNS 和证书）。
- `sequencingmaster.com` 的 DNS 已从 Squarespace Domains 迁到本 Cloudflare 账号（zone id `e06b1eecb69b0984f2193bede3f26073`，Free 计划，状态 active），nameserver 改为 `april.ns.cloudflare.com`、`jerry.ns.cloudflare.com`。
- 域名原有 17 条 DNS 记录全部搬到 Cloudflare（见第 4 节），原有 `www.sequencingmaster.com` 和 Zoho / SMTP2GO 邮件记录继续有效。
- 临时用过的 Pages 代理项目（`nsf-grants-preview.pages.dev`）和它的自定义域名已删除，仓库里的 `cloudflare/pages-grant-domain/` 也已删除；现在只有 Worker。

## 2. Worker 后端

线上版本 906a1120-aef4-4954-9099-c4e1bc083baa。静态站点和 API 均由 Worker 处理。旧 Express 服务独立保留，新域名没有到旧站的代理或重定向。旧站的写入不会自动同步到 Neon。切换后需要重新登录。

在新的 Neon 库先恢复原业务表，再由表所有者执行 cloudflare/accounts.sql。数据库凭据保存在 Hyperdrive。用 Wrangler secret put 设置 GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET、GEMINI_API_KEY、SQUARE_APPLICATION_ID、SQUARE_ACCESS_TOKEN 和 SQUARE_LOCATION_ID。运行 node --test cloudflare/session.test.mjs 验证登录逻辑。

### 外部配置和限制

- Google 控制台已添加 https://grant.sequencingmaster.com/api/auth/google/callback 。线上回调已返回 302，随后用户接口返回 200。Apple 可选，需 APPLE_CLIENT_ID、APPLE_TEAM_ID、APPLE_KEY_ID、APPLE_PRIVATE_KEY 和同域 /api/auth/apple/callback，当前未配置。
- 邮箱登录使用同一浏览器内的 8 位验证码，10 分钟有效，最多 5 次尝试。线上通过 Cloudflare EMAIL 绑定从 grants@alerts.sequencingmaster.com 发送。发件域 alerts.sequencingmaster.com 已启用 SPF、DKIM、DMARC，主域仍使用 Zoho 收信。保留 RESEND_API_KEY 仅供没有 EMAIL 绑定的旧环境使用。线上发送失败不会自动重发。wrangler.toml 中 ALERTS_ENABLED 固定为 false，未经明确授权不启用定时通知。Agent 测试仅发给登录者。AI 先按关键词筛选，再使用 Gemini 对最近最多 30 条候选评分。
- Square 使用沙盒。用 /api/payments/webhook 的完整 HTTPS 地址配置签名，设置 SQUARE_WEBHOOK_SIGNATURE_KEY。当前无有效付费套餐，缺签名密钥时禁止结账和入账。支付链接为单次付款，不会自动续费。
- 迁移用的中转 Worker 和 Neon 临时记录已清除。迁移日志曾出现敏感信息，需轮换相关密钥并同步更新使用它们的服务。

## 3. Worker 配置和 API 绑定

`wrangler.toml` 按 Cloudflare 上实际配置写成：

| 项目 | 值 |
| --- | --- |
| Worker 名称 | `nsf-grants-preview` |
| workers.dev | `https://nsf-grants-preview.112299a.workers.dev/`（开；previews 关） |
| 自定义域名 | `grant.sequencingmaster.com`（Workers Custom Domain，`wrangler.toml` 里有 `[[routes]] custom_domain = true`） |
| 入口 | `dist/cloudflare/worker.mjs`（`cloudflare/worker.mjs` 打包） |
| 静态资源 | `ASSETS` ← `dist/public`；`html_handling = "none"`、`not_found_handling = "single-page-application"`、`run_worker_first = true` |
| 数据库 API 绑定 | `HYPERDRIVE` → `bbf3bb10fdee4626a5d3f5863463d066`（`nsf-grants-neon-writer`，Neon `neondb`，角色 `cf_worker_grants_writer`） |
| 兼容 | `compatibility_date = "2026-12-12"`，`nodejs_compat` |
| 定时任务 | `0 4 * * *`（每天 04:00 UTC，`refresh.mjs` 刷新公开资助数据，有 72 小时门槛） |

每 15 分钟清理过期会话、处理历史导入并检查通知开关。管理员 POST /api/grants/fetch-historical 可从 2023 年起每次导入 7 天，进度保存在 worker_jobs。

| 路径 | 线上验证 |
| --- | --- |
| /auth、/profile、/grant-alerts、/agent、/nmin_123 | 200，本站 SPA |
| /api/stats、/api/grants | 200，38,523 条 |
| /api/auth/user、/api/auth/me、/api/auth/keywords、/api/auth/update-email-notifications | 临时会话读写通过，退出后 401 |
| /api/notification-subscriptions | 增删改查通过，跨账户 404 |
| /api/nmin_123/stats | 普通用户 403，测试管理员 200 |
| /api/payments/plans、/api/payments/subscription | 200，套餐列表为空 |
| /api/agent/config、/api/agent/test | 配置读写和零候选路径通过，未真实投递 |

## 4. 域名和 DNS 迁移记录（2026-12-28，Squarespace → Cloudflare）

- 注册商/原 DNS：Squarespace Domains（`sequencingmaster.com`，2027-07-18 到期），原 nameserver `ns-cloud-a1..a4.googledomains.com`。
- 在 Cloudflare 账号（`112299a@gmail.com`）添加 zone `sequencingmaster.com`（Free 计划），Cloudflare 分配的 nameserver：`april.ns.cloudflare.com`、`jerry.ns.cloudflare.com`。
- 把 Squarespace DNS 设置里的 17 条记录全部复制进 Cloudflare（逐条对照，原样保留；全部先设为 **DNS only**，与 Squarespace 行为一致，避免代理改变 `www`、SMTP2GO 验证和 `data` 等子域名的路径）：
  - A：`data` → 212.38.95.90、`date` → 212.38.95.90、`nsf-grant-tracker-2025` → 34.111.179.208
  - CNAME：`_domainconnect` → `_domainconnect.domains.squarespace.com`、`3vl5yk7jkbwp` → `gv-mhpfs3634ez6ua.dv.googlehosted.com`、`4km7atvhx63e` → `gv-2kg5mqnkgohazk.dv.googlehosted.com`、`em1012370` → `return.smtp2go.net`、`link` → `track.smtp2go.net`、`s1012370._domainkey` → `dkim.smtp2go.net`、`www` → `sequencingmaster.pages.dev`
  - MX：`@` 10 `mx.zoho.com`、20 `mx2.zoho.com`、50 `mx3.zoho.com`
  - TXT：`@` SPF `v=spf1 include:_spf.google.com include:zohomail.com ~all`；`@` `zoho-verification=zb44021452.zmverify.zoho.com`；`nsf-grant-tracker-2025` `replit-verify=11ce70b7-f434-46bf-8c2a-0d4e1c2c41d8`；`zmail._domainkey` Zoho DKIM（值原样来自 Squarespace，键里有一个空格，勿改）
- 在 Squarespace → Domain Nameservers 改成自定义 nameserver（`april.ns.cloudflare.com`、`jerry.ns.cloudflare.com`）；Cloudflare zone 随即变成 active，注册局 NS 已指向 Cloudflare。
- 把 `grant.sequencingmaster.com` 用一个 Workers Custom Domain 直接绑到 `nsf-grants-preview`（`PUT /accounts/{account}/workers/domains`）。Cloudflare 自动建了 `grant` 的 DNS 记录和 Advanced 证书；证书验证是 TXT 方式，Cloudflare 自动写入了 `_acme-challenge.grant.sequencingmaster.com` / `_acme-challenge.sequencingmaster.com` 的 TXT 记录，几分钟后证书生效，HTTPS 全通。
- 中途曾用一个 Pages 项目做外部 DNS 的 CNAME 入口（Cloudflare Pages 支持外部 DNS 子域名）；DNS 迁到 Cloudflare 后已删除该 Pages 项目和 `grant.sequencingmaster.com` 的 Pages 自定义域名，现在没有 Pages 组件。
- 迁移后抽查：`NS` 为 april/jerry.ns.cloudflare.com；Zoho MX 3 条、SPF、Zoho 验证、`zmail` DKIM、SMTP2GO 3 条 CNAME、`www` CNAME → `sequencingmaster.pages.dev` 全部正常解析；`https://www.sequencingmaster.com/` 仍返回 200。

## 5. 命令

```bash
npm ci                        # 本机可用（lock 里的内网镜像地址已改）
npm run check                 # tsc，通过
npm run build                 # Vite 前端 → dist/public + Express 服务端 → dist/index.js
npm run build:cloudflare      # → dist/cloudflare/worker.mjs（与线上 104,142 字节那份相同）
npx wrangler deploy --dry-run # 只验证打包和绑定，不上传
npm run deploy:cloudflare     # 会真的上传 Worker（上线动作，先得到业主同意）
```

`wrangler.toml` 里的 `[[routes]] pattern = "grant.sequencingmaster.com" custom_domain = true` 和 `[[hyperdrive]]`、`[assets]`、`[triggers]` 一起使用；`deploy:cloudflare` 用 `npx wrangler@4.177.0`，需要登录有 `nsf-grants-preview` 的 Cloudflare 账号（本机 wrangler 登录的是 `112299a@gmail.com`）。数据库连接只走 Hyperdrive。第三方凭据只存入 Worker Secrets。

## 6. 备注

- Workers Custom Domain 和 `grant` 的 DNS 记录、证书由 Cloudflare 管理；以后改域名或删域名，在 Cloudflare 的 Worker → Settings → Domains & Routes 或这里删掉对应 route 再部署即可。
- 如果再把整个 `sequencingmaster.com` 迁回其他 DNS 服务：记得连 `www`、Zoho MX/SPF/DKIM、SMTP2GO 的 3 条 CNAME、Google 验证 CNAME 和 `grant` 的 Worker 记录一起迁；只迁 NS 会断网站/邮箱。

### 旧 NSF 域名永久跳转

- 2026-12-29 起，独立 Worker `nsf-legacy-redirect` 将 `nsf-grant-tracker-2025.sequencingmaster.com/*` 的 HTTP 和 HTTPS 请求以 301 跳转到 `https://grant.sequencingmaster.com`，保留路径和查询参数。
- 旧 A 记录（34.111.179.208）需保持 Proxied，切回 DNS only 会绕过 Worker。原 Replit 验证 TXT 保留。
- 单独部署跳转服务可运行 `npx wrangler deploy --config wrangler.redirect.toml`。验证时用 `curl -I "https://nsf-grant-tracker-2025.sequencingmaster.com/pricing?ref=nsf"`，应返回 301 和 `Location: https://grant.sequencingmaster.com/pricing?ref=nsf`。
