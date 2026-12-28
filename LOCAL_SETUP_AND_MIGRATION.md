# Replit 项目迁移到本机与 Antigravity

本文说明如何把当前 NSF Grants Tracker 项目带到本机，在 Antigravity 中打开，并启动本地开发环境。

## 先选择迁移方式

### 方式一：从 GitHub 克隆

适用于当前 Replit 代码已经推送到 GitHub 的情况：

1. 在 GitHub 项目页面复制仓库地址。
2. 在本机终端运行：

   ```bash
   git clone <GitHub 仓库地址>
   cd <仓库目录>
   ```

3. 在 Antigravity 中选择 **Open Folder**，打开仓库目录。

**注意：**截至 2026-12-22，本地 `MAIN` 分支比 GitHub `main` 多 206 个提交。直接克隆 GitHub 目前不会带上这些本地提交。本次推送因 GitHub 返回 403 未成功；需要先让当前 GitHub 账号获得仓库写权限，再同步代码。

### 方式二：从 Replit 下载 ZIP

适用于先把当前 Replit 工作区复制到本机，不等待 GitHub 同步：

1. 在 Replit 项目的文件树顶部打开三点菜单，选择 **Download as zip**。
2. 解压 ZIP 到本机文件夹。
3. 在 Antigravity 中选择 **Open Folder**，打开解压后的项目目录。

ZIP 适合复制当前文件，不应假设它包含完整 Git 提交历史。想用 GitHub 保存后续改动时，先确认仓库和分支，再初始化或关联 Git。

## 安装本机开发环境

1. 安装 Node.js 20 和 npm。安装 Node.js 后，npm 会一并提供。
2. 在 Antigravity 中打开项目目录。
3. 打开 Antigravity 内置终端，进入项目根目录并安装锁文件指定的依赖：

   ```bash
   npm ci
   ```

4. 配置本地环境变量。至少需要：

   | 变量 | 用途 |
   | --- | --- |
   | `DATABASE_URL` | 指向单独的开发数据库，不要使用生产数据库 |
   | `BASE_URL` | 本机地址，例如 `http://localhost:5000` |
   | `FRONTEND_URL` | 本机前端地址，例如 `http://localhost:5000` |
   | `REPLIT_DOMAINS`、`REPL_ID` | Replit 登录配置；从 Replit 环境取得，不能用占位值代替 |
   | `SESSION_SECRET` | 本机独立的会话密钥 |

   Google 登录、AI、邮件和支付功能还需要各自的服务配置。只配置实际要测试的服务，并在 Stripe、Square 等服务中使用测试环境。不要把密钥写进代码、提交到 Git 或贴到聊天中。

   项目当前的启动脚本不会自动读取 `.env` 文件。可以将配置放进已被 `.gitignore` 排除的 `.env.local`，再在启动终端中载入：

   **macOS / Linux（Bash）：**

   ```bash
   set -a
   source .env.local
   set +a
   npm run dev
   ```

   **Windows（PowerShell，适用于单行变量值）：**

   ```powershell
   Get-Content .env.local | ForEach-Object {
     if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)$') {
       $key = $Matches[1].Trim()
       $value = $Matches[2].Trim().Trim('"').Trim("'")
       Set-Item "Env:$key" $value
     }
   }
   $env:NODE_ENV = "development"
   npx tsx server/index.ts
   ```

   如果变量值包含多行内容（例如 PEM 私钥），不要使用上面的 PowerShell 简易载入方式；请在本机的安全环境变量管理器中配置。

5. 启动后访问 `http://localhost:5000`。生产构建可用以下命令验证：

   ```bash
   npm run build
   ```

## 登录和数据库注意事项

- Replit 登录依赖 Replit OIDC 配置和允许的域名。当前会话 Cookie 设为 `secure`，因此纯 HTTP 的 `localhost` 登录可能无法完成；不要为了本机测试而关闭生产安全设置。
- `npm run db:push` 会同步数据库结构，不会导入历史资助数据。仅在确认 `DATABASE_URL` 指向开发数据库后运行。
- `npx tsx scripts/refresh.ts` 会从 NSF 拉取近期数据；它不会重建完整历史数据。
- 不要把 `NEON_GRANT_SYNC_DATABASE_URL`、生产数据库连接串、Stripe/Square 密钥或 Replit 认证密钥复制给 Antigravity Agent。确实需要的本地服务凭证只应放在本机环境变量中。

## Cloudflare Worker

Cloudflare Worker 的源码在 `cloudflare/`，它与 Express 网站是分开的部署目标。可运行 `npm run build:cloudflare` 检查 Worker 构建；部署前还需要单独配置 Cloudflare Worker、Hyperdrive 和定时触发器。不要直接对生产环境运行部署命令，也不要把 Replit 的管理员数据库连接配置到 Worker。

## 当前项目上传状态

当前代码已推送到 GitHub 仓库 `fromtotw/NSF_GrantTrack_2025`。默认分支为大写 `MAIN`；小写 `main` 也存在，最后核实时两者指向同一提交。克隆时可指定 `--branch MAIN`。若需要重新部署整个网站和所有外部服务，请先阅读 [全量重新部署交接](./FULL_REDEPLOY_HANDOFF.md)；其中列出 Cloudflare Worker 的预览边界、API 密钥名称、域名切换前提和上线验收项。
