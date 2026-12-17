import { ExternalLink, MoreHorizontal, Plus, Search, Users } from 'lucide-react'
import { type Client, type State, clientSummaries, money } from '../domain'
import { EmptyState } from '../components/EmptyState'

export function ClientsPage({
  s,
  search,
  onSearchChange,
  onAddClient,
  onEditClient,
  onNewInvoiceForClient,
  onOpenPortal,
}: {
  s: State
  search: string
  onSearchChange: (q: string) => void
  onAddClient: () => void
  onEditClient: (c: Client) => void
  onNewInvoiceForClient: (c: Client) => void
  onOpenPortal: (clientId: string) => void
}) {
  const summaries = clientSummaries(s)
  const query = search.trim().toLowerCase()
  const filtered = summaries.filter((row) =>
    `${row.client.name} ${row.client.email} ${row.client.contact} ${row.client.address}`
      .toLowerCase()
      .includes(query),
  )

  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search clients by name, contact or email…"
          />
        </label>
      </div>

      {!filtered.length ? (
        <section className="surface">
          <EmptyState
            icon={Users}
            title="No clients match your search"
            description="Add a new client record or clear your search filter."
            actionLabel={query ? 'Clear search' : 'Add client'}
            onAction={() => (query ? onSearchChange('') : onAddClient())}
          />
        </section>
      ) : (
        <div className="clients-grid">
          {filtered.map(({ client: c, invoiceCount, quoteCount, netInvoiced, outstanding, overdue, collectionRate }) => (
            <section className="surface client-card" key={c.id}>
              <div className="client-top">
                <span className="client-avatar" aria-hidden="true">
                  {c.name
                    .split(/\s+/)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => onEditClient(c)}
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>

              <div>
                <h2>{c.name}</h2>
                <p>
                  {c.contact || '—'} · {c.email}
                </p>
                <small>{c.address || 'No address recorded'}</small>
              </div>

              <div className="client-stats">
                <div>
                  <small>Documents</small>
                  <strong>
                    {invoiceCount} inv · {quoteCount} quo
                  </strong>
                </div>
                <div>
                  <small>Collection</small>
                  <strong className="num">{collectionRate}%</strong>
                </div>
              </div>

              <div className="client-balance">
                <div className="client-balance-row">
                  <small>Outstanding</small>
                  {overdue > 0 && <span className="overdue-chip">Overdue</span>}
                </div>
                <strong className="num">{money(outstanding)}</strong>
                <small className="muted-line">Net invoiced: {money(netInvoiced)}</small>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => onNewInvoiceForClient(c)}
                >
                  <Plus size={14} /> New invoice
                </button>
                <button
                  type="button"
                  className="link push"
                  onClick={() => onOpenPortal(c.id)}
                >
                  Client portal <ExternalLink size={14} />
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
