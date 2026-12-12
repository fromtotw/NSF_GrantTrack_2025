---
name: Cloudflare preview and authentication
description: User's staged Cloudflare migration decision and boundary for authentication and production traffic
---

Keep the Cloudflare `workers.dev` site as a public read-only preview. The existing Replit deployment and Replit Auth remain authoritative. The preview reads public grant data directly from Neon through a least-privilege Hyperdrive connection. Replit's authenticated backend mirrors grant refresh writes to Neon with a separate server-only role; account-related writes stay on Replit.

**Why:** The user chose a workers.dev test URL, approved direct Neon reads and server-side grant mirroring, and postponed the Cloudflare production and login cutover.

**How to apply:** Use a read-only Neon role for Cloudflare and a separate least-privilege writer role on Replit's server. Do not switch production traffic, move authentication, or expose private account APIs until the user explicitly approves that migration.
