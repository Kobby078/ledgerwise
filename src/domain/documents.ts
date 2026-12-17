import type { Client, Doc, DocStatus, DocTemplate, DocumentKind, Item, Signature, State } from './types'
import {
  MAX_LINE_ITEMS,
  MAX_QUANTITY,
  amountOk,
  id,
  lineTotal,
  today,
  totals,
  validDate,
} from './money'

export const VALID_TEMPLATES: readonly DocTemplate[] = ['executive', 'editorial', 'minimal']
export const MAX_SIGNATURE_DATA_URL_LENGTH = 200_000

export function validateSignature(sig?: Signature): Signature | undefined {
  if (!sig) return undefined
  if (sig.mode !== 'draw' && sig.mode !== 'type') {
    throw new Error('Invalid signature mode.')
  }
  if (
    typeof sig.dataUrl !== 'string' ||
    !sig.dataUrl.startsWith('data:image/png;base64,') ||
    sig.dataUrl.length > MAX_SIGNATURE_DATA_URL_LENGTH
  ) {
    throw new Error('Signature image must be a compact PNG data URL.')
  }
  const signerName = (sig.signerName || '').trim()
  const signerTitle = (sig.signerTitle || '').trim()
  const typedText = (sig.typedText || '').trim()
  if (signerName.length > 100 || signerTitle.length > 100 || typedText.length > 80) {
    throw new Error('Signature name, title or text exceeds maximum length.')
  }
  return {
    mode: sig.mode,
    dataUrl: sig.dataUrl,
    typedText: typedText || undefined,
    signerName,
    signerTitle: signerTitle || undefined,
    updatedAt: sig.updatedAt || today(),
  }
}

export const blankItem = (): Item => ({
  id: id(),
  description: '',
  quantity: 1,
  rate: 0,
})

export const blankClient = (): Client => ({
  id: id(),
  name: '',
  email: '',
  contact: '',
  address: '',
})

export const activePaymentsForDoc = (s: State, docId: string) =>
  s.payments.filter((p) => p.invoiceId === docId && !p.reversed)

export const paid = (s: State, d: Doc): number =>
  activePaymentsForDoc(s, d.id).reduce((sum, p) => sum + p.amount, 0)

export const credited = (s: State, d: Doc): number =>
  s.credits.filter((c) => c.invoiceId === d.id).reduce((sum, c) => sum + c.amount, 0)

export const balance = (s: State, d: Doc): number =>
  d.kind === 'Invoice' && d.state === 'Issued'
    ? Math.max(0, totals(d).total - paid(s, d) - credited(s, d))
    : 0

export function status(s: State, d: Doc): DocStatus {
  if (d.kind === 'Quote') {
    if (d.state === 'Issued' && d.due < today()) return 'Expired'
    return d.state
  }
  if (d.state !== 'Issued') return d.state
  if (balance(s, d) === 0) {
    return paid(s, d) === 0 && credited(s, d) > 0 ? 'Credited' : 'Paid'
  }
  if (d.due < today()) return 'Overdue'
  if (paid(s, d) > 0 || credited(s, d) > 0) return 'Partial'
  return 'Unpaid'
}

export function blankDoc(s: State, kind: DocumentKind): Doc {
  const c = s.clients[0] || { id: '', name: '', email: '', contact: '', address: '' }
  return {
    id: id(),
    number: 'DRAFT',
    kind,
    state: 'Draft',
    template: s.business.defaultTemplate || 'executive',
    clientId: c.id,
    client: { ...c },
    business: { ...s.business },
    issued: today(),
    due: today(14),
    items: [blankItem()],
    discount: 0,
    tax: 0,
    notes:
      kind === 'Invoice'
        ? s.business.paymentInstructions || 'Payment due within 14 days. Thank you for your business.'
        : 'This proposal is valid until the date shown above. Thank you for considering our services.',
    signature: s.business.signature ? { ...s.business.signature } : undefined,
  }
}

