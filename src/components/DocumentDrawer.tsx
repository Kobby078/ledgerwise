import { useEffect } from 'react'
import {
  Copy,
  Download,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  X,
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
} from '../domain'
import { downloadCreditNotePdf, downloadReceiptPdf } from '../utils/download'
import { Badge } from './Badge'
import { DocumentPreview, PDFButton } from './DocumentPreview'

type DocumentDrawerProps = {
  s: State
  doc: Doc
  error: string
  close: () => void
  onEditDraft: (d: Doc) => void
  onDuplicate: (d: Doc) => void
  onChangeState: (docId: string, next: 'Accepted' | 'Declined' | 'Voided') => void
  onConvertQuote: (docId: string) => void
  onOpenPayment: (d: Doc) => void
  onOpenCredit: (d: Doc) => void
  onReversePayment: (p: Payment) => void
  onOpenPortal: (clientId: string, docId: string) => void
}

export function DocumentDrawer({
  s,
  doc,
  error,
  close,
  onEditDraft,
  onDuplicate,
  onChangeState,
  onConvertQuote,
  onOpenPayment,
  onOpenCredit,
  onReversePayment,
  onOpenPortal,
}: DocumentDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close])

  const docPayments = s.payments.filter((p) => p.invoiceId === doc.id)
  const docCredits = s.credits.filter((c) => c.invoiceId === doc.id)
  const currentBalance = balance(s, doc)
  const currentPaid = paid(s, doc)
  const currentCredited = credited(s, doc)
  const canVoid =
    (doc.state === 'Draft' || doc.state === 'Issued') &&
    currentPaid === 0 &&
    currentCredited === 0

  const handleReceiptDownload = async (p: Payment) => {
    try {
      await downloadReceiptPdf(s, p)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Receipt PDF generation failed.')
    }
  }

  const handleCreditDownload = async (c: Credit) => {
    try {
      await downloadCreditNotePdf(s, c)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Credit note PDF generation failed.')
    }
  }

  return (
    <div
      className="document-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="document-drawer" role="dialog" aria-modal="true" aria-label={doc.number}>
        <div className="drawer-head">
          <div>
            <small>{doc.kind.toUpperCase()} RECORD</small>
            <h2>{doc.number}</h2>
          </div>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              onClick={() => onDuplicate(doc)}
              title="Create a new draft copy of this document"
            >
              <Copy size={15} /> Duplicate
            </button>
            <PDFButton s={s} d={doc} />
            <button
              type="button"
              className="icon-button"
              aria-label="Close document"
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          <div className="document-actions">
            <div className="status-cluster">
              <Badge value={status(s, doc)} />
              {doc.state !== 'Draft' && (
                <span className="snapshot-tag" title="Issued documents freeze business, client and line item snapshots">
                  <ShieldCheck size={14} /> Immutable snapshot
                </span>
              )}
            </div>
            <div className="actions">
              {doc.state === 'Draft' && (
                <button type="button" className="primary" onClick={() => onEditDraft(doc)}>
                  Edit draft
                </button>
              )}
              {doc.kind === 'Quote' && doc.state === 'Issued' && (
                <>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => onChangeState(doc.id, 'Accepted')}
                  >
                    Mark accepted
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => onChangeState(doc.id, 'Declined')}
                  >
                    Mark declined
                  </button>
                </>
              )}
              {doc.kind === 'Quote' && doc.state === 'Accepted' && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => onConvertQuote(doc.id)}
                >
                  Convert to invoice
                </button>
              )}
              {doc.kind === 'Invoice' && currentBalance > 0 && (
                <>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => onOpenPayment(doc)}
                  >
                    Record payment
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => onOpenCredit(doc)}
                  >
                    Credit note
                  </button>
                </>
              )}
              {canVoid && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => onChangeState(doc.id, 'Voided')}
                >
                  Void
                </button>
              )}
              {doc.state !== 'Draft' && doc.state !== 'Voided' && (
                <button
                  type="button"
                  className="link"
                  onClick={() => onOpenPortal(doc.clientId, doc.id)}
                >
                  Client view <ExternalLink size={15} />
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <DocumentPreview s={s} d={doc} />

          {doc.kind === 'Invoice' && (
            <section className="surface history">
              <div className="section-head">
                <div>
                  <h2>Settlement & credit audit log</h2>
                  <p>Append-only payment receipts, reversals and credit notes.</p>
                </div>
              </div>

              {docPayments.map((p) => (
                <div className={`ledger-row ${p.reversed ? 'ledger-reversed' : ''}`} key={p.id}>
                  <div>
                    <div className="ledger-title">
                      <strong>{p.receiptNumber || 'Payment'} · Payment receipt</strong>
                      {p.reversed && <Badge value="Reversed" />}
                    </div>
                    <small>
                      {dateLabel(p.date)} · {p.method}
                      {p.reference ? ` · Ref: ${p.reference}` : ''}
                    </small>
                    {p.reversed && (
                      <small className="reversal-note">
                        Reversed {dateLabel(p.reversed.date)} — {p.reversed.reason}
                      </small>
                    )}
                  </div>
                  <div className="ledger-right">
                    <strong className={`num ${p.reversed ? 'strike' : ''}`}>
                      {money(p.amount)}
                    </strong>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="small-btn"
                        onClick={() => handleReceiptDownload(p)}
                      >
                        <Download size={13} /> Receipt PDF
                      </button>
                      {!p.reversed && (
                        <button
                          type="button"
                          className="link subtle-danger"
                          onClick={() => onReversePayment(p)}
                          title="Append an auditable reversal entry"
                        >
                          <RotateCcw size={13} /> Reverse
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {docCredits.map((c) => (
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
                      onClick={() => handleCreditDownload(c)}
                    >
                      <Download size={13} /> Credit PDF
                    </button>
                  </div>
                </div>
              ))}

              {!docPayments.length && !docCredits.length && (
                <p className="muted-empty">No payments or credit notes recorded on this invoice yet.</p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
