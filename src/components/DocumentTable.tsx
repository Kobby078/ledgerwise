import { ChevronRight, FileText } from 'lucide-react'
import { type Doc, type State, balance, dateLabel, money, status, totals } from '../domain'
import { Badge } from './Badge'
import { EmptyState } from './EmptyState'

export function DocumentTable({
  s,
  rows,
  onOpen,
  emptyTitle = 'No documents found',
  emptyDescription = 'Try adjusting your filters or create a new document.',
  emptyActionLabel,
  onEmptyAction,
}: {
  s: State
  rows: Doc[]
  onOpen: (d: Doc) => void
  emptyTitle?: string
  emptyDescription?: string
  emptyActionLabel?: string
  onEmptyAction?: () => void
}) {
  if (!rows.length) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    )
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Document</th>
            <th>Client</th>
            <th>Due / valid until</th>
            <th>Status</th>
            <th className="num-col">Balance</th>
            <th className="num-col">Total</th>
            <th aria-label="Open" />
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const bal = balance(s, d)
            return (
              <tr key={d.id} className="clickable-row" onClick={() => onOpen(d)}>
                <td>
                  <div className="file-cell">
                    <span className={`mini-file ${d.kind === 'Quote' ? 'quote' : ''}`}>
                      <FileText size={17} />
                    </span>
                    <div>
                      <strong>{d.number}</strong>
                      <small>
                        {d.kind} · {dateLabel(d.issued)}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="cell-primary">{d.client.name}</span>
                </td>
                <td>{dateLabel(d.due)}</td>
                <td>
                  <Badge value={status(s, d)} />
                </td>
                <td className="num num-col muted-num">
                  {d.kind === 'Invoice' && d.state === 'Issued' ? money(bal) : '—'}
                </td>
                <td className="num num-col">{money(totals(d).total)}</td>
                <td className="action-col">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`View ${d.number}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpen(d)
                    }}
                  >
                    <ChevronRight size={17} />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
