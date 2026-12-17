import { Download, Search } from 'lucide-react'
import {
  type Doc,
  type DocumentKind,
  type State,
  balance,
  credited,
  csv,
  money,
  paid,
  status,
  totals,
} from '../domain'
import { downloadBlob } from '../utils/download'
import { DocumentTable } from '../components/DocumentTable'

const INVOICE_TABS = ['All', 'Draft', 'Unpaid', 'Partial', 'Overdue', 'Paid', 'Credited', 'Voided']
const QUOTE_TABS = ['All', 'Draft', 'Issued', 'Accepted', 'Declined', 'Expired', 'Converted', 'Voided']

export function DocumentsPage({
  s,
  kind,
  filter,
  search,
  onFilterChange,
  onSearchChange,
  onOpenDoc,
  onCreateDoc,
}: {
  s: State
  kind: DocumentKind
  filter: string
  search: string
  onFilterChange: (f: string) => void
  onSearchChange: (q: string) => void
  onOpenDoc: (d: Doc) => void
  onCreateDoc: (kind: DocumentKind) => void
}) {
  const tabs = kind === 'Invoice' ? INVOICE_TABS : QUOTE_TABS
  const allOfKind = s.docs.filter((d) => d.kind === kind)
  const query = search.trim().toLowerCase()

  const rows = allOfKind.filter((d) => {
    const matchesStatus = filter === 'All' || status(s, d) === filter
    if (!matchesStatus) return false
    if (!query) return true
    const haystack = `${d.number} ${d.client.name} ${d.items.map((l) => l.description).join(' ')}`.toLowerCase()
    return haystack.includes(query)
  })

  const filteredTotal = rows.reduce((sum, d) => sum + totals(d).total, 0)
  const filteredOpen = rows.reduce((sum, d) => sum + balance(s, d), 0)

  const handleExport = () => {
    const filename = kind === 'Invoice' ? 'ledgerwise-invoices.csv' : 'ledgerwise-quotes.csv'
    downloadBlob(
      filename,
      '\ufeff' +
        csv([
          [
            'Number',
            'Kind',
            'Template',
            'Client',
            'Issued',
            'Due',
            'Status',
            'Total GHS',
            'Paid GHS',
            'Credits GHS',
            'Outstanding GHS',
          ],
          ...rows.map((d) => [
            d.number,
            d.kind,
            d.template || 'executive',
            d.client.name,
            d.issued,
            d.due,
            status(s, d),
            totals(d).total / 100,
            paid(s, d) / 100,
            credited(s, d) / 100,
            balance(s, d) / 100,
          ]),
        ]),
    )
  }

  return (
    <section className="surface">
      <div className="tabs" role="tablist" aria-label={`${kind} status filters`}>
        {tabs.map((tab) => {
          const count =
            tab === 'All'
              ? allOfKind.length
              : allOfKind.filter((d) => status(s, d) === tab).length
          return (
            <button
              type="button"
              role="tab"
              aria-selected={filter === tab}
              className={filter === tab ? 'tab-active' : ''}
              key={tab}
              onClick={() => onFilterChange(tab)}
            >
              {tab}
              {count > 0 && <span className="tab-count">{count}</span>}
            </button>
          )
        })}
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${kind.toLowerCase()}s by client, number or item…`}
          />
        </label>
        <div className="toolbar-metrics">
          <span>
            Showing <strong>{rows.length}</strong> · Total{' '}
            <strong className="num">{money(filteredTotal)}</strong>
            {kind === 'Invoice' && (
              <>
                {' '}
                · Open <strong className="num">{money(filteredOpen)}</strong>
              </>
            )}
          </span>
        </div>
        <button type="button" className="secondary push" onClick={handleExport}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      <DocumentTable
        s={s}
        rows={rows}
        onOpen={onOpenDoc}
        emptyTitle={`No matching ${kind.toLowerCase()}s`}
        emptyDescription={
          query || filter !== 'All'
            ? 'Clear your search query or switch status tabs to see other records.'
            : `Create your first ${kind.toLowerCase()} in the Document Studio.`
        }
        emptyActionLabel={query || filter !== 'All' ? 'Reset filters' : `New ${kind.toLowerCase()}`}
        onEmptyAction={() => {
          if (query || filter !== 'All') {
            onSearchChange('')
            onFilterChange('All')
          } else {
            onCreateDoc(kind)
          }
        }}
      />
    </section>
  )
}
