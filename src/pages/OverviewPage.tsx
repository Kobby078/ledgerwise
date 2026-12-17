import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleDollarSign,
  Clock,
  Compass,
  ExternalLink,
  Files,
  Repeat2,
  Users,
} from 'lucide-react'
import {
  type Doc,
  type DocumentKind,
  type State,
  balance,
  cashSeries,
  issuedInvoices,
  metrics,
  money,
  receivablesAging,
  today,
} from '../domain'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CashActivityChart, ReceivablesAgingPanel } from '../components/Charts'
import { DocumentTable } from '../components/DocumentTable'

export function OverviewPage({
  s,
  period,
  onPeriodChange,
  onNavigate,
  onCreateDoc,
  onAddClient,
  onOpenDoc,
  onReviewOverdue,
  onStartTour,
}: {
  s: State
  period: string
  onPeriodChange: (p: string) => void
  onNavigate: (path: string) => void
  onCreateDoc: (kind: DocumentKind) => void
  onAddClient: () => void
  onOpenDoc: (d: Doc) => void
  onReviewOverdue: () => void
  onStartTour: () => void
}) {
  const m = metrics(s)
  const invoices = issuedInvoices(s)
  const outstandingDocs = invoices.filter((d) => balance(s, d) > 0)
  const recent = s.docs.slice().sort((a, b) => b.issued.localeCompare(a.issued)).slice(0, 6)
  const periodDays = Number(period)
  const from = today(1 - periodDays)
  const now = today()
  const cashIn = s.payments
    .filter((p) => !p.reversed && p.date >= from && p.date <= now)
    .reduce((sum, p) => sum + p.amount, 0)
  const cashOut = s.expenses
    .filter((e) => e.date >= from && e.date <= now)
    .reduce((sum, e) => sum + e.amount, 0)
  const series = cashSeries(s, periodDays)
  const aging = receivablesAging(s)

  return (
    <>
      <div className="overview-grid">
        <section className="balance-hero">
          <div className="hero-art" aria-hidden="true">
            <div />
            <div />
            <div />
          </div>
          <div className="hero-head">
            <span className="hero-label">
              <CircleDollarSign size={16} /> TOTAL RECEIVABLES
            </span>
            <span className="hero-period">All issued invoices</span>
          </div>
          <h2 className="num">
            <AnimatedMoney value={m.outstanding} />
          </h2>
          <p>
            {outstandingDocs.length}{' '}
            {outstandingDocs.length === 1 ? 'invoice' : 'invoices'} with an unsettled balance
          </p>
          <div className="hero-progress-label">
            <span>Collection progress</span>
            <strong className="num">{m.collectionRate}% collected</strong>
          </div>
          <div className="hero-progress" role="progressbar" aria-valuenow={m.collectionRate} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${m.collectionRate}%` }} />
          </div>
          <div className="hero-bottom">
            <div>
              <small>Net invoiced</small>
              <strong className="num">
                <AnimatedMoney value={m.billed} />
              </strong>
            </div>
            <div>
              <small>Received</small>
              <strong className="num">
                <AnimatedMoney value={m.received} />
              </strong>
            </div>
            <button
              type="button"
              className="hero-button"
              onClick={() => onNavigate('/invoices')}
              aria-label="View invoices"
            >
              <ArrowUpRight size={21} />
            </button>
          </div>
        </section>

        <section className="focus-card">
          <div className="focus-head-row">
            <div className="focus-icon" aria-hidden="true">
              <Clock size={21} />
            </div>
            <span className="focus-pill">ACTION REQUIRED</span>
          </div>
          <h2>Needs attention</h2>
          <div className="focus-amount num">
            <AnimatedMoney value={m.overdue} />
          </div>
          <p>Overdue receivables past invoice due date</p>
          <div className="focus-foot">
            <span>
              {m.overdueCount} overdue {m.overdueCount === 1 ? 'invoice' : 'invoices'}
            </span>
            <button type="button" className="link" onClick={onReviewOverdue}>
              Review <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>

      <ReceivablesAgingPanel buckets={aging} onSelectOverdue={onReviewOverdue} />

      <div className="insight-grid">
        <CashActivityChart
          data={series}
          cashIn={cashIn}
          cashOut={cashOut}
          period={period}
          onPeriodChange={onPeriodChange}
        />

        <section className="surface quick-panel">
          <div className="section-head">
            <div>
              <h2>Quick actions</h2>
              <p>Jump straight into core workflows</p>
            </div>
          </div>
          {[
            {
              text: 'Take guided demo tour',
              sub: 'Step through studio, receipts & portal',
              Icon: Compass,
              run: onStartTour,
            },
            {
              text: 'Create a quote',
              sub: 'Prepare a proposal and convert later',
              Icon: Files,
              run: () => onCreateDoc('Quote'),
            },
            {
              text: 'Add a client',
              sub: 'Register a new billing relationship',
              Icon: Users,
              run: onAddClient,
            },
            {
              text: 'Preview client portal',
              sub: 'Inspect the branded customer view',
              Icon: ExternalLink,
              run: () => onNavigate(`/portal/${s.clients[0]?.id || ''}`),
            },
            {
              text: 'Recurring schedules',
              sub: 'Manage retainer drafts & billing dates',
              Icon: Repeat2,
              run: () => onNavigate('/recurring'),
            },
          ].map((a) => (
            <button type="button" className="quick-action" key={a.text} onClick={a.run}>
              <span className="quick-icon" aria-hidden="true">
                <a.Icon size={18} />
              </span>
              <span>
                <strong>{a.text}</strong>
                <small>{a.sub}</small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ))}
        </section>
      </div>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Recent documents</h2>
            <p>Latest invoices and proposals across {s.business.name}</p>
          </div>
          <button type="button" className="secondary" onClick={() => onNavigate('/invoices')}>
            View all invoices <ChevronRight size={16} />
          </button>
        </div>
        <DocumentTable
          s={s}
          rows={recent}
          onOpen={onOpenDoc}
          emptyTitle="No documents yet"
          emptyDescription="Create your first invoice or quote in the Document Studio."
          emptyActionLabel="New invoice"
          onEmptyAction={() => onCreateDoc('Invoice')}
        />
      </section>
    </>
  )
}
