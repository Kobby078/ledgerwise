import { useState } from 'react'
import { Download, Receipt, Search, Trash2 } from 'lucide-react'
import {
  type State,
  csv,
  dateLabel,
  expensesByCategory,
  metrics,
  money,
} from '../domain'
import { downloadBlob } from '../utils/download'
import { ExpenseCategoryPanel } from '../components/Charts'
import { EmptyState } from '../components/EmptyState'

export function ExpensesPage({
  s,
  onAddExpense,
  onDeleteExpense,
}: {
  s: State
  onAddExpense: () => void
  onDeleteExpense: (expenseId: string) => void
}) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const m = metrics(s)
  const categories = Array.from(new Set(s.expenses.map((e) => e.category))).sort()
  const breakdown = expensesByCategory(s)
  const query = search.trim().toLowerCase()

  const filtered = s.expenses.filter((e) => {
    if (category !== 'All' && e.category !== category) return false
    if (!query) return true
    return `${e.vendor} ${e.category} ${e.note}`.toLowerCase().includes(query)
  })

  return (
    <div className="expenses-layout">
      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Expense ledger</h2>
            <p>
              <strong className="num">{money(m.expenses)}</strong> total recorded operating spend
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              downloadBlob(
                'ledgerwise-expenses.csv',
                '\ufeff' +
                  csv([
                    ['Date', 'Vendor', 'Category', 'Amount GHS', 'Note'],
                    ...filtered.map((e) => [e.date, e.vendor, e.category, e.amount / 100, e.note]),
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
              placeholder="Search vendor, category or note…"
            />
          </label>
          <select
            aria-label="Filter by expense category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="All">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {!filtered.length ? (
          <EmptyState
            icon={Receipt}
            title="No expenses found"
            description="Record operating costs to track net cash movement alongside receipts."
            actionLabel="Add expense"
            onAction={onAddExpense}
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Note</th>
                  <th className="num-col">Amount</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.vendor}</strong>
                    </td>
                    <td>
                      <span className="category-chip">{e.category}</span>
                    </td>
                    <td>{dateLabel(e.date)}</td>
                    <td className="wrap-cell">{e.note || '—'}</td>
                    <td className="num num-col">{money(e.amount)}</td>
                    <td className="action-col">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Delete expense from ${e.vendor}`}
                        onClick={() => onDeleteExpense(e.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ExpenseCategoryPanel items={breakdown} />
    </div>
  )
}
