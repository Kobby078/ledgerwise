import type {
  Business,
  Client,
  Credit,
  Doc,
  Expense,
  Payment,
  PaymentMethod,
  Recurring,
  State,
} from './types'
import { addDays, addMonths, amountOk, id, today, validDate } from './money'
import { VALID_TEMPLATES, balance, saveDoc, validateSignature } from './documents'

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Bank transfer',
  'Cash',
  'Mobile money',
  'Card',
]

function validateSettlement(s: State, docId: string, amount: number, date: string): Doc {
  const d = s.docs.find((x) => x.id === docId)
  if (!d || d.kind !== 'Invoice' || d.state !== 'Issued') {
    throw new Error('Settlements can only be applied to issued invoices.')
  }
  if (!amountOk(amount) || amount <= 0) {
    throw new Error('Enter a positive amount in GHS.')
  }
  const remaining = balance(s, d)
  if (amount > remaining) {
    throw new Error('Amount cannot exceed the remaining outstanding balance.')
  }
  if (!validDate(date) || date < d.issued || date > today()) {
    throw new Error('Transaction date must be between the invoice issue date and today.')
  }
  return d
}

export function addPayment(
  s: State,
  docId: string,
  p: Omit<Payment, 'id' | 'invoiceId' | 'receiptNumber' | 'reversed'>,
): State {
  validateSettlement(s, docId, p.amount, p.date)
  if (!PAYMENT_METHODS.includes(p.method)) {
    throw new Error('Select a valid payment method.')
  }
  if (p.reference.length > 200) {
    throw new Error('Reference must be 200 characters or fewer.')
  }
  const nextSeq = s.sequence + 1
  const payment: Payment = {
    ...p,
    id: id(),
    receiptNumber: `RCT-${String(nextSeq).padStart(4, '0')}`,
    invoiceId: docId,
    reference: p.reference.trim(),
  }
  return {
    ...s,
    sequence: nextSeq,
    payments: [payment, ...s.payments],
  }
}

export function reversePayment(
  s: State,
  paymentId: string,
  reason: string,
  date = today(),
): State {
  const payment = s.payments.find((p) => p.id === paymentId)
  if (!payment) throw new Error('Payment record not found.')
  if (payment.reversed) throw new Error('This payment has already been reversed.')
  if (!reason.trim() || reason.trim().length > 200) {
    throw new Error('Enter a concise reversal reason (up to 200 characters).')
  }
  if (!validDate(date) || date < payment.date || date > today()) {
    throw new Error('Reversal date must be between the original payment date and today.')
  }

  return {
    ...s,
    payments: s.payments.map((p) =>
      p.id === paymentId
        ? {
            ...p,
            reversed: {
              id: id(),
              date,
              reason: reason.trim(),
            },
          }
        : p,
    ),
  }
}

export function addCredit(
  s: State,
  docId: string,
  c: Omit<Credit, 'id' | 'number' | 'invoiceId'>,
): State {
  validateSettlement(s, docId, c.amount, c.date)
  if (!c.reason.trim() || c.reason.trim().length > 250) {
    throw new Error('Enter a credit note reason (up to 250 characters).')
  }
  const nextSeq = s.sequence + 1
  const credit: Credit = {
    ...c,
    id: id(),
    number: `CN-${String(nextSeq).padStart(4, '0')}`,
    invoiceId: docId,
    reason: c.reason.trim(),
  }
  return {
    ...s,
    sequence: nextSeq,
    credits: [credit, ...s.credits],
  }
}

export function saveClient(s: State, c: Client): State {
  const cleaned: Client = {
    ...c,
    name: c.name.trim(),
    email: c.email.trim(),
    contact: c.contact.trim(),
    address: c.address.trim(),
  }
  if (
    !cleaned.name ||
    !cleaned.email ||
    !/^\S+@\S+\.\S+$/.test(cleaned.email) ||
    cleaned.name.length > 120 ||
    cleaned.contact.length > 120 ||
    cleaned.address.length > 300
  ) {
    throw new Error('Enter a valid client name, email address and contact details.')
  }
  return {
    ...s,
    clients: s.clients.some((x) => x.id === cleaned.id)
      ? s.clients.map((x) => (x.id === cleaned.id ? cleaned : x))
      : [...s.clients, cleaned],
  }
}

