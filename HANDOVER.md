# Ledgerwise — Antigravity handover
## Architecture
- src/domain.ts — pure typed operations, integer minor unit calculation, immutable invoice/quote snapshots, transitions, settlement, credit notes, recurring schedules, CSV and metrics.
- src/seed.ts — three preset businesses, localStorage persistence.
- src/Documents.tsx — interactive two-panel document editor, professional preview, dynamic PDF trigger.
- src/pdf.ts — actual A4 PDF creation via jsPDF; page wrapping, header/footer, historical snapshot and outstanding balances.
- src/main.tsx — admin SPA, invoice drawer, client portal, ledgers, reports, settings.
- src/style.css — navy/blue financial identity, dark sidebar, asymmetric receivables hero, responsive studio and client views.
- tests/domain.test.ts, scripts/smoke.mjs — regression tests and visual smoke.
- vercel.json, public/_redirects and public/_headers — static hosting configuration.

## Priorities for refinement
1. Run npm ci, npm test, npm run typecheck, npm run build and browser smoke; inspect every route, drawer, form and PDF at 1440/1280/820/390px, including long descriptions, long client names, high quantities, empty and corrupt localStorage. Confirm directly loaded routes and download behavior after actual hosting. Existing smoke only measures page overflow and selected workflows; add component tests, keyboard accessibility, focus management, screen-reader labels and error handling.
2. Preserve the distinct visual language: navy/blue, asymmetric receivables hero, live document studio and separate client portal. Avoid reverting to generic matching KPI cards. Consider stronger document-centric workspace navigation, guided walkthrough, richer empty states, microinteractions respecting reduced motion, and tasteful template options.
3. Financial integrity: domain uses integer minor units and validates balance; review rounding rules and safe limits, currency handling, item rate validation, tax and credit semantics, issued date/number rules and historical profile snapshots. Demo is not tax-compliant or accounting-grade. Add explicit payment reversal and refund flows only with auditable append-only entries and correct business rules. Add recurring anchor-day policy (currently month-end clamps then advances from the clamped date), reminders, and idempotent scheduling. No automatic sending or payments for local demo.
4. PDF polish: embed a suitable licensed Unicode font if necessary, handle extreme document totals/long names/addresses with wrapping and pagination, verify with real PDF readers and test varied templates. Current credit notes appear as ledger records rather than independent PDF documents. Add quote/invoice templates, receipt PDF, optional credit note PDF if useful.
5. Refactor main.tsx into pages, domain, repository adapter, shared form/dialog components. Validate schemas, add import/restore, migrations and conflict-safe storage. Local cross-tab refresh is best effort and does not guarantee concurrent writes. Demo portal is deliberately unauthenticated and not shareable across devices; clearly label it. Do not put actual financial data in public demo.
6. Production option: Neon PostgreSQL and Cloudflare Workers only if their current eligible free plans fit the desired use. Reserve Supabase for existing apps. Require secure authenticated sessions, tenant/client authorization, secure portal access, atomic settlement/credit/quote conversion/numbering/idempotency, rate limits, audit logs, migrations and transactional tests. Server controls document totals and payment statuses; no real payment gateway until approved separately. No paid plans, trials, billing-backed products or silent quota upgrades.
7. Preserve local demo option with three presets. Deploy static build to an eligible zero-cost provider after QA; verify current terms. Record published URL and actual testing separately.

## Acceptance
Client create > draft > issue > partial payment > credit > correct outstanding > PDF download > portal view. Quote issue > accept > convert once > edit draft. Expense adds to cash out. Recurring draft generates once per due period and advances schedule. CSV and backup download; profile changes leave issued snapshots intact. All routes responsive and reloadable, destructive confirmation and demo reset. Document remaining limitations accurately.
