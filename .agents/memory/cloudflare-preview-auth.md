---
name: Cloudflare preview and authentication
description: User's staged Cloudflare migration decision and boundary for authentication and production traffic
---

Keep the Cloudflare `workers.dev` site as a public read-only preview. The existing Replit deployment and Replit Auth remain authoritative. The preview reads public grant data directly from Neon through a least-privilege Hyperdrive connection. A scheduled Worker may also write grant rows and the update timestamp using a separate narrowly scoped Neon role; account-related writes stay on Replit.

**Why:** The user chose a workers.dev test URL, approved direct Neon reads and grant mirroring, postponed the Cloudflare production and login cutover, and chose to keep both Replit and Worker refresh schedules. Worker writes must not use Replit's broad mirror connection. Replit remains the only grant-refresh summary email sender to avoid copying email credentials to Cloudflare or sending duplicate digests.

**How to apply:** Never put the Replit writer connection in the Worker or browser. Verify `current_setting('neon.branch_id')` against the intended branch before writing; an earlier connection unexpectedly pointed to a temporary child branch. The Worker role may only select/insert grants and select/insert/update app metadata, and must have no access to user, session, subscription, or notification tables. Do not switch production traffic, move authentication, or expose private account APIs until the user explicitly approves that migration.

**Worker database driver:** Use `pg` with Hyperdrive and the `nodejs_compat` flag. Bundle with the `workerd` export condition and leave `cloudflare:sockets` external so `pg-cloudflare` selects its Workers TCP socket implementation.

**Why:** Hyperdrive speaks PostgreSQL TCP; Neon’s serverless client uses a different WebSocket transport. Without the `workerd` condition, `pg-cloudflare` resolves to its empty fallback and `pg.Client` fails at runtime.

**How to apply:** Run `npm run build:cloudflare` before uploading the Worker. Keep Replit responsible for summary emails, and let the Worker write only grant rows and refresh metadata. Its daily UTC trigger checks its own last successful refresh and performs a refresh only after 72 hours have elapsed.
