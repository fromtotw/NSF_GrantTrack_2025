---
name: Cloudflare preview and authentication
description: User's staged Cloudflare migration decision and boundary for authentication and production traffic
---

Keep the Cloudflare `workers.dev` site as a public read-only preview. The existing Replit deployment and Replit Auth remain authoritative; the preview proxies only public GET APIs and sends account-related routes back to Replit.

**Why:** The user chose a workers.dev test URL while explicitly postponing the Cloudflare cutover and login migration.

**How to apply:** Do not switch production traffic, move authentication, or make the preview use new user-session flows until the user explicitly approves that migration.
