# Ledgerwise — Optional Zero-Cost Backend Architecture (Neon PostgreSQL + Cloudflare Workers)

Ledgerwise runs **100% locally in static demo mode** out of the box on Vercel or Cloudflare Pages with **zero backend cost**.

When you are ready to promote Ledgerwise from a local-first portfolio showcase to a multi-user, persistent SaaS deployment, this `backend/` folder provides a zero-cost production architecture blueprint using **Neon PostgreSQL (Free Tier)** and **Cloudflare Workers (Free Plan)**.

## Why This Stack
- **Zero baseline cost**: Cloudflare Workers Free Plan + Neon Free Tier (no Supabase required, no automatic paid upgrades).
- **Server-controlled financial integrity**: All totals, sequential numbering (`tenant_sequences`), bounded payment settlement, append-only payment reversals (`payment_reversals`), credit notes, and recurring idempotency (`last_generated_for`) live inside PostgreSQL transactions.
- **No external payment processor**: Payments remain bookkeeping records until an approved gateway is separately integrated.

## Files Included
- `db/schema.sql` — Complete PostgreSQL DDL with integer minor-unit (`BIGINT`) amounts, JSONB immutable document snapshots (`business_snapshot`, `client_snapshot`, `items_snapshot`), append-only reversal and audit log tables, and scoped portal tokens.
- `worker/wrangler.jsonc` — Cloudflare Workers configuration with `compatibility_date: "2026-12-17"` and `observability.enabled` + `observability.traces.enabled` enabled.
- `worker/src/index.ts` — Typed Worker API entrypoint featuring CORS, structured JSON logging, Web Crypto HMAC-SHA256 timing-safe token verification, and route guards.

## Setup Steps (Optional)
1. Create a free Neon PostgreSQL project and apply `backend/db/schema.sql`.
2. In `backend/worker`, run `npm install`.
3. Configure Wrangler secrets (never commit secrets to Git):
   ```sh
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put SESSION_SIGNING_KEY
   npx wrangler secret put PORTAL_SIGNING_KEY
   ```
4. Set `ALLOWED_ORIGIN` in `wrangler.jsonc` to your static frontend URL and deploy with `npx wrangler deploy`.
5. Set `VITE_LEDGERWISE_API_URL` in your static frontend environment only after wiring the transactional query handlers in `worker/src/index.ts`.
