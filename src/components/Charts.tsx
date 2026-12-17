import { useState } from 'react'
import {
  type AgingBucket,
  type CashSeriesPoint,
  type CategoryBreakdown,
  compactMoney,
  money,
} from '../domain'

export function CashActivityChart({
  data,
  cashIn,
  cashOut,
  period,
  onPeriodChange,
}: {
  data: CashSeriesPoint[]
  cashIn: number
  cashOut: number
  period: string
  onPeriodChange: (p: string) => void
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const max = Math.max(1, ...data.flatMap((x) => [x.in, x.out]))
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null

  return (
    <section className="surface chart-panel">
      <div className="section-head">
        <div>
          <h2>Cash activity</h2>
          <p>
            {activePoint ? (
              <span className="chart-live-readout">
                <strong>{activePoint.label}</strong> · In{' '}
                <strong className="num">{money(activePoint.in)}</strong> · Out{' '}
                <strong className="num">{money(activePoint.out)}</strong>
              </span>
            ) : (
              'Hover any window to inspect recorded receipts vs operating expenses'
            )}
          </p>
        </div>
        <select
          aria-label="Reporting period"
          value={period}
          onChange={(e) => {
            setHoveredIdx(null)
            onPeriodChange(e.target.value)
          }}
        >
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 12 months</option>
        </select>
      </div>

      <div className="chart-values">
        <div>
          <small>
            <i className="key key-blue" aria-hidden="true" /> Received
          </small>
          <strong className="num">{money(cashIn)}</strong>
        </div>
        <div>
          <small>
            <i className="key key-gray" aria-hidden="true" /> Expenses
          </small>
          <strong className="num">{money(cashOut)}</strong>
        </div>
        <div className="chart-net-chip">
          <small>Net recorded</small>
          <strong className={`num ${cashIn - cashOut < 0 ? 'negative-val' : ''}`}>
            {money(cashIn - cashOut)}
          </strong>
        </div>
      </div>

      <div
        className="chart"
        role="img"
        aria-label="Cash activity bar chart comparing received payments and expenses"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <div className="axis" aria-hidden="true">
          {[1, 0.75, 0.5, 0.25, 0].map((v, i) => (
            <span key={i}>{compactMoney(Math.round(max * v)).replace('GHS ', '')}</span>
          ))}
        </div>
        <div className="chart-bars">
          {data.map((c, i) => (
            <div
              className={`chart-column ${hoveredIdx === i ? 'is-hovered' : ''}`}
              key={`${period}-${c.start}-${i}`}
              onMouseEnter={() => setHoveredIdx(i)}
            >
              <div className="bar-pair">
                {c.in > 0 ? (
                  <div
                    className="bar inflow"
                    title={`${c.label}: Received ${money(c.in)}`}
                    style={{
                      height: `${Math.max(5, (c.in / max) * 100)}%`,
                      animationDelay: `${i * 45}ms`,
                    }}
                  />
                ) : (
                  <div className="bar bar-zero" aria-hidden="true" />
                )}
                {c.out > 0 ? (
                  <div
                    className="bar outflow"
                    title={`${c.label}: Expenses ${money(c.out)}`}
                    style={{
                      height: `${Math.max(5, (c.out / max) * 100)}%`,
                      animationDelay: `${i * 45 + 30}ms`,
                    }}
                  />
                ) : (
                  <div className="bar bar-zero" aria-hidden="true" />
                )}
              </div>
              <small>{c.label}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function ReceivablesAgingPanel({
  buckets,
  onSelectOverdue,
}: {
  buckets: AgingBucket[]
  onSelectOverdue?: () => void
}) {
  const total = buckets.reduce((sum, b) => sum + b.amount, 0)

  return (
    <section className="surface aging-panel">
      <div className="section-head">
        <div>
          <h2>Receivables aging</h2>
          <p>Unsettled invoice balances grouped by days past due</p>
        </div>
        {onSelectOverdue && total > 0 && (
          <button type="button" className="link" onClick={onSelectOverdue}>
            Review overdue
          </button>
        )}
      </div>

      <div className="aging-bar" aria-label="Receivables aging distribution">
        {total === 0 ? (
          <div className="aging-segment aging-empty" style={{ width: '100%' }} />
        ) : (
          buckets.map(
            (b) =>
              b.amount > 0 && (
                <div
                  key={b.label}
                  className={`aging-segment aging-${b.tone}`}
                  style={{ width: `${Math.max(4, (b.amount / total) * 100)}%` }}
                  title={`${b.label}: ${money(b.amount)} (${b.count} invoices)`}
                />
              ),
          )
        )}
      </div>

      <div className="aging-grid">
        {buckets.map((b) => (
          <div className="aging-item" key={b.label}>
            <div className="aging-head">
              <span className={`dot dot-${b.tone}`} aria-hidden="true" />
              <strong>{b.label}</strong>
              <span className="aging-count">{b.count}</span>
            </div>
            <div className="aging-amount num">{money(b.amount)}</div>
            <small>{b.range}</small>
          </div>
        ))}
      </div>
    </section>
  )
}

export function ExpenseCategoryPanel({ items }: { items: CategoryBreakdown[] }) {
  return (
    <section className="surface">
      <div className="section-head">
        <div>
          <h2>Expense breakdown</h2>
          <p>Recorded operating spend by category</p>
        </div>
      </div>
      {!items.length ? (
        <p className="muted-empty">No expenses recorded in this period.</p>
      ) : (
        <div className="category-list">
          {items.map((item) => (
            <div className="category-row" key={item.category}>
              <div className="category-meta">
                <strong>{item.category}</strong>
                <span className="num">
                  {money(item.amount)} <small>({item.share}%)</small>
                </span>
              </div>
              <div className="category-track">
                <div
                  className="category-fill"
                  style={{ width: `${Math.max(3, item.share)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
