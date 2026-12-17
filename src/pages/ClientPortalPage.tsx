import { useState } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  Download,
  FileMinus2,
  FileText,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldAlert,
  Wallet,
} from 'lucide-react'
import {
  type Credit,
  type Doc,
  type Payment,
  type State,
  balance,
  credited,
  dateLabel,
  money,
  paid,
  status,
  totals,
} from '../domain'
import { downloadCreditNotePdf, downloadDocumentPdf, downloadReceiptPdf } from '../utils/download'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { Badge } from '../components/Badge'
import { DocumentPreview, PDFButton } from '../components/DocumentPreview'
import { EmptyState } from '../components/EmptyState'

type PortalTab = 'all' | 'invoices' | 'quotes' | 'receipts' | 'credits'

export function ClientPortalPage({
  s,
  clientId,
  docId,
  onNavigate,
}: {
  s: State
  clientId: string
  docId?: string
  onNavigate: (path: string) => void
}) {
  const [tab, setTab] = useState<PortalTab>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  const client = s.clients.find((c) => c.id === clientId)
  const docs = s.docs.filter(
    (d) => d.clientId === client?.id && d.state !== 'Draft' && d.state !== 'Voided',
  )
  const portalDoc = docId ? docs.find((d) => d.id === docId) : undefined
  const clientPayments = s.payments.filter((p) => docs.some((d) => d.id === p.invoiceId))
  const clientCredits = s.credits.filter((c) => docs.some((d) => d.id === c.invoiceId))

  const outstandingBalance = docs.reduce((sum, d) => sum + balance(s, d), 0)
  const paidToDate = clientPayments
    .filter((p) => !p.reversed)
    .reduce((sum, p) => sum + p.amount, 0)
  const openInvoicesCount = docs.filter((d) => d.kind === 'Invoice' && balance(s, d) > 0).length
  const activeQuotesCount = docs.filter(
    (d) => d.kind === 'Quote' && (d.state === 'Issued' || d.state === 'Accepted'),
  ).length

  const initials = (s.business.name || 'LW')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const lookup = (id: string) => docs.find((d) => d.id === id)

  const filteredDocs = docs.filter((d) => {
    if (tab === 'invoices') return d.kind === 'Invoice'
    if (tab === 'quotes') return d.kind === 'Quote'
    return true
  })

  const handleQuickPdf = async (d: Doc) => {
    try {
      setBusyId(d.id)
      await downloadDocumentPdf(s, d)
    } finally {
      setBusyId(null)
    }
  }

  const handleReceiptPdf = async (p: Payment) => {
    try {
      setBusyId(p.id)
      await downloadReceiptPdf(s, p)
    } finally {
      setBusyId(null)
    }
  }

  const handleCreditPdf = async (c: Credit) => {
    try {
      setBusyId(c.id)
      await downloadCreditNotePdf(s, c)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="portal">
      {/* Slim demo switcher utility bar */}
      <div className="portal-utility">
        <div className="portal-utility-inner">
          <span className="portal-demo-badge">
            <ShieldAlert size={13} /> LOCAL CLIENT PORTAL PREVIEW · NOT AUTHENTICATED
          </span>
          <div className="portal-utility-controls">
            <label className="portal-switcher">
              <span>Viewing as:</span>
              <select
                aria-label="Preview client portal as"
                value={client?.id || ''}
                onChange={(e) => onNavigate(`/portal/${e.target.value}`)}
              >
                {s.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="portal-return-btn"
              onClick={() => onNavigate('/clients')}
            >
              Return to workspace
            </button>
          </div>
        </div>
      </div>

      {/* Branded Business Header */}
      <header className="portal-header">
        <div className="portal-header-inner">
          <div className="portal-identity">
            <span className="portal-monogram" aria-hidden="true">
              {initials}
            </span>
            <div>
              <strong className="portal-biz-name">{s.business.name}</strong>
              {s.business.tagline && <small>{s.business.tagline}</small>}
            </div>
          </div>
          <div className="portal-contact-strip">
            <span>
              <Mail size={14} aria-hidden="true" /> {s.business.email}
            </span>
            {s.business.phone && (
              <span>
                <Phone size={14} aria-hidden="true" /> {s.business.phone}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="portal-main">
        {!client ? (
          <section className="surface">
            <h1>Client portal unavailable</h1>
            <EmptyState
              title="This client record was not found in your local browser workspace"
              description="Local demo links are scoped to the browser session where records were created."
              actionLabel="Return to clients"
              onAction={() => onNavigate('/clients')}
            />
          </section>
        ) : (
          <>
            <section className="portal-hero">
              <div className="portal-hero-left">
                <span className="pill-light">CLIENT ACCOUNT PORTAL</span>
                <h1>Welcome, {client.name}</h1>
                <p>
                  {client.contact ? `Prepared for ${client.contact} · ` : ''}
                  Access your issued invoices, proposals, payment receipts and credit notes from{' '}
                  {s.business.name}.
                </p>
              </div>
              <div className="portal-hero-balance">
                <small>OUTSTANDING BALANCE</small>
                <h2 className="num">
                  <AnimatedMoney value={outstandingBalance} />
                </h2>
                <span className="portal-balance-sub">
                  {openInvoicesCount === 0
                    ? 'All issued invoices settled'
                    : `${openInvoicesCount} open ${openInvoicesCount === 1 ? 'invoice' : 'invoices'}`}
                </span>
              </div>
            </section>

            {/* Account Summary Strip */}
            <div className="portal-strip">
              <div className="portal-metric">
                <small>Paid to date</small>
                <strong className="num">{money(paidToDate)}</strong>
              </div>
              <div className="portal-metric">
                <small>Issued documents</small>
                <strong className="num">{docs.length}</strong>
              </div>
              <div className="portal-metric">
                <small>Active quotes</small>
                <strong className="num">{activeQuotesCount}</strong>
              </div>
              <div className="portal-metric">
                <small>Credits applied</small>
                <strong className="num">
                  {money(clientCredits.reduce((sum, c) => sum + c.amount, 0))}
                </strong>
              </div>
            </div>

            {portalDoc ? (
              <section className="portal-doc">
                <div className="portal-doc-bar">
                  <button
                    type="button"
                    className="link"
                    onClick={() => onNavigate(`/portal/${client.id}`)}
                  >
                    <ArrowLeft size={15} /> All documents
                  </button>
                  <div className="actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => window.print()}
                    >
                      <Printer size={15} /> Print
                    </button>
                    <PDFButton s={s} d={portalDoc} variant="primary" />
                  </div>
                </div>

                <DocumentPreview s={s} d={portalDoc} />

                {portalDoc.kind === 'Invoice' && (
                  <section className="surface portal-doc-settlement">
                    <div className="section-head">
                      <div>
                        <h2>Settlements & receipts for {portalDoc.number}</h2>
                        <p>
                          Paid: <strong className="num">{money(paid(s, portalDoc))}</strong> ·
                          Credits: <strong className="num">{money(credited(s, portalDoc))}</strong>{' '}
                          · Remaining:{' '}
                          <strong className="num">{money(balance(s, portalDoc))}</strong>
                        </p>
                      </div>
                    </div>

                    {s.payments
                      .filter((p) => p.invoiceId === portalDoc.id)
                      .map((p) => (
                        <div className="ledger-row" key={p.id}>
                          <div>
                            <div className="ledger-title">
                              <strong>{p.receiptNumber || 'Payment receipt'}</strong>
                              {p.reversed && <Badge value="Reversed" />}
                            </div>
                            <small>
                              {dateLabel(p.date)} · {p.method}
                              {p.reference ? ` · Ref: ${p.reference}` : ''}
                            </small>
                          </div>
                          <div className="ledger-right">
                            <strong className={`num ${p.reversed ? 'strike' : ''}`}>
                              {money(p.amount)}
                            </strong>
                            <button
                              type="button"
                              className="small-btn"
                              disabled={busyId === p.id}
                              onClick={() => handleReceiptPdf(p)}
                            >
                              <Download size={13} /> Receipt PDF
                            </button>
                          </div>
                        </div>
                      ))}

                    {s.credits
                      .filter((c) => c.invoiceId === portalDoc.id)
                      .map((c) => (
                        <div className="ledger-row" key={c.id}>
                          <div>
                            <strong>{c.number} · Credit note</strong>
                            <small>
                              {dateLabel(c.date)} · {c.reason}
                            </small>
                          </div>
                          <div className="ledger-right">
                            <strong className="num">−{money(c.amount)}</strong>
                            <button
                              type="button"
                              className="small-btn"
                              disabled={busyId === c.id}
                              onClick={() => handleCreditPdf(c)}
                            >
                              <Download size={13} /> Credit PDF
                            </button>
                          </div>
                        </div>
                      ))}

                    {!s.payments.some((p) => p.invoiceId === portalDoc.id) &&
                      !s.credits.some((c) => c.invoiceId === portalDoc.id) && (
                        <p className="muted-empty">
                          No payments or credits have been recorded for this invoice yet.
                        </p>
                      )}
                  </section>
                )}
              </section>
            ) : (
              <section className="surface">
                <div className="tabs" role="tablist" aria-label="Portal sections">
                  {[
                    { id: 'all', label: 'All documents', count: docs.length },
                    {
                      id: 'invoices',
                      label: 'Invoices',
                      count: docs.filter((d) => d.kind === 'Invoice').length,
                    },
                    {
                      id: 'quotes',
                      label: 'Quotes',
                      count: docs.filter((d) => d.kind === 'Quote').length,
                    },
                    { id: 'receipts', label: 'Payment receipts', count: clientPayments.length },
                    { id: 'credits', label: 'Credit notes', count: clientCredits.length },
                  ].map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      role="tab"
                      aria-selected={tab === item.id}
                      className={tab === item.id ? 'tab-active' : ''}
                      onClick={() => setTab(item.id as PortalTab)}
                    >
                      {item.label}
                      <span className="tab-count">{item.count}</span>
                    </button>
                  ))}
                </div>

                {(tab === 'all' || tab === 'invoices' || tab === 'quotes') &&
                  (!filteredDocs.length ? (
                    <EmptyState
                      icon={FileText}
                      title="No issued documents in this section"
                      description="Issued invoices and proposals will appear here automatically."
                    />
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Document</th>
                            <th>Issued</th>
                            <th>Due / valid</th>
                            <th>Status</th>
                            <th className="num-col">Balance</th>
                            <th className="num-col">Total</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredDocs.map((d) => (
                            <tr key={d.id}>
                              <td>
                                <strong>{d.number}</strong>
                                <small>{d.kind}</small>
                              </td>
                              <td>{dateLabel(d.issued)}</td>
                              <td>{dateLabel(d.due)}</td>
                              <td>
                                <Badge value={status(s, d)} />
                              </td>
                              <td className="num num-col muted-num">
                                {d.kind === 'Invoice' ? money(balance(s, d)) : '—'}
                              </td>
                              <td className="num num-col">{money(totals(d).total)}</td>
                              <td>
                                <div className="row-actions">
                                  <button
                                    type="button"
                                    className="link compact-link"
                                    onClick={() => onNavigate(`/portal/${client.id}/${d.id}`)}
                                  >
                                    View <ChevronRight size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    className="small-btn"
                                    disabled={busyId === d.id}
                                    onClick={() => handleQuickPdf(d)}
                                  >
                                    <Download size={13} /> PDF
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}

                {tab === 'receipts' &&
                  (!clientPayments.length ? (
                    <EmptyState
                      icon={Wallet}
                      title="No payment receipts yet"
                      description="Once payments are recorded against your invoices, downloadable receipts appear here."
                    />
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Receipt</th>
                            <th>Invoice</th>
                            <th>Date</th>
                            <th>Method</th>
                            <th>Status</th>
                            <th className="num-col">Amount</th>
                            <th>Download</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clientPayments.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <strong>{p.receiptNumber || '—'}</strong>
                              </td>
                              <td>{lookup(p.invoiceId)?.number || p.invoiceId}</td>
                              <td>{dateLabel(p.date)}</td>
                              <td>{p.method}</td>
                              <td>
                                <Badge value={p.reversed ? 'Reversed' : 'Settled'} />
                              </td>
                              <td className={`num num-col ${p.reversed ? 'strike' : ''}`}>
                                {money(p.amount)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="small-btn"
                                  disabled={busyId === p.id}
                                  onClick={() => handleReceiptPdf(p)}
                                >
                                  <Download size={13} /> Receipt PDF
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}

                {tab === 'credits' &&
                  (!clientCredits.length ? (
                    <EmptyState
                      icon={FileMinus2}
                      title="No credit notes issued"
                      description="Account adjustments and credit notes appear here with downloadable PDFs."
                    />
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Credit note</th>
                            <th>Invoice</th>
                            <th>Date</th>
                            <th>Reason</th>
                            <th className="num-col">Amount</th>
                            <th>Download</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clientCredits.map((c) => (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.number}</strong>
                              </td>
                              <td>{lookup(c.invoiceId)?.number || c.invoiceId}</td>
                              <td>{dateLabel(c.date)}</td>
                              <td className="wrap-cell">{c.reason}</td>
                              <td className="num num-col">{money(c.amount)}</td>
                              <td>
                                <button
                                  type="button"
                                  className="small-btn"
                                  disabled={busyId === c.id}
                                  onClick={() => handleCreditPdf(c)}
                                >
                                  <Download size={13} /> Credit PDF
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
              </section>
            )}

            {/* Business Contact & Demo Notice Footer */}
            <section className="portal-footer-card">
              <div>
                <div className="portal-footer-brand">
                  <Landmark size={16} /> <strong>{s.business.name}</strong>
                </div>
                <p>
                  <MapPin size={13} /> {s.business.address}
                </p>
                {s.business.paymentInstructions && (
                  <small>{s.business.paymentInstructions}</small>
                )}
              </div>
              <div className="portal-disclaimer">
                <strong>Local portfolio demonstration</strong>
                <p>
                  This client portal runs exclusively in your browser without authentication, live
                  payment processing or cross-device sync. Do not enter confidential or real
                  financial details.
                </p>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
