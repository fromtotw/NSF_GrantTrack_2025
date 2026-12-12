---
name: Cloudflare preview and authentication
description: User's staged Cloudflare migration decision and boundary for authentication and production traffic
---

Keep the Cloudflare `workers.dev` site as a public read-only preview. The existing Replit deployment and Replit Auth remain authoritative. The preview reads public grant data directly from Neon through a least-privilege Hyperdrive connection. Replit's backend mirrors grant rows and the update timestamp to Neon using a server-only connection; account-related writes stay on Replit.

**Why:** The user chose a workers.dev test URL, approved direct Neon reads and server-side grant mirroring, postponed the Cloudflare production and login cutover, and explicitly approved reusing the existing high-privilege connection because creating a restricted role was unfamiliar.

**How to apply:** Never put the Replit writer connection in the Worker or browser. Verify `current_setting('neon.branch_id')` against the intended branch before writing; an earlier connection unexpectedly pointed to a temporary child branch. Prefer a least-privilege writer when available. Cloudflare must use a separate read-only role limited to grants and app metadata. Do not switch production traffic, move authentication, or expose private account APIs until the user explicitly approves that migration.