export function validateDoc(s: State, d: Doc): void {
  if (!s.clients.some((c) => c.id === d.clientId)) {
    throw new Error('Select a valid client before saving.')
  }
  if (!validDate(d.issued) || !validDate(d.due) || d.due < d.issued) {
    throw new Error('Enter valid dates; the due date cannot precede the issue date.')
  }
  if (d.template && !VALID_TEMPLATES.includes(d.template)) {
    throw new Error('Select a valid document template.')
  }
  if (
    !d.items.length ||
    d.items.length > MAX_LINE_ITEMS ||
    d.items.some(
      (l) =>
        !l.description.trim() ||
        l.description.length > 200 ||
        !Number.isFinite(l.quantity) ||
        l.quantity <= 0 ||
        l.quantity > MAX_QUANTITY ||
        !amountOk(l.rate) ||
        !amountOk(lineTotal(l.quantity, l.rate)),
    )
  ) {
    throw new Error(
      `Enter 1–${MAX_LINE_ITEMS} valid line items with descriptions, positive quantities and non-negative rates.`,
    )
  }
  const t = totals(d)
  if (
    !Number.isSafeInteger(d.discount) ||
    d.discount < 0 ||
    d.discount > 10000 ||
    !Number.isSafeInteger(d.tax) ||
    d.tax < 0 ||
    d.tax > 10000 ||
    !amountOk(t.subtotal) ||
    !amountOk(t.total)
  ) {
    throw new Error('Check discount percentage, custom tax rate and total amount limits.')
  }
  if (d.notes.length > 1000) {
    throw new Error('Notes must be 1,000 characters or fewer.')
  }
  if (d.signature) {
    validateSignature(d.signature)
  }
}

export function saveDoc(s: State, d: Doc, issue = false): State {
  validateDoc(s, d)
  const existing = s.docs.find((x) => x.id === d.id)
  if (existing && existing.state !== 'Draft') {
    throw new Error('Only draft documents can be edited. Issued documents remain immutable.')
  }
  if (existing && existing.kind !== d.kind) {
    throw new Error('Cannot change document type after creation.')
  }
  const nextSeq = existing ? s.sequence : s.sequence + 1
  const prefix = d.kind === 'Invoice' ? 'INV-' : 'QUO-'
  const clientRecord = s.clients.find((c) => c.id === d.clientId)!
  const nextDoc: Doc = {
    ...d,
    number: existing?.number || `${prefix}${String(nextSeq).padStart(4, '0')}`,
    state: issue ? 'Issued' : 'Draft',
    template: d.template || s.business.defaultTemplate || 'executive',
    client: { ...clientRecord },
    business: { ...s.business },
    items: d.items.map((x) => ({
      ...x,
      description: x.description.trim(),
    })),
    notes: d.notes.trim(),
    signature: d.signature ? validateSignature(d.signature) : undefined,
  }
  return {
    ...s,
    sequence: nextSeq,
    docs: existing ? s.docs.map((x) => (x.id === d.id ? nextDoc : x)) : [nextDoc, ...s.docs],
  }
}

export function changeDoc(
  s: State,
  docId: string,
  next: 'Accepted' | 'Declined' | 'Voided',
): State {
  const d = s.docs.find((x) => x.id === docId)
  if (!d) throw new Error('Document not found.')

  if (d.kind === 'Quote' && d.state === 'Issued' && (next === 'Accepted' || next === 'Declined')) {
    if (d.due < today() && next === 'Accepted') {
      throw new Error('This quote has expired and can no longer be accepted.')
    }
  } else if (
    next === 'Voided' &&
    (d.state === 'Draft' || d.state === 'Issued') &&
    paid(s, d) === 0 &&
    credited(s, d) === 0
  ) {
    // Allowed transition
  } else {
    throw new Error('This document cannot make that status transition.')
  }

  return {
    ...s,
    docs: s.docs.map((x) => (x.id === docId ? { ...x, state: next } : x)),
  }
}

export function convertQuote(s: State, docId: string): State {
  const q = s.docs.find((x) => x.id === docId)
  if (!q || q.kind !== 'Quote' || q.state !== 'Accepted') {
    throw new Error('Accept the quote before converting it to an invoice.')
  }
  const draftInvoice: Doc = {
    ...structuredClone(q),
    id: id(),
    number: 'DRAFT',
    kind: 'Invoice',
    state: 'Draft',
    issued: today(),
    due: today(14),
    sourceId: q.id,
  }
  const saved = saveDoc(s, draftInvoice, false)
  return {
    ...saved,
    docs: saved.docs.map((x) => (x.id === q.id ? { ...x, state: 'Converted' } : x)),
  }
}

export function duplicateDoc(s: State, docId: string): Doc {
  const src = s.docs.find((x) => x.id === docId)
  if (!src) throw new Error('Document not found.')
  const currentClient = s.clients.find((c) => c.id === src.clientId) || src.client
  return {
    ...structuredClone(src),
    id: id(),
    number: 'DRAFT',
    state: 'Draft',
    client: { ...currentClient },
    business: { ...s.business },
    issued: today(),
    due: today(14),
    items: src.items.map((item) => ({ ...item, id: id() })),
    sourceId: src.id,
  }
}
