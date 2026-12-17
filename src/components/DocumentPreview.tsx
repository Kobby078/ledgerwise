import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import {
  type Doc,
  type DocTemplate,
  type State,
  balance,
  credited,
  dateLabel,
  lineTotal,
  money,
  paid,
  status,
  totals,
} from '../domain'
import { downloadDocumentPdf } from '../utils/download'
import { Badge } from './Badge'

export const TEMPLATE_OPTIONS: {
  id: DocTemplate
  name: string
  tagline: string
}[] = [
  { id: 'executive', name: 'Executive', tagline: 'Navy header & cobalt balance card' },
  { id: 'editorial', name: 'Editorial', tagline: 'Classic letterhead & warm gold rule' },
  { id: 'minimal', name: 'Minimal', tagline: 'Swiss hairline grid & crisp slate' },
]

export function PDFButton({
  s,
  d,
  label = 'Download PDF',
  variant = 'secondary',
}: {
  s: State
  d: Doc
  label?: string
  variant?: 'primary' | 'secondary'
}) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className={variant}
      disabled={busy}
      onClick={async () => {
        try {
          setBusy(true)
          await downloadDocumentPdf(s, d)
        } catch (e) {
          alert(e instanceof Error ? e.message : 'PDF generation failed.')
        } finally {
          setBusy(false)
        }
      }}
    >
      <Download size={16} />
      {busy ? 'Generating…' : label}
    </button>
  )
}

export function DocumentPreview({ s, d }: { s: State; d: Doc }) {
  const t = totals(d)
  const template: DocTemplate = d.template || 'executive'
  const currentStatus = status(s, d)
  const initials = (d.business.name || 'LW')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <article className={`paper paper-${template}`}>
      <div className="paper-accent" aria-hidden="true" />
      <div className="paper-top">
        <div className="paper-biz">
          {template === 'executive' ? (
            <div className="paper-symbol" aria-hidden="true">
              <FileText size={19} />
            </div>
          ) : (
            <div className="paper-monogram" aria-hidden="true">
              {initials}
            </div>
          )}
          <h2>{d.business.name}</h2>
          {d.business.tagline && <p className="paper-tagline">{d.business.tagline}</p>}
          <p>{d.business.address}</p>
          <p>
            {d.business.email}
            {d.business.phone ? ` · ${d.business.phone}` : ''}
          </p>
        </div>
        <div className="paper-doc">
          <h1>{d.kind}</h1>
          <strong className="paper-number">{d.number}</strong>
          <Badge value={currentStatus} />
        </div>
      </div>

      <div className="paper-meta">
        <div>
          <small>{d.kind === 'Quote' ? 'PREPARED FOR' : 'BILL TO'}</small>
          <strong>{d.client.name || 'Select client'}</strong>
          {d.client.contact && <p>{d.client.contact}</p>}
          <p>{d.client.address}</p>
          <p>{d.client.email}</p>
        </div>
        <div className="paper-dates">
          <div>
            <small>ISSUE DATE</small>
            <strong>{dateLabel(d.issued)}</strong>
          </div>
          <div>
            <small>{d.kind === 'Quote' ? 'VALID UNTIL' : 'DUE DATE'}</small>
            <strong>{dateLabel(d.due)}</strong>
          </div>
        </div>
      </div>

      <table className="paper-table">
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.items.map((l) => (
            <tr key={l.id}>
              <td>{l.description || 'Line item description'}</td>
              <td className="num">{l.quantity}</td>
              <td className="num">{money(l.rate)}</td>
              <td className="num">{money(lineTotal(l.quantity, l.rate))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="paper-totals">
        <div>
          <span>Subtotal</span>
          <strong className="num">{money(t.subtotal)}</strong>
        </div>
        {d.discount > 0 && (
          <div>
            <span>Discount ({(d.discount / 100).toFixed(2)}%)</span>
            <strong className="num">−{money(t.discount)}</strong>
          </div>
        )}
        {d.tax > 0 && (
          <div>
            <span>Custom tax ({(d.tax / 100).toFixed(2)}%)</span>
            <strong className="num">{money(t.tax)}</strong>
          </div>
        )}
        <div className="paper-total">
          <span>Total</span>
          <strong className="num">{money(t.total)}</strong>
        </div>
        {d.kind === 'Invoice' && d.state === 'Issued' && (
          <>
            <div>
              <span>Received</span>
              <strong className="num">{money(paid(s, d))}</strong>
            </div>
            {credited(s, d) > 0 && (
              <div>
                <span>Credit notes</span>
                <strong className="num">−{money(credited(s, d))}</strong>
              </div>
            )}
            <div className="paper-due">
              <span>Balance due</span>
              <strong className="num">{money(balance(s, d))}</strong>
            </div>
          </>
        )}
      </div>

      {d.notes && (
        <div className="paper-notes">
          <small>NOTES & PAYMENT TERMS</small>
          <p>{d.notes}</p>
        </div>
      )}

      {d.signature && (
        <div className="paper-signature">
          <small>AUTHORIZED SIGNATURE</small>
          <div className="paper-signature-box">
            <img
              src={d.signature.dataUrl}
              alt={`Signature of ${d.signature.signerName || d.business.name}`}
            />
            <div className="paper-signature-rule" aria-hidden="true" />
            <strong>{d.signature.signerName || d.business.name}</strong>
            {d.signature.signerTitle && <p>{d.signature.signerTitle}</p>}
          </div>
        </div>
      )}

      <footer>
        Ledgerwise · Demo document · Custom tax is illustrative and not a tax-compliant filing
      </footer>
    </article>
  )
}
