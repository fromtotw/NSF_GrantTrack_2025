# Threat Model

## Project Overview

This project is a public-facing NSF grants explorer with a React frontend and an Express/Node.js backend. In production it serves public grant-search APIs, user account and subscription features, payment flows, and automated email/AI-driven notification features backed by PostgreSQL and third-party services such as Replit Auth, Google/Apple OAuth, Square, Stripe, Gemini, OpenAI, and email providers.

## Assets

- **User accounts and session state** — authenticated user identities, admin status, trial/subscription state, and session cookies. Compromise would let an attacker impersonate users or gain paid/admin access.
- **User profile and notification data** — email addresses, saved keywords, notification subscriptions, and agent settings. This data can reveal research interests and is directly usable for spam or unauthorized outbound email activity.
- **Payment and subscription state** — subscription status, customer IDs, webhook processing state, and checkout metadata. Tampering here can grant paid access without payment or disrupt billing.
- **Application-funded external integrations** — Square, Stripe, Gemini, OpenAI, Resend/Mailgun/SMTP and NSF API usage. Public abuse can turn exposed routes into cost, reputation, or quota exhaustion events.
- **Grant dataset and refresh pipeline** — grant records, refresh metadata, and scheduled processing. Untrusted triggering of expensive jobs can degrade availability and increase third-party API usage.
- **Application secrets** — database credentials, session secret, OAuth secrets, API keys, and webhook secrets. Exposure would enable broad compromise.

## Trust Boundaries

- **Browser to Express API** — all client input is untrusted. Every mutating route must enforce authentication/authorization and validate request bodies.
- **Authenticated user to privileged user/admin features** — regular users, subscribers, and administrators have different permissions. Admin actions must be enforced server-side, not merely hidden in the UI.
- **Express API to PostgreSQL** — the server can read and mutate user, subscription, and notification records. Broken route protection directly translates into database impact.
- **Express API to third-party providers** — payment gateways, OAuth providers, AI APIs, and email providers trust the server’s credentials. Public routes that trigger these integrations can create billing, spam, or spoofing risk.
- **External webhook senders to Express API** — webhook endpoints must verify authenticity before changing subscription state.
- **Dev-only tooling to production runtime** — Vite middleware and local-only conveniences should be considered out of scope unless a production path reaches them.

## Scan Anchors

- Production backend entry point: `server/index.ts`
- Main route registration and many public endpoints: `server/routes.ts`
- Auth/session boundary: `server/replitAuth.ts`, `server/middleware/auth.ts`, `server/routes/auth.ts`
- Highest-risk code areas: `server/routes/admin.ts`, `server/routes/payments.ts`, `server/services/agentService.ts`, `server/services/squareService.ts`
- Public surfaces: grant APIs, auth initiation/callback routes, payment webhook, and several operational POST routes under `/api/*`
- Authenticated surfaces: `/api/payments/create-checkout-session`, `/api/payments/subscription`, `/api/notification-subscriptions/*`, `/api/auth/user`
- Dev-only surface usually to ignore: `server/vite.ts`

## Threat Categories

### Spoofing

The application trusts several identity and event sources: Replit Auth sessions, legacy custom session cookies, Google/Apple OAuth callbacks, and payment webhooks. The backend must validate those identities on every protected request and must reject unsigned or improperly scoped webhook/event traffic before any subscription or account state changes occur.

### Tampering

This app exposes multiple state-changing operations: subscription changes, notification settings, agent configuration, grant refresh jobs, and admin actions. Because the deployment is public, every mutating endpoint must enforce server-side authorization and strict input validation so outside callers cannot alter account state, trigger jobs, or reconfigure email/AI behavior.

### Information Disclosure

The application stores user emails, keywords, notification subscriptions, and subscription state in PostgreSQL and returns some of that data through profile/admin routes. Responses and logs must be scoped to the intended user or admin, and public endpoints must not expose other users’ account or configuration data.

### Denial of Service

The backend can trigger expensive work: full historical fetches, grant refreshes, AI analysis, outbound email sends, and third-party API calls. Publicly reachable routes must prevent unauthenticated or unbounded triggering of these jobs, or attackers can consume quotas, send large amounts of outbound traffic, or degrade service availability.

### Elevation of Privilege

The most important privilege boundary is between anonymous users, authenticated users, subscribers, and admins. Administrative and billing-related routes must be protected server-side; otherwise an unauthenticated internet user could read private account data, grant admin rights, or modify subscription state directly.
