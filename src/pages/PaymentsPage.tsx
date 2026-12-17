import { useState } from 'react'
import { Download, FileMinus2, RotateCcw, Search, Wallet } from 'lucide-react'
import {
  type Credit,
  type Payment,
  type State,
  PAYMENT_METHODS,
  csv,
  dateLabel,
  money,
} from '../domain'
import { downloadBlob, downloadCreditNotePdf, downloadReceiptPdf } from '../utils/download'
import { Badge } from '../components/Badge'
import { EmptyState } from '../components/EmptyState'

export function PaymentsPage({
  s,
  onOpenInvoice,
  onReversePayment,
}: {
  s: State
  onOpenInvoice: (invoiceId: string) => void
  onReversePayment: (p: Payment) => void
}) {
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('All')
  const [busyId, setBusyId] = useState<string | null>(null)

  const lookup = (docId: string) => s.docs.find((d) => d.id === docId)
  const query = search.trim().toLowerCase()

  const filteredPayments = s.payments.filter((p) => {
    if (methodFilter !== 'All' && p.method !== methodFilter) return false
    if (!query) return true
    const inv = lookup(p.invoiceId)
    const haystack =
      `${p.receiptNumber || ''} ${inv?.number || ''} ${inv?.client.name || ''} ${p.reference} ${p.method}`.toLowerCase()
    return haystack.includes(query)
  })

  const filteredCredits = s.credits.filter((c) => {
    if (!query) return true
    const inv = lookup(c.invoiceId)
    const haystack =
      `${c.number} ${inv?.number || ''} ${inv?.client.name || ''} ${c.reason}`.toLowerCase()
    return haystack.includes(query)
  })

  const activeReceived = filteredPayments
    .filter((p) => !p.reversed)
    .reduce((sum, p) => sum + p.amount, 0)

  const handleReceiptPdf = async (p: Payment) => {
    try {
      setBusyId(p.id)
      await downloadReceiptPdf(s, p)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Receipt PDF failed.')
    } finally {
      setBusyId(null)
    }
  }

  const handleCreditPdf = async (c: Credit) => {
    try {
      setBusyId(c.id)
      await downloadCreditNotePdf(s, c)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Credit note PDF failed.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Payment receipts</h2>
            <p>
              Bookkeeping records only — no live payment gateway connected. Active total:{' '}
              <strong className="num">{money(activeReceived)}</strong>
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              downloadBlob(
                'ledgerwise-payments.csv',
                '\ufeff' +
                  csv([
                    ['Receipt', 'Invoice', 'Client', 'Date', 'Method', 'Reference', 'Status', 'Amount GHS'],
                    ...filteredPayments.map((p) => {
                      const inv = lookup(p.invoiceId)
                      return [
                        p.receiptNumber || p.id,
                        inv?.number || p.invoiceId,
                        inv?.client.name || '',
                        p.date,
                        p.method,
                        p.reference,
                        p.reversed ? 'Reversed' : 'Settled',
                        p.amount / 100,
                      ]
                    }),
                  ]),
              )
            }
          >
            <Download size={15} /> Export CSV
          </button>
        </div>

        <div className="toolbar">
          <label className="search">
            <Search size={16} aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipts, invoice #, client or reference…"
            />
          </label>
          <select
            aria-label="Filter by payment method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="All">All methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {!filteredPayments.length ? (
          <EmptyState
            icon={Wallet}
            title="No payment receipts found"
            description="Open any issued invoice to record a partial or full payment receipt."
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
                  <th>Reference</th>
                  <th>Status</th>
                  <th className="num-col">Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p) => {
                  const inv = lookup(p.invoiceId)
                  return (
                    <tr key={p.id} className={p.reversed ? 'row-muted' : ''}>
                      <td>
                        <strong>{p.receiptNumber || '—'}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="link compact-link"
                          onClick={() => onOpenInvoice(p.invoiceId)}
                        >
                          {inv?.number || p.invoiceId}
                        </button>
                        <small>{inv?.client.name}</small>
                      </td>
                      <td>{dateLabel(p.date)}</td>
                      <td>{p.method}</td>
                      <td>{p.reference || '—'}</td>
                      <td>
                        <Badge value={p.reversed ? 'Reversed' : 'Settled'} />
                      </td>
                      <td className={`num num-col ${p.reversed ? 'strike' : ''}`}>
                        {money(p.amount)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="small-btn"
                            disabled={busyId === p.id}
                            onClick={() => handleReceiptPdf(p)}
                          >
                            <Download size={13} /> Receipt PDF
                          </button>
                          {!p.reversed && (
                            <button
                              type="button"
                              className="icon-button"
                              title="Reverse payment (append-only audit)"
                              aria-label={`Reverse ${p.receiptNumber || 'payment'}`}
                              onClick={() => onReversePayment(p)}
                            >
                              <RotateCcw size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Credit notes</h2>
            <p>Bounded adjustments applied against unsettled invoice balances.</p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              downloadBlob(
                'ledgerwise-credits.csv',
                '\ufeff' +
                  csv([
                    ['Credit Note', 'Invoice', 'Client', 'Date', 'Reason', 'Amount GHS'],
                    ...filteredCredits.map((c) => {
                      const inv = lookup(c.invoiceId)
                      return [
                        c.number,
                        inv?.number || c.invoiceId,
                        inv?.client.name || '',
                        c.date,
                        c.reason,
                        c.amount / 100,
                      ]
                    }),
                  ]),
              )
            }
          >
            <Download size={15} /> Export CSV
          </button>
        </div>

        {!filteredCredits.length ? (
          <EmptyState
            icon={FileMinus2}
            title="No credit notes recorded"
            description="Credit notes can be issued from any invoice with an open balance."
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
                  <th>PDF</th>
                </tr>
              </thead>
              <tbody>
                {filteredCredits.map((c) => {
                  const inv = lookup(c.invoiceId)
                  return (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.number}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="link compact-link"
                          onClick={() => onOpenInvoice(c.invoiceId)}
                        >
                          {inv?.number || c.invoiceId}
                        </button>
                        <small>{inv?.client.name}</small>
                      </td>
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
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
