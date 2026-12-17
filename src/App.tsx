import React, { useEffect, useMemo, useState } from 'react'
import {
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  Files,
  Landmark,
  LayoutGrid,
  Menu,
  Plus,
  Receipt,
  Repeat2,
  Search,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import {
  type Business,
  type Client,
  type Doc,
  type DocumentKind,
  type Expense,
  type Payment,
  type Preset,
  type Recurring,
  type Signature,
  type State,
  PAYMENT_METHODS,
  addCredit,
  addExpense,
  addPayment,
  balance,
  blankClient,
  blankDoc,
  changeDoc,
  convertQuote,
  deleteExpense,
  duplicateDoc,
  generateRecurring,
  id,
  issuedInvoices,
  money,
  reversePayment,
  saveBusiness,
  saveClient,
  saveDoc,
  saveRecurring,
  today,
  toggleRecurring,
} from './domain'
import {
  clearTempSignature,
  loadTempSignature,
  saveTempSignature,
  seed,
  workspaceRepo,
} from './seed'
import { CommandPalette } from './components/CommandPalette'
import { DocumentEditor } from './components/DocumentEditor'
import { DocumentDrawer } from './components/DocumentDrawer'
import { GuidedTour, type TourStep } from './components/GuidedTour'
import { Modal } from './components/Modal'
import { OverviewPage } from './pages/OverviewPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { ClientsPage } from './pages/ClientsPage'
import { PaymentsPage } from './pages/PaymentsPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { RecurringPage } from './pages/RecurringPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ClientPortalPage } from './pages/ClientPortalPage'

const NAV_ITEMS = [
  {
    name: 'Overview',
    path: '/',
    icon: LayoutGrid,
    description: 'Receivables posture, aging risk and recorded cash activity.',
  },
  {
    name: 'Invoices',
    path: '/invoices',
    icon: FileText,
    description: 'Draft, issue, settle and export multi-template invoices.',
  },
  {
    name: 'Quotes',
    path: '/quotes',
    icon: Files,
    description: 'Prepare client proposals and convert accepted quotes once.',
  },
  {
    name: 'Clients',
    path: '/clients',
    icon: Users,
    description: 'Manage client billing accounts and launch branded portals.',
  },
  {
    name: 'Payments',
    path: '/payments',
    icon: Wallet,
    description: 'Download payment receipts, issue reversals and inspect credit notes.',
  },
  {
    name: 'Expenses',
    path: '/expenses',
    icon: Receipt,
    description: 'Capture dated operating expenses and analyze spend by category.',
  },
  {
    name: 'Recurring',
    path: '/recurring',
    icon: Repeat2,
    description: 'Anchor-day billing schedules with on-demand draft generation.',
  },
  {
    name: 'Reports',
    path: '/reports',
    icon: ChartNoAxesCombined,
    description: 'Cash movement, receivables aging and client collection performance.',
  },
  {
    name: 'Settings',
    path: '/settings',
    icon: Settings,
    description: 'Business profile, industry presets, JSON backup and restore.',
  },
] as const

