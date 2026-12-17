import { Download, Printer } from 'lucide-react'
import {
  type State,
  cashSeries,
  clientSummaries,
  csv,
  expensesByCategory,
  money,
  receivablesAging,
  today,
} from '../domain'
import { downloadBlob } from '../utils/download'
import {
  CashActivityChart,
  ExpenseCategoryPanel,
  ReceivablesAgingPanel,
} from '../components/Charts'

export function ReportsPage({
  s,
  period,
  onPeriodChange,
}: {
  s: State
  period: string
  onPeriodChange: (p: string) => void
}) {
  const periodDays = Number(period)
  const from = today(1 - periodDays)
  const now = today()
  const activePmts = s.payments.filter((p) => !p.reversed && p.date >= from && p.date <= now)
  const periodExps = s.expenses.filter((e) => e.date >= from && e.date <= now)
  const cashIn = activePmts.reduce((sum, p) => sum + p.amount, 0)
  const cashOut = periodExps.reduce((sum, e) => sum + e.amount, 0)
  const netCash = cashIn - cashOut
  const series = cashSeries(s, periodDays)
  const aging = receivablesAging(s)
  const categoryBreakdown = expensesByCategory(s, periodDays)
  const clients = clientSummaries(s)
  const lookup = (docId: string) => s.docs.find((d) => d.id === docId)

  return (
    <>
      <div className="insight-grid">
        <CashActivityChart
          data={series}
          cashIn={cashIn}
          cashOut={cashOut}
          period={period}
          onPeriodChange={onPeriodChange}
        />

        <section className="surface report-summary">
          <div className="section-head">
            <div>
              <h2>Period cash movement</h2>
              <p>Recorded receipts minus captured expenses — not accounting profit</p>
            </div>
          </div>
          <h3 className={`num ${netCash < 0 ? 'negative-val' : ''}`}>{money(netCash)}</h3>
          <div className="ledger-row">
            <span>Active receipts ({activePmts.length})</span>
            <strong className="num">{money(cashIn)}</strong>
          </div>
          <div className="ledger-row">
            <span>Recorded expenses ({periodExps.length})</span>
            <strong className="num">{money(cashOut)}</strong>
          </div>
          <div className="ledger-row">
            <span>Reporting window</span>
            <strong>Last {periodDays} days</strong>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              downloadBlob(
                `ledgerwise-cash-movement-${periodDays}d.csv`,
                '\ufeff' +
                  csv([
                    ['Date', 'Type', 'Reference', 'Amount GHS'],
                    ...activePmts.map((p) => [
                      p.date,
                      'Receipt',
                      lookup(p.invoiceId)?.number || p.invoiceId,
                      p.amount / 100,
                    ]),
                    ...periodExps.map((e) => [e.date, 'Expense', e.vendor, -e.amount / 100]),
                  ]),
              )
            }
          >
            <Download size={15} /> Export period CSV
          </button>
        </section>
      </div>

      <div className="insight-grid">
        <ReceivablesAgingPanel buckets={aging} />
        <ExpenseCategoryPanel items={categoryBreakdown} />
      </div>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Receivables & collection performance by client</h2>
            <p>Calculated directly from issued invoices, active receipts and applied credit notes</p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadBlob(
                  'ledgerwise-client-receivables.csv',
                  '\ufeff' +
                    csv([
                      [
                        'Client',
                        'Issued Invoices',
                        'Net Invoiced GHS',
                        'Received GHS',
                        'Credits GHS',
                        'Outstanding GHS',
                        'Overdue GHS',
                        'Collection Rate %',
                      ],
                      ...clients.map((r) => [
                        r.client.name,
                        r.invoiceCount,
                        r.netInvoiced / 100,
                        r.received / 100,
                        r.credited / 100,
                        r.outstanding / 100,
                        r.overdue / 100,
                        r.collectionRate,
                      ]),
                    ]),
                )
              }
            >
              <Download size={15} /> CSV
            </button>
            <button type="button" className="secondary" onClick={() => window.print()}>
              <Printer size={15} /> Print report
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th className="num-col">Invoices</th>
                <th className="num-col">Net invoiced</th>
                <th className="num-col">Received</th>
                <th className="num-col">Outstanding</th>
                <th className="num-col">Collection rate</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((r) => (
                <tr key={r.client.id}>
                  <td>
                    <strong>{r.client.name}</strong>
                    <small>{r.client.contact}</small>
                  </td>
                  <td className="num num-col">{r.invoiceCount}</td>
                  <td className="num num-col">{money(r.netInvoiced)}</td>
                  <td className="num num-col">{money(r.received)}</td>
                  <td className="num num-col">{money(r.outstanding)}</td>
                  <td className="num num-col">
                    <span className="rate-cell">
                      <span className="rate-bar" aria-hidden="true">
                        <i style={{ width: `${r.collectionRate}%` }} />
                      </span>
                      {r.collectionRate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
