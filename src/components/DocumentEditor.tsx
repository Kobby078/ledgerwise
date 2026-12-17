import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  LayoutTemplate,
  PenTool,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  type Doc,
  type DocTemplate,
  type Signature,
  type State,
  addDays,
  blankItem,
  lineTotal,
  money,
  totals,
} from '../domain'
import { PRESET_META } from '../data/seed'
import {
  clearTempSignature,
  loadTempSignature,
  saveTempSignature,
} from '../data/signatureStorage'
import { DocumentPreview, TEMPLATE_OPTIONS } from './DocumentPreview'
import { SignaturePad } from './SignaturePad'

type DocumentEditorProps = {
  s: State
  initial: Doc
  onSave: (d: Doc, issue: boolean) => void
  back: () => void
}

export function DocumentEditor({ s, initial, onSave, back }: DocumentEditorProps) {
  const [savedTempSig, setSavedTempSig] = useState<Signature | null>(
    () => loadTempSignature() || s.business.signature || null,
  )
  const [d, setD] = useState<Doc>(() => {
    const cloned = structuredClone(initial)
    if (!cloned.signature) {
      const localSig = loadTempSignature()
      if (localSig) cloned.signature = localSig
    }
    return cloned
  })
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState(false)
  const [sigEditorOpen, setSigEditorOpen] = useState(false)

  const initialSnapshot = useMemo(() => JSON.stringify(initial), [initial])
  const isDirty = JSON.stringify(d) !== initialSnapshot
  const t = totals(d)
  const presetServices = PRESET_META[s.preset]?.services || []

  const update = <K extends keyof Doc>(k: K, v: Doc[K]) => setD((x) => ({ ...x, [k]: v }))

  const changeItem = (itemId: string, field: 'description' | 'quantity' | 'rate', value: unknown) =>
    setD((x) => ({
      ...x,
      items: x.items.map((l) => (l.id === itemId ? { ...l, [field]: value } : l)),
    }))

  const moveItem = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta
    if (nextIdx < 0 || nextIdx >= d.items.length) return
    setD((x) => {
      const next = [...x.items]
      const [moved] = next.splice(index, 1)
      next.splice(nextIdx, 0, moved)
      return { ...x, items: next }
    })
  }

  const addPresetService = (serviceIndex: number) => {
    const svc = presetServices[serviceIndex]
    if (!svc) return
    setD((x) => {
      const onlyBlank =
        x.items.length === 1 && !x.items[0].description.trim() && x.items[0].rate === 0
      if (onlyBlank) {
        return {
          ...x,
          items: [{ ...x.items[0], description: svc.description, quantity: 1, rate: svc.rate }],
        }
      }
      if (x.items.length >= 25) return x
      return {
        ...x,
        items: [...x.items, { ...blankItem(), description: svc.description, rate: svc.rate }],
      }
    })
  }

  const applyNetDays = (days: number) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.issued)) return
    update('due', addDays(d.issued, days))
  }

  const save = (issue: boolean) => {
    try {
      setErr('')
      onSave(d, issue)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save document.')
    }
  }

  const handleBack = () => {
    if (!isDirty || window.confirm('Discard unsaved edits?')) {
      back()
    }
  }

  const selectedTemplate: DocTemplate = d.template || 'executive'

  return (
    <div className="editor">
      <div className="editor-head">
        <button type="button" className="link" onClick={handleBack}>
          <ArrowLeft size={16} /> Back to documents
        </button>
        <div className="editor-title-block">
          <p className="page-kicker">DOCUMENT CREATION STUDIO</p>
          <h1>
            {initial.number === 'DRAFT'
              ? `New ${d.kind.toLowerCase()}`
              : `Edit ${d.kind.toLowerCase()} ${initial.number}`}
          </h1>
          <p>
            Configure line items, select a visual template, and inspect the PDF-ready layout live.
          </p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="secondary preview-toggle"
            onClick={() => setPreview((v) => !v)}
          >
            <Eye size={16} />
            {preview ? 'Edit' : 'Preview'}
          </button>
          <button type="button" className="secondary" onClick={() => save(false)}>
            <Save size={16} /> Save draft
          </button>
          <button type="button" className="primary" onClick={() => save(true)}>
            <Send size={16} /> Save & issue
          </button>
        </div>
      </div>

      {err && (
        <div className="error" role="alert">
          <span>{err}</span>
        </div>
      )}

      <div className={`editor-grid ${preview ? 'preview-only' : ''}`}>
        <section className="edit-form">
          <div className="edit-section">
            <div className="section-head">
              <h2>
                <LayoutTemplate size={16} /> Document template
              </h2>
              <small className="inline-hint">Matches PDF output</small>
            </div>
            <div className="template-picker" role="radiogroup" aria-label="Document template">
              {TEMPLATE_OPTIONS.map((tpl) => (
                <button
                  type="button"
                  key={tpl.id}
                  role="radio"
                  aria-checked={selectedTemplate === tpl.id}
                  className={`template-chip ${selectedTemplate === tpl.id ? 'selected' : ''}`}
                  onClick={() => update('template', tpl.id)}
                >
                  <span className={`tpl-swatch tpl-swatch-${tpl.id}`} aria-hidden="true" />
                  <span>
                    <strong>{tpl.name}</strong>
                    <small>{tpl.tagline}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="edit-section">
            <h2>Recipient & schedule</h2>
            <label>
              Client
              <select
                value={d.clientId}
                onChange={(e) => {
                  const c = s.clients.find((cl) => cl.id === e.target.value)
                  if (c) setD((x) => ({ ...x, clientId: c.id, client: { ...c } }))
                }}
              >
                {s.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="two">
              <label>
                Issue date
                <input
                  type="date"
                  value={d.issued}
                  onChange={(e) => update('issued', e.target.value)}
                />
              </label>
              <label>
                {d.kind === 'Quote' ? 'Valid until' : 'Due date'}
                <input
                  type="date"
                  value={d.due}
                  onChange={(e) => update('due', e.target.value)}
                />
              </label>
            </div>
            <div className="term-shortcuts" aria-label="Quick due term shortcuts">
              <span>Quick terms:</span>
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  type="button"
                  className="pill-btn"
                  onClick={() => applyNetDays(days)}
                >
                  Net {days}
                </button>
              ))}
            </div>
          </div>

          <div className="edit-section">
            <div className="section-head">
              <h2>Line items ({d.items.length}/25)</h2>
              <button
                type="button"
                className="small-btn"
                onClick={() => setD((x) => ({ ...x, items: [...x.items, blankItem()] }))}
                disabled={d.items.length >= 25}
              >
                <Plus size={14} /> Add item
              </button>
            </div>

            {presetServices.length > 0 && (
              <div className="quick-catalog">
                <Sparkles size={14} aria-hidden="true" />
                <select
                  aria-label="Quick-add preset service"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value !== '') {
                      addPresetService(Number(e.target.value))
                      e.target.value = ''
                    }
                  }}
                >
                  <option value="">Quick-add from {s.preset} catalog…</option>
                  {presetServices.map((svc, idx) => (
                    <option key={svc.description} value={idx}>
                      {svc.description} — {money(svc.rate)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {d.items.map((l, i) => (
              <div className="line-editor" key={l.id}>
                <div className="section-head">
                  <small>Item {i + 1}</small>
                  <div className="line-controls">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Move item ${i + 1} up`}
                      disabled={i === 0}
                      onClick={() => moveItem(i, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Move item ${i + 1} down`}
                      disabled={i === d.items.length - 1}
                      onClick={() => moveItem(i, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remove item ${i + 1}`}
                      disabled={d.items.length === 1}
                      onClick={() =>
                        setD((x) => ({ ...x, items: x.items.filter((v) => v.id !== l.id) }))
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <label>
                  Description
                  <input
                    value={l.description}
                    placeholder="Service or deliverable description"
                    onChange={(e) => changeItem(l.id, 'description', e.target.value)}
                    maxLength={200}
                  />
                </label>
                <div className="two">
                  <label>
                    Quantity
                    <input
                      type="number"
                      min=".01"
                      step=".01"
                      value={l.quantity}
                      onChange={(e) => changeItem(l.id, 'quantity', Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Rate (GHS)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      value={l.rate / 100}
                      onChange={(e) =>
                        changeItem(l.id, 'rate', Math.round(Number(e.target.value) * 100))
                      }
                    />
                  </label>
                </div>
                <div className="line-amount">
                  <span>Line total</span>
                  <strong className="num">{money(lineTotal(l.quantity, l.rate))}</strong>
                </div>
              </div>
            ))}
          </div>

          <div className="edit-section">
            <h2>Adjustments & terms</h2>
            <div className="two">
              <label>
                Discount (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step=".01"
                  value={d.discount / 100}
                  onChange={(e) =>
                    update('discount', Math.round(Number(e.target.value) * 100))
                  }
                />
              </label>
              <label>
                Custom tax (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step=".01"
                  value={d.tax / 100}
                  onChange={(e) => update('tax', Math.round(Number(e.target.value) * 100))}
                />
              </label>
            </div>
            <label>
              Notes & payment instructions
              <textarea
                maxLength={1000}
                rows={4}
                value={d.notes}
                onChange={(e) => update('notes', e.target.value)}
              />
            </label>

            <div className="editor-breakdown">
              <div>
                <span>Subtotal</span>
                <span className="num">{money(t.subtotal)}</span>
              </div>
              {d.discount > 0 && (
                <div>
                  <span>Discount</span>
                  <span className="num">−{money(t.discount)}</span>
                </div>
              )}
              {d.tax > 0 && (
                <div>
                  <span>Custom tax</span>
                  <span className="num">{money(t.tax)}</span>
                </div>
              )}
              <div className="editor-total">
                <span>Document total</span>
                <strong className="num">{money(t.total)}</strong>
              </div>
            </div>
            <small>
              Integer pesewa math · Discount applied before custom tax. Custom tax is illustrative
              and not jurisdiction-specific.
            </small>
          </div>

          <div className="edit-section">
            <div className="section-head">
              <h2>
                <PenTool size={16} /> Temp signature (localStorage)
              </h2>
              {savedTempSig && !sigEditorOpen && (
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => setSigEditorOpen(true)}
                >
                  Edit signature
                </button>
              )}
            </div>

            {savedTempSig && !sigEditorOpen ? (
              <div className="sig-saved-card">
                <div className="sig-saved-preview">
                  <img
                    src={savedTempSig.dataUrl}
                    alt={`Saved signature of ${savedTempSig.signerName || s.business.name}`}
                  />
                  <div>
                    <strong>{savedTempSig.signerName || s.business.name}</strong>
                    {savedTempSig.signerTitle && <small>{savedTempSig.signerTitle}</small>}
                  </div>
                </div>
                <div className="sig-saved-controls">
                  <label className="check sig-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(d.signature)}
                      onChange={(e) =>
                        update('signature', e.target.checked ? { ...savedTempSig } : undefined)
                      }
                    />
                    Include signature on this {d.kind.toLowerCase()}
                  </label>
                  <button
                    type="button"
                    className="link subtle-danger"
                    onClick={() => {
                      clearTempSignature()
                      setSavedTempSig(null)
                      update('signature', undefined)
                    }}
                  >
                    Clear temp
                  </button>
                </div>
              </div>
            ) : !sigEditorOpen ? (
              <div className="sig-empty-box">
                <p>
                  Add a temporary drawn or typed signature saved in your browser&apos;s{' '}
                  <code>localStorage</code>. Included automatically in live previews and PDFs.
                </p>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setSigEditorOpen(true)}
                >
                  <PenTool size={15} /> Add temp signature
                </button>
              </div>
            ) : (
              <SignaturePad
                compact
                value={savedTempSig}
                defaultSignerName={s.business.name}
                onSave={(sig) => {
                  const stored = saveTempSignature(sig)
                  setSavedTempSig(stored)
                  update('signature', { ...stored })
                  setSigEditorOpen(false)
                }}
                onClear={() => {
                  clearTempSignature()
                  setSavedTempSig(null)
                  update('signature', undefined)
                  setSigEditorOpen(false)
                }}
              />
            )}
          </div>
        </section>

        <section className="preview-area">
          <div className="preview-caption">
            <span>
              <Eye size={15} /> Live A4 preview ·{' '}
              <strong>
                {TEMPLATE_OPTIONS.find((x) => x.id === selectedTemplate)?.name}
              </strong>
            </span>
            <small>Snapshot freezes on issue</small>
          </div>
          <DocumentPreview s={s} d={d} />
        </section>
      </div>
    </div>
  )
}
