import React, { useRef } from 'react'
import { Building2, Database, Download, PenTool, RotateCcw, Shield, Upload } from 'lucide-react'
import { type Business, type DocTemplate, type Preset, type Signature, type State } from '../domain'
import { PRESET_META } from '../data/seed'
import { getConfiguredApiBaseUrl, workspaceRepo } from '../data/repository'
import { TEMPLATE_OPTIONS } from '../components/DocumentPreview'
import { SignaturePad } from '../components/SignaturePad'
import { downloadBlob } from '../utils/download'

export function SettingsPage({
  s,
  profile,
  tempSignature,
  onProfileChange,
  onSaveProfile,
  onSaveTempSignature,
  onClearTempSignature,
  onSwitchPreset,
  onImportBackup,
  onResetDemo,
}: {
  s: State
  profile: Business
  tempSignature: Signature | null
  onProfileChange: (b: Business) => void
  onSaveProfile: () => void
  onSaveTempSignature: (sig: Signature) => void
  onClearTempSignature: () => void
  onSwitchPreset: (p: Preset) => void
  onImportBackup: (jsonText: string) => void
  onResetDemo: () => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const configuredApi = getConfiguredApiBaseUrl()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    onImportBackup(text)
  }

  return (
    <>
      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Business identity & default studio template</h2>
            <p>
              Updates apply to new and draft documents. Historical issued snapshots remain
              permanently immutable.
            </p>
          </div>
        </div>
        <form
          className="profile-form"
          onSubmit={(e) => {
            e.preventDefault()
            onSaveProfile()
          }}
        >
          <div className="two">
            <label>
              Business name
              <input
                required
                maxLength={120}
                value={profile.name}
                onChange={(e) => onProfileChange({ ...profile, name: e.target.value })}
              />
            </label>
            <label>
              Tagline (optional)
              <input
                maxLength={120}
                value={profile.tagline || ''}
                onChange={(e) => onProfileChange({ ...profile, tagline: e.target.value })}
              />
            </label>
          </div>
          <div className="two">
            <label>
              Billing email
              <input
                required
                type="email"
                value={profile.email}
                onChange={(e) => onProfileChange({ ...profile, email: e.target.value })}
              />
            </label>
            <label>
              Phone (optional)
              <input
                maxLength={60}
                value={profile.phone || ''}
                onChange={(e) => onProfileChange({ ...profile, phone: e.target.value })}
              />
            </label>
          </div>
          <label>
            Address
            <textarea
              rows={2}
              maxLength={300}
              value={profile.address}
              onChange={(e) => onProfileChange({ ...profile, address: e.target.value })}
            />
          </label>
          <label>
            Default payment notes
            <textarea
              rows={2}
              maxLength={500}
              value={profile.paymentInstructions || ''}
              onChange={(e) =>
                onProfileChange({ ...profile, paymentInstructions: e.target.value })
              }
            />
          </label>
          <label>
            Default document template
            <select
              value={profile.defaultTemplate || 'executive'}
              onChange={(e) =>
                onProfileChange({
                  ...profile,
                  defaultTemplate: e.target.value as DocTemplate,
                })
              }
            >
              {TEMPLATE_OPTIONS.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} — {tpl.tagline}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="primary">
            Save profile
          </button>
        </form>
      </section>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>
              <PenTool size={16} /> Temporary authorized signature (localStorage)
            </h2>
            <p>
              Draw or type a temporary demo signature stored locally in your browser. New drafts can
              attach it automatically; already-issued documents keep their frozen snapshot.
            </p>
          </div>
        </div>
        <div className="profile-form">
          <SignaturePad
            value={tempSignature}
            defaultSignerName={profile.name}
            onSave={onSaveTempSignature}
            onClear={onClearTempSignature}
          />
        </div>
      </section>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Industry presets</h2>
            <p>
              Explore three realistic service-business configurations. Switching replaces the local
              workspace after confirmation.
            </p>
          </div>
        </div>
        <div className="clients-grid">
          {(['Creative studio', 'Consulting firm', 'Field services'] as Preset[]).map((p) => {
            const info = PRESET_META[p]
            return (
              <div className={`preset ${s.preset === p ? 'chosen' : ''}`} key={p}>
                <div className="preset-top">
                  <Building2 size={22} />
                  {s.preset === p && <span className="preset-active-tag">Active</span>}
                </div>
                <h3>{p}</h3>
                <p className="preset-biz">{info.business.name}</p>
                <small>{info.summary}</small>
                <button
                  type="button"
                  className="secondary"
                  disabled={s.preset === p}
                  onClick={() => onSwitchPreset(p)}
                >
                  {s.preset === p ? 'Current workspace' : 'Switch preset'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section className="surface">
        <div className="section-head">
          <div>
            <h2>Storage, backup & optional cloud architecture</h2>
            <p>
              Currency: GHS (integer pesewas). Static local demo mode active — zero infrastructure
              cost, no Supabase, no live payment processing or email sending.
            </p>
          </div>
        </div>

        <div className="storage-banner">
          <div className="storage-pill">
            <Database size={16} />
            <span>
              <strong>Active repository:</strong>{' '}
              {configuredApi ? `Custom Workers API (${configuredApi})` : workspaceRepo.label}
            </span>
          </div>
          <small>
            <Shield size={13} /> Optional zero-cost Neon PostgreSQL + Cloudflare Workers blueprint is
            prepared under <code>backend/</code> for future production deployment.
          </small>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Import workspace JSON backup"
          onChange={handleFileChange}
        />

        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              downloadBlob(
                `ledgerwise-backup-${s.preset.toLowerCase().replace(/\s+/g, '-')}.json`,
                workspaceRepo.serializeBackup(s),
                'application/json',
              )
            }
          >
            <Download size={15} /> Export JSON backup
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Restore backup
          </button>
          <button type="button" className="danger" onClick={onResetDemo}>
            <RotateCcw size={15} /> Reset demo
          </button>
        </div>
      </section>
    </>
  )
}