export function App() {
  const [s, setS] = useState<State>(() => workspaceRepo.load())
  const [path, setPath] = useState(() => location.pathname)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [period, setPeriod] = useState('30')
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<Doc | null>(null)
  const [docId, setDocId] = useState<string | null>(null)
  const [clientModal, setClientModal] = useState<Client | null>(null)
  const [moneyMode, setMoneyMode] = useState<'payment' | 'credit' | null>(null)
  const [amount, setAmount] = useState(0)
  const [txnDate, setTxnDate] = useState(() => today())
  const [method, setMethod] = useState<Payment['method']>('Bank transfer')
  const [reference, setReference] = useState('')
  const [reversingPayment, setReversingPayment] = useState<Payment | null>(null)
  const [reversalReason, setReversalReason] = useState('')
  const [reversalDate, setReversalDate] = useState(() => today())
  const [expenseModal, setExpenseModal] = useState<Expense | null>(null)
  const [recurringModal, setRecurringModal] = useState<Recurring | null>(null)
  const [confirmModal, setConfirmModal] = useState<{
    title: string
    text: string
    confirmLabel?: string
    danger?: boolean
    run: () => void
  } | null>(null)
  const [profile, setProfile] = useState<Business>(() => s.business)
  const [tempSignature, setTempSignature] = useState<Signature | null>(
    () => loadTempSignature() || s.business.signature || null,
  )
  const [tourOpen, setTourOpen] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [cmdOpen, setCmdOpen] = useState(false)

  useEffect(() => {
    try {
      workspaceRepo.save(s)
    } catch {
      setError('Local storage unavailable. Changes may not persist after refresh.')
    }
  }, [s])

  useEffect(() => {
    const onPop = () => {
      setPath(location.pathname)
      setEditor(null)
      setSearch('')
      setFilter('All')
      setDocId(null)
    }
    window.addEventListener('popstate', onPop)
    const unsubscribe = workspaceRepo.subscribe((next) => {
      setS(next)
      setProfile(next.business)
    })
    return () => {
      window.removeEventListener('popstate', onPop)
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const handle = setTimeout(() => setToast(''), 3800)
    return () => clearTimeout(handle)
  }, [toast])

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  const go = (nextPath: string) => {
    history.pushState({}, '', nextPath)
    setPath(nextPath)
    setEditor(null)
    setDocId(null)
    setDrawerOpen(false)
    setSearch('')
    setFilter('All')
    setError('')
    window.scrollTo(0, 0)
  }

  const act = (fn: () => void, successMsg: string) => {
    try {
      fn()
      setError('')
      setToast(successMsg)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to complete action.')
    }
  }

  const createDoc = (kind: DocumentKind, forClient?: Client) => {
    go(kind === 'Invoice' ? '/invoices' : '/quotes')
    const draft = blankDoc(s, kind)
    setEditor(forClient ? { ...draft, clientId: forClient.id, client: { ...forClient } } : draft)
  }

  const invoices = issuedInvoices(s)
  const openInvoicesCount = invoices.filter((d) => balance(s, d) > 0).length
  const currentNav = NAV_ITEMS.find((n) => n.path === path) || NAV_ITEMS[0]
  const selectedDoc = s.docs.find((d) => d.id === docId) || null

  const tourSteps: TourStep[] = useMemo(
    () => [
      {
        id: 'overview',
        title: 'Monitor receivables, aging & live cash activity',
        description:
          'Start on the Overview to inspect open receivables, overdue exposure, aging buckets and real receipt-vs-expense cash movement.',
        actionLabel: 'Open Document Studio',
        onAction: () => createDoc('Invoice'),
      },
      {
        id: 'studio',
        title: 'Craft invoices in the multi-template Document Studio',
        description:
          'Switch between Executive, Editorial and Minimal templates, quick-add catalog items, apply discounts or custom tax, and preview A4 layout live.',
        actionLabel: 'Inspect issued invoice',
        onAction: () => {
          go('/invoices')
          const openInv = invoices.find((d) => balance(s, d) > 0) || invoices[0]
          if (openInv) setDocId(openInv.id)
        },
      },
      {
        id: 'settlement',
        title: 'Record payments, credit notes & download PDFs',
        description:
          'Every issued invoice freezes an immutable snapshot. Record partial payments or credit notes, then download formatted Invoice, Receipt or Credit Note PDFs.',
        actionLabel: 'Open Payments & Receipts',
        onAction: () => go('/payments'),
      },
      {
        id: 'portal',
        title: 'Experience the branded Customer Client Portal',
        description:
          'Step into the standalone customer portal where clients review balances, inspect documents and download their own PDF receipts.',
        actionLabel: 'Launch Client Portal',
        onAction: () => go(`/portal/${s.clients[0]?.id || ''}`),
      },
      {
        id: 'presets',
        title: 'Explore Analytics, Presets & Backup Restore',
        description:
          'Review client collection rates in Reports, or switch between Creative Studio, Consulting Firm and Field Services presets in Settings.',
        actionLabel: 'View Financial Reports',
        onAction: () => go('/reports'),
      },
    ],
    [invoices, s],
  )

  // Standalone branded client portal route
  if (path.startsWith('/portal/')) {
    const [, , portalClientId = '', portalDocId] = path.split('/')
    return (
      <ClientPortalPage
        s={s}
        clientId={portalClientId}
        docId={portalDocId}
        onNavigate={go}
      />
    )
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div
        className={`scrim ${drawerOpen ? 'show' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className={drawerOpen ? 'open' : ''} aria-label="Primary navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Landmark size={21} />
          </span>
          <span>
            ledgerwise<span className="brand-dot">.</span>
          </span>
          <button
            type="button"
            className="mobile-close icon-button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <button
          type="button"
          className="workspace"
          onClick={() => go('/settings')}
          title="Switch industry preset or edit business identity"
        >
          <span className="workspace-icon" aria-hidden="true">
            {s.business.name[0]?.toUpperCase() || 'L'}
          </span>
          <div>
            <strong>{s.business.name}</strong>
            <small>{s.preset}</small>
          </div>
          <ChevronRight size={14} aria-hidden="true" />
        </button>

        <button type="button" className="new-doc" onClick={() => createDoc('Invoice')}>
          <Plus size={18} /> New invoice
        </button>

        <nav>
          {NAV_ITEMS.map((item, idx) => (
            <React.Fragment key={item.path}>
              {idx === 4 && <div className="nav-caption">FINANCE</div>}
              {idx === 7 && <div className="nav-caption">WORKSPACE</div>}
              <button
                type="button"
                className={currentNav.path === item.path && !editor ? 'active' : ''}
                onClick={() => go(item.path)}
              >
                <item.icon size={18} aria-hidden="true" />
                <span>{item.name}</span>
                {item.path === '/invoices' && openInvoicesCount > 0 && (
                  <span className="nav-count">{openInvoicesCount}</span>
                )}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="aside-bottom">
          <span className="local-indicator">
            <i aria-hidden="true" /> Local demo · Zero cost
          </span>
          <div className="avatar-line">
            <span className="avatar" aria-hidden="true">
              LW
            </span>
            <div>
              <strong>Demo administrator</strong>
              <small>No external billing connected</small>
            </div>
          </div>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              type="button"
              className="menu icon-button"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{editor ? 'Document studio' : currentNav.name}</strong>
          </div>

          <div className="actions">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick jump command palette"
            >
              <Search size={14} aria-hidden="true" />
              <span>Quick jump…</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              type="button"
              className="link tour-trigger"
              onClick={() => {
                setTourStep(0)
                setTourOpen((v) => !v)
              }}
            >
              <Compass size={15} /> {tourOpen ? 'Hide tour' : 'Guided demo'}
            </button>
            <button
              type="button"
              className="link portal-top"
              onClick={() => go(`/portal/${s.clients[0]?.id || ''}`)}
            >
              <ExternalLink size={15} /> Client preview
            </button>
            <span className="avatar" aria-hidden="true">
              LW
            </span>
          </div>
        </header>

        <main id="main-content">
          {tourOpen && (
            <GuidedTour
              steps={tourSteps}
              stepIndex={tourStep}
              onSelectStep={setTourStep}
              onClose={() => setTourOpen(false)}
            />
          )}

          {error && (
            <div role="alert" className="error">
              <span>{error}</span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setError('')}
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {editor ? (
            <div className="page-stage" key={`studio-${editor.id}`}>
              <DocumentEditor
                key={editor.id}
                s={s}
                initial={editor}
                back={() => setEditor(null)}
                onSave={(d, issue) => {
                  const next = saveDoc(s, d, issue)
                  setS(next)
                  setEditor(null)
                  setDocId(d.id)
                  setToast(issue ? 'Document issued with immutable snapshot.' : 'Draft saved.')
                }}
              />
            </div>
          ) : (
            <div className="page-stage" key={currentNav.path}>
              <div className="page-head">
                <div>
                  <p className="page-kicker">{s.preset.toUpperCase()}</p>
                  <h1>{currentNav.path === '/' ? 'Billing at a glance' : currentNav.name}</h1>
                  <p>{currentNav.description}</p>
                </div>
                <div className="actions">
                  {(currentNav.path === '/' || currentNav.path === '/invoices') && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => createDoc('Invoice')}
                    >
                      <Plus size={16} /> New invoice
                    </button>
                  )}
                  {currentNav.path === '/quotes' && (
                    <button type="button" className="primary" onClick={() => createDoc('Quote')}>
                      <Plus size={16} /> New quote
                    </button>
                  )}
                  {currentNav.path === '/clients' && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => setClientModal(blankClient())}
                    >
                      <Plus size={16} /> Add client
                    </button>
                  )}
                  {currentNav.path === '/expenses' && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() =>
                        setExpenseModal({
                          id: id(),
                          date: today(),
                          vendor: '',
                          category: 'Operations',
                          amount: 0,
                          note: '',
                        })
                      }
                    >
                      <Plus size={16} /> Add expense
                    </button>
                  )}
                  {currentNav.path === '/recurring' && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() =>
                        setRecurringModal({
                          id: id(),
                          templateId: invoices[0]?.id || '',
                          next: today(),
                          interval: 'Monthly',
                          active: true,
                          anchorDay: Number(today().split('-')[2]),
                        })
                      }
                    >
                      <Plus size={16} /> New schedule
                    </button>
                  )}
                </div>
              </div>

              {currentNav.path === '/' && (
                <OverviewPage
                  s={s}
                  period={period}
                  onPeriodChange={setPeriod}
                  onNavigate={go}
                  onCreateDoc={(kind) => createDoc(kind)}
                  onAddClient={() => setClientModal(blankClient())}
                  onOpenDoc={(d) => {
                    setDocId(d.id)
                    setError('')
                  }}
                  onReviewOverdue={() => {
                    go('/invoices')
                    setFilter('Overdue')
                  }}
                  onStartTour={() => {
                    setTourStep(0)
                    setTourOpen(true)
                  }}
                />
              )}

              {(currentNav.path === '/invoices' || currentNav.path === '/quotes') && (
                <DocumentsPage
                  s={s}
                  kind={currentNav.path === '/invoices' ? 'Invoice' : 'Quote'}
                  filter={filter}
                  search={search}
                  onFilterChange={setFilter}
                  onSearchChange={setSearch}
                  onOpenDoc={(d) => {
                    setDocId(d.id)
                    setError('')
                  }}
                  onCreateDoc={(kind) => createDoc(kind)}
                />
              )}

              {currentNav.path === '/clients' && (
                <ClientsPage
                  s={s}
                  search={search}
                  onSearchChange={setSearch}
                  onAddClient={() => setClientModal(blankClient())}
                  onEditClient={(c) => setClientModal({ ...c })}
                  onNewInvoiceForClient={(c) => createDoc('Invoice', c)}
                  onOpenPortal={(cid) => go(`/portal/${cid}`)}
                />
              )}

              {currentNav.path === '/payments' && (
                <PaymentsPage
                  s={s}
                  onOpenInvoice={(invId) => {
                    setDocId(invId)
                    setError('')
                  }}
                  onReversePayment={(p) => {
                    setReversingPayment(p)
                    setReversalReason('')
                    setReversalDate(today())
                    setError('')
                  }}
                />
              )}

              {currentNav.path === '/expenses' && (
                <ExpensesPage
                  s={s}
                  onAddExpense={() =>
                    setExpenseModal({
                      id: id(),
                      date: today(),
                      vendor: '',
                      category: 'Operations',
                      amount: 0,
                      note: '',
                    })
                  }
                  onDeleteExpense={(expId) =>
                    setConfirmModal({
                      title: 'Delete expense',
                      text: 'Remove this operating expense record from the local ledger?',
                      confirmLabel: 'Delete expense',
                      danger: true,
                      run: () => setS((prev) => deleteExpense(prev, expId)),
                    })
                  }
                />
              )}

              {currentNav.path === '/recurring' && (
                <RecurringPage
                  s={s}
                  onNewSchedule={() =>
                    setRecurringModal({
                      id: id(),
                      templateId: invoices[0]?.id || '',
                      next: today(),
                      interval: 'Monthly',
                      active: true,
                      anchorDay: Number(today().split('-')[2]),
                    })
                  }
                  onEditSchedule={(r) => setRecurringModal({ ...r })}
                  onToggleSchedule={(rid) =>
                    act(() => setS((prev) => toggleRecurring(prev, rid)), 'Schedule status updated.')
                  }
                  onGenerateDraft={(rid) =>
                    act(
                      () => setS((prev) => generateRecurring(prev, rid)),
                      'Recurring invoice draft generated.',
                    )
                  }
                />
              )}

              {currentNav.path === '/reports' && (
                <ReportsPage s={s} period={period} onPeriodChange={setPeriod} />
              )}

              {currentNav.path === '/settings' && (
                <SettingsPage
                  s={s}
                  profile={profile}
                  tempSignature={tempSignature}
                  onProfileChange={setProfile}
                  onSaveProfile={() =>
                    act(() => {
                      const next = saveBusiness(s, profile)
                      setS(next)
                      setProfile(next.business)
                    }, 'Business profile saved. Issued snapshots remain unchanged.')
                  }
                  onSaveTempSignature={(sig) =>
                    act(() => {
                      const saved = saveTempSignature(sig)
                      setTempSignature(saved)
                      const next = saveBusiness(s, { ...s.business, signature: saved })
                      setS(next)
                      setProfile(next.business)
                    }, 'Temporary signature saved in browser localStorage.')
                  }
                  onClearTempSignature={() =>
                    act(() => {
                      clearTempSignature()
                      setTempSignature(null)
                      const next = saveBusiness(s, { ...s.business, signature: undefined })
                      setS(next)
                      setProfile(next.business)
                    }, 'Temporary signature removed from localStorage.')
                  }
                  onSwitchPreset={(p: Preset) =>
                    setConfirmModal({
                      title: `Switch to ${p}?`,
                      text: 'This replaces the current local demo workspace with sample data for the selected industry preset.',
                      confirmLabel: 'Switch preset',
                      run: () => {
                        const next = seed(p)
                        setS(next)
                        setProfile(next.business)
                      },
                    })
                  }
                  onImportBackup={(jsonText) =>
                    act(() => {
                      const restored = workspaceRepo.parseBackup(jsonText)
                      setS(restored)
                      setProfile(restored.business)
                    }, 'Workspace backup validated and restored.')
                  }
                  onResetDemo={() =>
                    setConfirmModal({
                      title: 'Reset local demo workspace?',
                      text: 'All local edits will be discarded and the current industry preset will be re-seeded.',
                      confirmLabel: 'Reset demo',
                      danger: true,
                      run: () => {
                        const next = seed(s.preset)
                        setS(next)
                        setProfile(next.business)
                      },
                    })
                  }
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Document Detail Drawer */}
      {selectedDoc && (
        <DocumentDrawer
          s={s}
          doc={selectedDoc}
          error={error}
          close={() => setDocId(null)}
          onEditDraft={(d) => {
            setDocId(null)
            setEditor(d)
          }}
          onDuplicate={(d) => {
            const copy = duplicateDoc(s, d.id)
            setDocId(null)
            setEditor(copy)
            setToast('Draft copy created in Document Studio.')
          }}
          onChangeState={(idToChange, nextState) => {
            if (nextState === 'Voided') {
              setConfirmModal({
                title: 'Void document?',
                text: 'Voiding permanently locks this document. It cannot be undone.',
                confirmLabel: 'Void document',
                danger: true,
                run: () => setS((prev) => changeDoc(prev, idToChange, 'Voided')),
              })
            } else {
              act(
                () => setS((prev) => changeDoc(prev, idToChange, nextState)),
                `Quote marked ${nextState.toLowerCase()} locally.`,
              )
            }
          }}
          onConvertQuote={(qId) =>
            act(() => {
              const next = convertQuote(s, qId)
              setS(next)
              go('/invoices')
              setEditor(next.docs[0])
            }, 'Invoice draft created from accepted quote.')
          }
          onOpenPayment={(d) => {
            setMoneyMode('payment')
            setAmount(balance(s, d))
            setReference('')
            setTxnDate(today())
            setError('')
          }}
          onOpenCredit={(d) => {
            setMoneyMode('credit')
            setAmount(Math.min(balance(s, d), 0))
            setReference('')
            setTxnDate(today())
            setError('')
          }}
          onReversePayment={(p) => {
            setReversingPayment(p)
            setReversalReason('')
            setReversalDate(today())
            setError('')
          }}
          onOpenPortal={(cid, dId) => go(`/portal/${cid}/${dId}`)}
        />
      )}

      {/* Payment / Credit Note Modal */}
      {moneyMode && selectedDoc && (
        <Modal
          title={moneyMode === 'payment' ? 'Record payment' : 'Issue credit note'}
          subtitle={`Remaining balance on ${selectedDoc.number}: ${money(balance(s, selectedDoc))} · Demo bookkeeping only`}
          close={() => setMoneyMode(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act(() => {
                setS((prev) =>
                  moneyMode === 'payment'
                    ? addPayment(prev, selectedDoc.id, {
                        amount,
                        date: txnDate,
                        method,
                        reference,
                      })
                    : addCredit(prev, selectedDoc.id, {
                        amount,
                        date: txnDate,
                        reason: reference,
                      }),
                )
                setMoneyMode(null)
              }, moneyMode === 'payment' ? 'Payment receipt recorded.' : 'Credit note issued.')
            }}
          >
            <label>
              Amount (GHS)
              <input
                required
                type="number"
                min=".01"
                step=".01"
                value={amount / 100}
                onChange={(e) => setAmount(Math.round(Number(e.target.value) * 100))}
              />
            </label>
            <label>
              Date
              <input
                required
                type="date"
                min={selectedDoc.issued}
                max={today()}
                value={txnDate}
                onChange={(e) => setTxnDate(e.target.value)}
              />
            </label>
            {moneyMode === 'payment' && (
              <label>
                Payment method
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as Payment['method'])}
                >
                  {PAYMENT_METHODS.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {moneyMode === 'payment' ? 'Reference (optional)' : 'Credit reason'}
              <input
                required={moneyMode === 'credit'}
                maxLength={200}
                placeholder={
                  moneyMode === 'payment'
                    ? 'e.g. Bank ref FT-9041'
                    : 'e.g. Service scope adjustment'
                }
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setMoneyMode(null)}>
                Cancel
              </button>
              <button type="submit" className="primary">
                {moneyMode === 'payment' ? 'Save payment' : 'Issue credit'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Payment Reversal Modal (Append-Only Audit) */}
      {reversingPayment && (
        <Modal
          title="Reverse payment receipt"
          subtitle={`Append-only reversal for ${reversingPayment.receiptNumber || 'payment'} (${money(reversingPayment.amount)}). Original entry stays in the audit log.`}
          close={() => setReversingPayment(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act(() => {
                setS((prev) =>
                  reversePayment(prev, reversingPayment.id, reversalReason, reversalDate),
                )
                setReversingPayment(null)
              }, 'Payment reversed in audit log; invoice balance restored.')
            }}
          >
            <label>
              Reversal date
              <input
                required
                type="date"
                min={reversingPayment.date}
                max={today()}
                value={reversalDate}
                onChange={(e) => setReversalDate(e.target.value)}
              />
            </label>
            <label>
              Reversal reason
              <input
                required
                maxLength={200}
                placeholder="e.g. Duplicate entry or bounced transfer"
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
              />
            </label>
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setReversingPayment(null)}
              >
                Cancel
              </button>
              <button type="submit" className="danger">
                Confirm reversal
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Client Modal */}
      {clientModal && (
        <Modal
          title={s.clients.some((c) => c.id === clientModal.id) ? 'Edit client' : 'New client'}
          subtitle="Changes update future documents only; issued snapshots remain immutable."
          close={() => setClientModal(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act(() => {
                setS((prev) => saveClient(prev, clientModal))
                setClientModal(null)
              }, 'Client record saved.')
            }}
          >
            {(['name', 'contact', 'email', 'address'] as const).map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <input
                  required={k === 'name' || k === 'email'}
                  type={k === 'email' ? 'email' : 'text'}
                  value={clientModal[k]}
                  onChange={(e) => setClientModal({ ...clientModal, [k]: e.target.value })}
                />
              </label>
            ))}
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setClientModal(null)}>
                Cancel
              </button>
              <button type="submit" className="primary">
                Save client
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Expense Modal */}
      {expenseModal && (
        <Modal title="Add expense" close={() => setExpenseModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act(() => {
                setS((prev) => addExpense(prev, expenseModal))
                setExpenseModal(null)
              }, 'Expense recorded.')
            }}
          >
            <label>
              Vendor
              <input
                required
                value={expenseModal.vendor}
                onChange={(e) => setExpenseModal({ ...expenseModal, vendor: e.target.value })}
              />
            </label>
            <label>
              Category
              <input
                required
                value={expenseModal.category}
                onChange={(e) => setExpenseModal({ ...expenseModal, category: e.target.value })}
              />
            </label>
            <div className="two">
              <label>
                Date
                <input
                  required
                  type="date"
                  max={today()}
                  value={expenseModal.date}
                  onChange={(e) => setExpenseModal({ ...expenseModal, date: e.target.value })}
                />
              </label>
              <label>
                Amount (GHS)
                <input
                  required
                  type="number"
                  min=".01"
                  step=".01"
                  value={expenseModal.amount / 100}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      amount: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
            </div>
            <label>
              Note
              <textarea
                rows={2}
                value={expenseModal.note}
                onChange={(e) => setExpenseModal({ ...expenseModal, note: e.target.value })}
              />
            </label>
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setExpenseModal(null)}>
                Cancel
              </button>
              <button type="submit" className="primary">
                Save expense
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Recurring Schedule Modal */}
      {recurringModal && (
        <Modal
          title="Recurring billing schedule"
          subtitle="Preserves anchor day across short months (e.g. Jan 31 → Feb 28 → Mar 31)."
          close={() => setRecurringModal(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              act(() => {
                setS((prev) => saveRecurring(prev, recurringModal))
                setRecurringModal(null)
              }, 'Recurring schedule saved.')
            }}
          >
            <label>
              Issued invoice template
              <select
                value={recurringModal.templateId}
                onChange={(e) =>
                  setRecurringModal({ ...recurringModal, templateId: e.target.value })
                }
              >
                {invoices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.number} · {d.client.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="two">
              <label>
                Interval
                <select
                  value={recurringModal.interval}
                  onChange={(e) =>
                    setRecurringModal({
                      ...recurringModal,
                      interval: e.target.value as Recurring['interval'],
                    })
                  }
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                </select>
              </label>
              <label>
                Next run date
                <input
                  type="date"
                  required
                  value={recurringModal.next}
                  onChange={(e) =>
                    setRecurringModal({
                      ...recurringModal,
                      next: e.target.value,
                      anchorDay: Number(e.target.value.split('-')[2]) || recurringModal.anchorDay,
                    })
                  }
                />
              </label>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={recurringModal.active}
                onChange={(e) => setRecurringModal({ ...recurringModal, active: e.target.checked })}
              />
              Active schedule
            </label>
            {error && (
              <p className="negative" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setRecurringModal(null)}
              >
                Cancel
              </button>
              <button type="submit" className="primary">
                Save schedule
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <Modal title={confirmModal.title} close={() => setConfirmModal(null)} width="sm">
          <p>{confirmModal.text}</p>
          <div className="modal-actions">
            <button type="button" className="secondary" onClick={() => setConfirmModal(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={confirmModal.danger ? 'danger' : 'primary'}
              onClick={() => {
                act(confirmModal.run, 'Changes applied.')
                setConfirmModal(null)
              }}
            >
              {confirmModal.confirmLabel || 'Confirm'}
            </button>
          </div>
        </Modal>
      )}

      {/* Quick Command Palette (Ctrl/Cmd + K) */}
      {cmdOpen && (
        <CommandPalette
          s={s}
          pages={NAV_ITEMS}
          close={() => setCmdOpen(false)}
          onNavigate={go}
          onCreateDoc={(kind) => createDoc(kind)}
          onOpenDoc={(d) => {
            setDocId(d.id)
            setError('')
          }}
          onAddClient={() => setClientModal(blankClient())}
          onStartTour={() => {
            setTourStep(0)
            setTourOpen(true)
          }}
        />
      )}

      {/* Live status toast */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={17} aria-hidden="true" />
          <span>{toast}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast('')}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
