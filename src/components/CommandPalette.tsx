import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Compass,
  ExternalLink,
  FileText,
  Files,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { type Doc, type DocumentKind, type State, money, status, totals } from '../domain'

type CommandItem = {
  id: string
  group: 'Actions' | 'Navigate' | 'Documents' | 'Clients'
  label: string
  meta?: string
  badge?: string
  icon: 'plus' | 'doc' | 'quote' | 'client' | 'nav' | 'portal' | 'tour'
  run: () => void
}

export function CommandPalette({
  s,
  pages,
  close,
  onNavigate,
  onCreateDoc,
  onOpenDoc,
  onAddClient,
  onStartTour,
}: {
  s: State
  pages: readonly { name: string; path: string; description: string }[]
  close: () => void
  onNavigate: (path: string) => void
  onCreateDoc: (kind: DocumentKind) => void
  onOpenDoc: (d: Doc) => void
  onAddClient: () => void
  onStartTour: () => void
}) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close])

  const allItems = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-new-inv',
        group: 'Actions',
        label: 'Create new invoice',
        meta: 'Open Document Studio',
        icon: 'plus',
        run: () => onCreateDoc('Invoice'),
      },
      {
        id: 'act-new-quo',
        group: 'Actions',
        label: 'Create new quote',
        meta: 'Prepare client proposal',
        icon: 'quote',
        run: () => onCreateDoc('Quote'),
      },
      {
        id: 'act-add-client',
        group: 'Actions',
        label: 'Add new client',
        meta: 'Register billing account',
        icon: 'client',
        run: onAddClient,
      },
      {
        id: 'act-portal',
        group: 'Actions',
        label: 'Preview branded client portal',
        meta: s.clients[0]?.name || 'Customer view',
        icon: 'portal',
        run: () => onNavigate(`/portal/${s.clients[0]?.id || ''}`),
      },
      {
        id: 'act-tour',
        group: 'Actions',
        label: 'Launch guided demo tour',
        meta: '5-step interactive walkthrough',
        icon: 'tour',
        run: onStartTour,
      },
    ]

    const navItems: CommandItem[] = pages.map((p) => ({
      id: `nav-${p.path}`,
      group: 'Navigate',
      label: p.name,
      meta: p.description,
      icon: 'nav',
      run: () => onNavigate(p.path),
    }))

    const docItems: CommandItem[] = s.docs.slice(0, 12).map((d) => ({
      id: `doc-${d.id}`,
      group: 'Documents',
      label: `${d.number} · ${d.client.name}`,
      meta: `${d.kind} · ${money(totals(d).total)}`,
      badge: status(s, d),
      icon: d.kind === 'Quote' ? 'quote' : 'doc',
      run: () => onOpenDoc(d),
    }))

    const clientItems: CommandItem[] = s.clients.map((c) => ({
      id: `cli-${c.id}`,
      group: 'Clients',
      label: c.name,
      meta: `${c.contact} · Open Client Portal`,
      icon: 'client',
      run: () => onNavigate(`/portal/${c.id}`),
    }))

    return [...actions, ...navItems, ...docItems, ...clientItems]
  }, [onAddClient, onCreateDoc, onNavigate, onOpenDoc, onStartTour, pages, s])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allItems.slice(0, 14)
    return allItems
      .filter((item) =>
        `${item.label} ${item.meta || ''} ${item.group} ${item.badge || ''}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 14)
  }, [allItems, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const execute = (item: CommandItem | undefined) => {
    if (!item) return
    close()
    item.run()
  }

  const renderIcon = (kind: CommandItem['icon']) => {
    switch (kind) {
      case 'plus':
        return <Plus size={15} />
      case 'doc':
        return <FileText size={15} />
      case 'quote':
        return <Files size={15} />
      case 'client':
        return <Users size={15} />
      case 'portal':
        return <ExternalLink size={15} />
      case 'tour':
        return <Compass size={15} />
      default:
        return <ArrowRight size={15} />
    }
  }

  return (
    <div
      className="overlay cmd-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
      >
        <div className="cmd-input-row">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                execute(filtered[activeIndex])
              }
            }}
            placeholder="Jump to page, invoice, client or action…"
            aria-label="Search commands, documents and pages"
          />
          <button
            type="button"
            className="icon-button"
            aria-label="Close command palette"
            onClick={close}
          >
            <X size={17} />
          </button>
        </div>

        <div className="cmd-list" role="listbox">
          {!filtered.length ? (
            <div className="cmd-empty">No matching actions, documents or pages.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                type="button"
                key={item.id}
                role="option"
                aria-selected={idx === activeIndex}
                className={`cmd-item ${idx === activeIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => execute(item)}
              >
                <span className="cmd-item-icon" aria-hidden="true">
                  {renderIcon(item.icon)}
                </span>
                <span className="cmd-item-copy">
                  <strong>{item.label}</strong>
                  {item.meta && <small>{item.meta}</small>}
                </span>
                <span className="cmd-group-tag">{item.badge || item.group}</span>
              </button>
            ))
          )}
        </div>

        <div className="cmd-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navigate · <kbd>Enter</kbd> select · <kbd>Esc</kbd> close
          </span>
          <span>Ledgerwise Quick Jump</span>
        </div>
      </section>
    </div>
  )
}
