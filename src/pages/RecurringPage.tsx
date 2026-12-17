import { Pause, Play, Repeat2 } from 'lucide-react'
import { type Recurring, type State, dateLabel, money, today, totals } from '../domain'
import { Badge } from '../components/Badge'
import { EmptyState } from '../components/EmptyState'

export function RecurringPage({
  s,
  onNewSchedule,
  onEditSchedule,
  onToggleSchedule,
  onGenerateDraft,
}: {
  s: State
  onNewSchedule: () => void
  onEditSchedule: (r: Recurring) => void
  onToggleSchedule: (rid: string) => void
  onGenerateDraft: (rid: string) => void
}) {
  const lookup = (docId: string) => s.docs.find((d) => d.id === docId)
  const now = today()

  return (
    <section className="surface">
      <div className="section-head">
        <div>
          <h2>Recurring schedules</h2>
          <p>
            Anchor-day aware manual billing runs. Generate a draft when due — no automated sending
            or card charging occurs in local demo mode.
          </p>
        </div>
      </div>

      {!s.recurring.length ? (
        <EmptyState
          icon={Repeat2}
          title="No recurring schedules yet"
          description="Attach any issued invoice to a monthly or quarterly schedule to generate repeat drafts on demand."
          actionLabel="New schedule"
          onAction={onNewSchedule}
        />
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Template</th>
                <th>Client</th>
                <th>Cadence</th>
                <th>Next run</th>
                <th>Last generated</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {s.recurring.map((r) => {
                const tpl = lookup(r.templateId)
                const isDue = r.active && r.next <= now
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{tpl?.number || 'Unavailable'}</strong>
                      {tpl && <small className="num">{money(totals(tpl).total)}</small>}
                    </td>
                    <td>{tpl?.client.name || '—'}</td>
                    <td>
                      <strong>{r.interval}</strong>
                      <small>Anchor day {r.anchorDay || Number(r.next.split('-')[2])}</small>
                    </td>
                    <td>
                      <strong>{dateLabel(r.next)}</strong>
                      {isDue && <small className="due-hint">Ready to generate</small>}
                    </td>
                    <td>{r.lastGeneratedAt ? dateLabel(r.lastGeneratedAt) : 'Never'}</td>
                    <td>
                      <Badge value={isDue ? 'Due now' : r.active ? 'Active' : 'Paused'} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="secondary"
                          disabled={!isDue}
                          onClick={() => onGenerateDraft(r.id)}
                        >
                          Generate draft
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={r.active ? 'Pause schedule' : 'Resume schedule'}
                          title={r.active ? 'Pause schedule' : 'Resume schedule'}
                          onClick={() => onToggleSchedule(r.id)}
                        >
                          {r.active ? <Pause size={15} /> : <Play size={15} />}
                        </button>
                        <button
                          type="button"
                          className="link compact-link"
                          onClick={() => onEditSchedule(r)}
                        >
                          Edit
                        </button>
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
  )
}
