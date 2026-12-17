export type Preset = 'Creative studio' | 'Consulting firm' | 'Field services'

export type DocTemplate = 'executive' | 'editorial' | 'minimal'

export type Signature = {
  mode: 'draw' | 'type'
  dataUrl: string // PNG data URL (drawn or rendered typed signature)
  typedText?: string
  signerName: string
  signerTitle?: string
  updatedAt: string
}

export type Client = {
  id: string
  name: string
  email: string
  address: string
  contact: string
}

export type Business = {
  name: string
  email: string
  address: string
  phone?: string
  tagline?: string
  paymentInstructions?: string
  defaultTemplate?: DocTemplate
  signature?: Signature
}

export type Item = {
  id: string
  description: string
  quantity: number
  rate: number // integer minor units (pesewas)
}

export type DocumentKind = 'Invoice' | 'Quote'

export type DocState = 'Draft' | 'Issued' | 'Accepted' | 'Declined' | 'Converted' | 'Voided'

export type DocStatus =
  | DocState
  | 'Unpaid'
  | 'Partial'
  | 'Overdue'
  | 'Paid'
  | 'Credited'
  | 'Expired'

export type Doc = {
  id: string
  number: string
  kind: DocumentKind
  state: DocState
  template?: DocTemplate
  clientId: string
  client: Client
  business: Business
  issued: string
  due: string
  items: Item[]
  discount: number // basis points (0..10000 = 0%..100%)
  tax: number // basis points (0..10000 = 0%..100%)
  notes: string
  signature?: Signature
  sourceId?: string
}

export type PaymentMethod = 'Bank transfer' | 'Cash' | 'Mobile money' | 'Card'

export type PaymentReversal = {
  id: string
  date: string
  reason: string
}

export type Payment = {
  id: string
  receiptNumber?: string
  invoiceId: string
  date: string
  amount: number // integer minor units (pesewas)
  method: PaymentMethod
  reference: string
  reversed?: PaymentReversal
}

export type Credit = {
  id: string
  number: string
  invoiceId: string
  date: string
  amount: number // integer minor units (pesewas)
  reason: string
}

export type Expense = {
  id: string
  date: string
  vendor: string
  category: string
  amount: number // integer minor units (pesewas)
  note: string
}

export type RecurringInterval = 'Monthly' | 'Quarterly'

export type Recurring = {
  id: string
  templateId: string
  next: string
  interval: RecurringInterval
  active: boolean
  anchorDay?: number
  lastGeneratedAt?: string
  lastGeneratedDocId?: string
}

export type State = {
  version: 2
  preset: Preset
  business: Business
  clients: Client[]
  docs: Doc[]
  payments: Payment[]
  credits: Credit[]
  expenses: Expense[]
  recurring: Recurring[]
  sequence: number
}

export type AgingBucket = {
  label: string
  range: string
  amount: number
  count: number
  tone: 'blue' | 'amber' | 'orange' | 'red'
}

export type CashSeriesPoint = {
  label: string
  start: string
  end: string
  in: number
  out: number
}

export type CategoryBreakdown = {
  category: string
  amount: number
  count: number
  share: number
}

export type ClientSummary = {
  client: Client
  invoiceCount: number
  quoteCount: number
  netInvoiced: number
  received: number
  credited: number
  outstanding: number
  overdue: number
  collectionRate: number
}