export function saveBusiness(s: State, b: Business): State {
  const cleaned: Business = {
    name: b.name.trim(),
    email: b.email.trim(),
    address: b.address.trim(),
    phone: b.phone?.trim() || '',
    tagline: b.tagline?.trim() || '',
    paymentInstructions: b.paymentInstructions?.trim() || '',
    defaultTemplate: b.defaultTemplate || 'executive',
    signature: b.signature ? validateSignature(b.signature) : undefined,
  }
  if (!cleaned.name || cleaned.name.length > 120) {
    throw new Error('Business name is required (up to 120 characters).')
  }
  if (!cleaned.email || !/^\S+@\S+\.\S+$/.test(cleaned.email)) {
    throw new Error('Enter a valid billing email address.')
  }
  if (cleaned.address.length > 300) {
    throw new Error('Address must be 300 characters or fewer.')
  }
  if (cleaned.defaultTemplate && !VALID_TEMPLATES.includes(cleaned.defaultTemplate)) {
    throw new Error('Select a valid default template.')
  }
  return {
    ...s,
    business: cleaned,
  }
}

export function addExpense(s: State, e: Expense): State {
  const cleaned: Expense = {
    ...e,
    vendor: e.vendor.trim(),
    category: e.category.trim(),
    note: e.note.trim(),
  }
  if (
    !cleaned.vendor ||
    cleaned.vendor.length > 120 ||
    !cleaned.category ||
    cleaned.category.length > 80 ||
    !amountOk(cleaned.amount) ||
    cleaned.amount <= 0 ||
    !validDate(cleaned.date) ||
    cleaned.date > today() ||
    cleaned.note.length > 300
  ) {
    throw new Error('Enter a valid vendor, category, positive amount and date up to today.')
  }
  return {
    ...s,
    expenses: [cleaned, ...s.expenses],
  }
}

export function deleteExpense(s: State, expenseId: string): State {
  if (!s.expenses.some((e) => e.id === expenseId)) {
    throw new Error('Expense record not found.')
  }
  return {
    ...s,
    expenses: s.expenses.filter((e) => e.id !== expenseId),
  }
}

export function saveRecurring(s: State, r: Recurring): State {
  const template = s.docs.find((x) => x.id === r.templateId)
  if (
    !template ||
    template.kind !== 'Invoice' ||
    template.state !== 'Issued' ||
    !validDate(r.next) ||
    !['Monthly', 'Quarterly'].includes(r.interval)
  ) {
    throw new Error('Select an issued invoice template, interval and valid next run date.')
  }
  const derivedDay = Number(r.next.split('-')[2])
  const anchorDay =
    r.anchorDay && Number.isInteger(r.anchorDay) && r.anchorDay >= 1 && r.anchorDay <= 31
      ? r.anchorDay
      : derivedDay
  const record: Recurring = { ...r, anchorDay }
  return {
    ...s,
    recurring: s.recurring.some((x) => x.id === record.id)
      ? s.recurring.map((x) => (x.id === record.id ? record : x))
      : [record, ...s.recurring],
  }
}

export function toggleRecurring(s: State, rid: string): State {
  const existing = s.recurring.find((r) => r.id === rid)
  if (!existing) throw new Error('Recurring schedule not found.')
  return {
    ...s,
    recurring: s.recurring.map((r) => (r.id === rid ? { ...r, active: !r.active } : r)),
  }
}

export function generateRecurring(s: State, rid: string): State {
  const r = s.recurring.find((x) => x.id === rid)
  const template = s.docs.find((x) => x.id === r?.templateId)
  if (!r || !r.active || !template || template.state !== 'Issued') {
    throw new Error('Schedule is paused or its template invoice is unavailable.')
  }
  if (r.next > today()) {
    throw new Error('The next scheduled invoice is not due yet.')
  }
  if (r.lastGeneratedAt === r.next) {
    throw new Error('A draft has already been generated for this billing date.')
  }

  const anchorDay = r.anchorDay || Number(r.next.split('-')[2])
  const currentClient = s.clients.find((c) => c.id === template.clientId) || template.client
  const newDoc: Doc = {
    ...structuredClone(template),
    id: id(),
    number: 'DRAFT',
    state: 'Draft',
    client: { ...currentClient },
    business: { ...s.business },
    issued: r.next,
    due: addDays(r.next, 14),
    items: template.items.map((item) => ({ ...item, id: id() })),
    sourceId: template.id,
  }
  const saved = saveDoc(s, newDoc, false)
  const createdDoc = saved.docs[0]
  const nextDate = addMonths(r.next, r.interval === 'Monthly' ? 1 : 3, anchorDay)

  return {
    ...saved,
    recurring: saved.recurring.map((x) =>
      x.id === rid
        ? {
            ...x,
            anchorDay,
            next: nextDate,
            lastGeneratedAt: r.next,
            lastGeneratedDocId: createdDoc.id,
          }
        : x,
    ),
  }
}
