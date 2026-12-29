# Cloudflare Worker（nsf-grants-preview）、自定义域名与 DNS

核对/操作日期：2026-12-28（UTC 已跨到 12-29 凌晨）。以下状态都用仓库代码、Cloudflare API、线上实测核对过。

## 1. 现在的结果

- **线上地址：`https://grant.sequencingmaster.com/`**，直接绑定到 Cloudflare Worker `nsf-grants-preview`（Workers Custom Domain，Cloudflare 自动管理 DNS 和证书）。
- `sequencingmaster.com` 的 DNS 已从 Squarespace Domains 迁到本 Cloudflare 账号（zone id `e06b1eecb69b0984f2193bede3f26073`，Free 计划，状态 active），nameserver 改为 `april.ns.cloudflare.com`、`jerry.ns.cloudflare.com`。
- 域名原有 17 条 DNS 记录全部搬到 Cloudflare（见第 4 节），原有 `www.sequencingmaster.com` 和 Zoho / SMTP2GO 邮件记录继续有效。
- 临时用过的 Pages 代理项目（`nsf-grants-preview.pages.dev`）和它的自定义域名已删除，仓库里的 `cloudflare/pages-grant-domain/` 也已删除；现在只有 Worker。

## 2. 本地文件和线上 Worker 是否一致

**一致。** 用 `fromtotw/NSF_GrantTrack_2025` 的 `MAIN`（提交 `09ae307` + 本次不改变 Worker/前端产物的改动）在本机构建，和 `https://nsf-grants-preview.112299a.workers.dev/`（版本 11，2026-12-22 21:26 UTC 部署）对比：

| 文件 | 本地构建 | 线上 Worker | 结果 |
| --- | --- | --- | --- |
| 前端 JS | `dist/public/assets/index-BZEX9TSJ.js`（613,134 字节，SHA-256 `1fee97e3f7792cef…`） | `/assets/index-BZEX9TSJ.js` | 逐字节相同 |
| 前端 CSS | `dist/public/assets/index-DHaFJ7sq.css`（85,845 字节，SHA-256 `11b4dbf153f58171…`） | `/assets/index-DHaFJ7sq.css` | 逐字节相同 |
| Worker 脚本 | `dist/cloudflare/worker.mjs`（104,142 字节，SHA-256 `261a0271a32040d6…`） | 版本 11 | 逐字节相同 |

GitHub、本地、线上 Worker 是同一份前端和 Worker 代码。Replit 站（`grant-track.replit.app`）用的是另一次构建（`index-Cm66Ldp4.js`），作为登录/账户/支付/邮件/AI 的后端，不是静态前端。

### 为保证本机可构建做的小改动（不改变线上前端/Worker 产物）

- `package-lock.json`：74 个依赖的 `resolved` 地址原来指向 Replit 内网镜像 `http://package-firewall.replit.internal/npm/`，改为 `https://registry.npmjs.org/`。不改依赖版本。
- `package.json`：`build:cloudflare` 改为 `node scripts/build-cloudflare.mjs`（原脚本的单引号在 Windows cmd 下会被拆坏；esbuild 参数一样，产物和线上逐字节相同）；新增 `deploy:cloudflare`。
- `server/middleware/auth.ts`、`server/replitAuth.ts`、`server/routes/notification-subscriptions.ts`：只改 TypeScript 类型（`Express.User` 声明合并、`req.user` 判空），原来 `npm run check` 报 15 个类型错误，现在通过；不改运行时逻辑。
- `.gitignore`：加 `.wrangler/`。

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

2026-12-28 实测 `https://grant.sequencingmaster.com`：

| 路径 | 行为 | 结果 |
| --- | --- | --- |
| `/`、`/pricing` | SPA 的 `index.html` | 200 |
| `/assets/index-BZEX9TSJ.js`、`/assets/index-DHaFJ7sq.css` | 静态资源 | 200（613,134 / 85,845 字节） |
| `/api/grants`、`/api/grants/export`、`/api/stats`、`/api/stats/current-month`、`/api/categories`、`/api/fund-programs` | GET，经 `HYPERDRIVE` 查 Neon | 200，真实数据（如 `totalGrants` ~38,523） |
| `/api/payments/plans` | GET，代理到 Replit 站 | 200 |
| `/api/login`、`/api/logout`、`/auth`、`/profile`、`/grant-alerts`、`/agent`、`/nmin_123` | 302 跳回 `https://grant-track.replit.app` | 302 |
| 其他 `/api/*`（刷新、订阅、管理等写操作） | 401 `This preview keeps account actions on the current NSF Grants Tracker site.` | 401 |
| 其他路径 | 由 `ASSETS` 返回 SPA | 正常 |

**边界（来自 `FULL_REDEPLOY_HANDOFF.md`）**：Worker 只是静态站点 + 公开资助 GET API + 每日刷新。登录、账户、订阅、邮件、AI、支付仍由 Replit 上的 Express 后端处理；要全部搬离 Replit，需要另选能跑 Express 的后端或改造 Worker 后端（不在本次范围）。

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

`wrangler.toml` 里的 `[[routes]] pattern = "grant.sequencingmaster.com" custom_domain = true` 和 `[[hyperdrive]]`、`[assets]`、`[triggers]` 一起使用；`deploy:cloudflare` 用 `npx wrangler@4.177.0`，需要登录有 `nsf-grants-preview` 的 Cloudflare 账号（本机 wrangler 登录的是 `112299a@gmail.com`）。**不要**往 Worker 加 `DATABASE_URL` 或其他密钥。

## 6. 备注

- Workers Custom Domain 和 `grant` 的 DNS 记录、证书由 Cloudflare 管理；以后改域名或删域名，在 Cloudflare 的 Worker → Settings → Domains & Routes 或这里删掉对应 route 再部署即可。
- 如果再把整个 `sequencingmaster.com` 迁回其他 DNS 服务：记得连 `www`、Zoho MX/SPF/DKIM、SMTP2GO 的 3 条 CNAME、Google 验证 CNAME 和 `grant` 的 Worker 记录一起迁；只迁 NS 会断网站/邮箱。
- `nsf-grant-tracker-2025.sequencingmaster.com` 上还有旧的 Replit 验证 TXT 和 A 记录（34.111.179.208），与这次的 `grant` 无关，保留未动。
