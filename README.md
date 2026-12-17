# Ledgerwise

A refined, local-first business invoicing, quotation, receivables analytics and branded client portal platform built with React, TypeScript, Vite, Lucide and jsPDF. Runs completely free in static demo mode with zero API keys, paid services, Supabase or external accounts required.

## Quick Start

Install Node.js 22 LTS (or `>=20.19.0`) and run:

```sh
npm ci
npm run dev
```

Verify tests, types and production bundle:

```sh
npm test
npm run typecheck
npm run build
```

## Key Capabilities

- **Overview & Receivables Posture**: Signature asymmetric receivables hero with collection progress, overdue attention card, **Receivables Aging** (Current, 1–30d, 31–60d, 60+d), recorded cash activity chart, quick actions and an interactive **Guided Demo Tour**.
- **Document Creation Studio**: Split-screen invoice & quote studio with three visual templates (**Executive**, **Editorial**, **Minimal**), preset catalog quick-add, item reordering, `Net 7/14/30` term shortcuts, integer-pesewa discount/tax calculations, and live A4 preview matching PDF output.
- **Immutable Snapshots & Settlements**: Issuing a document freezes business, client, template and line-item snapshots. Record partial or full payments with sequential receipt numbers (`RCT-XXXX`), issue append-only payment reversals, or apply bounded credit notes (`CN-XXXX`).
- **Formatted PDF Exports**: Download A4 **Invoice/Quote PDFs** (matching selected template), **Payment Receipt PDFs**, and **Credit Note PDFs**.
- **Branded Client Portal**: Standalone customer-facing view (`/portal/:clientId`) with business branding, account summary strip, document tabs, full A4 document inspection, and downloadable PDF invoices, receipts and credit notes.
- **Quotes, Expenses, Recurring & Reports**: Single-use quote-to-invoice conversion, categorized expense tracking, anchor-day recurring schedules (`Jan 31 → Feb 28 → Mar 31`), financial analytics & client collection reports, print layouts, and CSV exports.
- **Industry Presets & Backup Restore**: Switch between **Creative studio** (Forma Creative), **Consulting firm** (Meridian Advisory), and **Field services** (Atlas Field Services); export and validate/restore JSON workspace backups.
- **Optional Zero-Cost Backend Blueprint**: Isolated Neon PostgreSQL schema (`backend/db/schema.sql`) and Cloudflare Workers API blueprint (`backend/worker/`) prepared for future production use without impacting static deployment.

## Browser Verification

Start a production preview (`npm run preview -- --port 4178`), then run:

```sh
BASE_URL=http://127.0.0.1:4178 CHROMIUM_PATH="/path/to/chrome" npm run test:browser
```

Screenshots are saved to `qa-screenshots/` (gitignored). See [DEVELOPMENT_REPORT.md](DEVELOPMENT_REPORT.md) for full verification results, limitations, and deployment instructions for Vercel and Cloudflare Pages.
