---
name: Cloudflare preview and authentication
description: User's staged Cloudflare migration decision and boundary for authentication and production traffic
---

Keep the Cloudflare `workers.dev` site as a public read-only preview. The existing Replit deployment and Replit Auth remain authoritative. The preview may read public grant data directly from Neon through a least-privilege Hyperdrive connection; account-related routes stay on Replit.

**Why:** The user chose a workers.dev test URL, approved direct reads of public data from Neon, and postponed the Cloudflare production and login cutover.

**How to apply:** Use a read-only Neon role scoped to grant data for the Worker. Do not switch production traffic, move authentication, or expose private account APIs until the user explicitly approves that migration.
