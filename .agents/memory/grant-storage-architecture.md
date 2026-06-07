---
name: Grant storage architecture
description: Where NSF grant data lives and why scheduled refresh requires the DB, not files
---

# Grant storage

Grant data now lives in the PostgreSQL `grants` table (Drizzle/Neon), not in
`data/monthly_grants/*.{csv,json}`. The DB-backed access layer is
`server/services/grantStore.ts` (filter/sort/paginate, stats, fund programs,
months, upsert, last-updated meta). `MemStorage` in `server/storage.ts`
delegates grant reads/writes to `grantStore`. The old file-based `FileManager`
still exists but is no longer the grant source of truth.

**Why the migration happened:** the app relied on an in-app `setInterval` (every
3 days) for refresh, but the dev workflow sleeps when the Repl is idle, so the
timer never fired — data went stale for weeks. A Scheduled Deployment was the fix,
but a Scheduled Deployment runs in a separate ephemeral container: files it
writes are NOT shared with the serving deployment. So file-based storage is
incompatible with scheduled refresh. Moving grants into the shared Postgres DB
makes both the website and a standalone refresh job read/write the same data.

**How to apply:**
- Reliable scheduled data refresh on Replit requires a SHARED store (the DB), not
  the local filesystem. Any "refresh in a Scheduled Deployment" feature must write
  to the DB.
- The standalone refresh entrypoint is `scripts/refresh.ts` (fetch recent NSF
  grants → `grantStore.upsertGrants` (idempotent, onConflictDoNothing by id) →
  `setLastUpdated` → exit). Safe to run concurrently with the app's auto-refresh.
- Staleness is tracked via `app_meta` key `grantsLastUpdated`, not `stats.json`.
- Postgres `ORDER BY ... DESC` puts NULLs first; for date-desc sorting use
  `DESC NULLS LAST` to keep undated grants at the bottom (matches old behavior).
- `cfda_number` can be a comma-separated list (>50 chars) — it's `text`, not a
  short varchar. Widening varchar→text is lossless; `drizzle-kit push` may want to
  truncate, so run `ALTER TABLE ... TYPE text` directly instead.
