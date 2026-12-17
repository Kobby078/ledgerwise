import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../src/seed'
import {
  addCredit,
  addExpense,
  addMonths,
  addPayment,
  balance,
  blankDoc,
  blankItem,
  cashSeries,
  changeDoc,
  clientSummaries,
  convertQuote,
  credited,
  csv,
  deleteExpense,
  duplicateDoc,
  expensesByCategory,
  generateRecurring,
  id,
  metrics,
  paid,
  receivablesAging,
  reversePayment,
  saveBusiness,
  saveClient,
  saveDoc,
  saveRecurring,
  status,
  today,
  toggleRecurring,
  totals,
  validateAndMigrateState,
} from '../src/domain'
import { creditNotePdf, documentPdf, receiptPdf } from '../src/pdf'

function setup() {
  const s = seed()
  const d = {
    ...blankDoc(s, 'Invoice'),
    items: [{ ...blankItem(), description: 'Project work', quantity: 2, rate: 50000 }],
  }
  const n = saveDoc(s, d, true)
  return { s: n, d: n.docs[0] }
}

test('three presets contain clients, invoices, quotes and expenses', () => {
  for (const p of ['Creative studio', 'Consulting firm', 'Field services'] as const) {
    const s = seed(p)
    assert.equal(s.clients.length, 4)
    assert.equal(s.docs.length, 13)
    assert.equal(s.expenses.length, 7)
    assert.equal(s.recurring.length, 1)
    assert.ok(metrics(s).billed > 0)
  }
})

test('discount calculated before tax in integer minor units', () => {
  const d = {
    items: [{ id: 'x', description: 'Work', quantity: 3, rate: 10000 }],
    discount: 1250,
    tax: 1000,
  }
  assert.deepEqual(totals(d), {
    subtotal: 30000,
    discount: 3750,
    net: 26250,
    tax: 2625,
    total: 28875,
  })
})

test('draft save issues immutable numbered document', () => {
  const s = seed()
  const d = { ...blankDoc(s, 'Invoice'), items: [{ ...blankItem(), description: 'Work', rate: 1000 }] }
  let n = saveDoc(s, d)
  assert.equal(n.docs[0].state, 'Draft')
  const num = n.docs[0].number
  n = saveDoc(n, n.docs[0], true)
  assert.equal(n.docs[0].number, num)
  assert.equal(n.docs[0].state, 'Issued')
  assert.throws(() => saveDoc(n, { ...n.docs[0], notes: 'changed' }))
})

test('invalid dates, rates, templates and missing client rejected', () => {
  const { s, d } = setup()
  const f = { ...d, id: id(), state: 'Draft' as const }
  assert.throws(() => saveDoc(s, { ...f, clientId: 'bad' }))
  assert.throws(() => saveDoc(s, { ...f, due: '2020-01-01' }))
  assert.throws(() => saveDoc(s, { ...f, items: [{ ...f.items[0], rate: -1 }] }))
  assert.throws(() => saveDoc(s, { ...f, template: 'invalid' as unknown as 'executive' }))
})

test('partial payment assigns receipt number, updates balance and rejects overpayment', () => {
  const { s, d } = setup()
  const n = addPayment(s, d.id, { amount: 25000, date: today(), method: 'Cash', reference: 'test' })
  assert.match(n.payments[0].receiptNumber || '', /^RCT-\d{4,}$/)
  assert.equal(paid(n, d), 25000)
  assert.equal(balance(n, d), 75000)
  assert.throws(() =>
    addPayment(n, d.id, { amount: 75001, date: today(), method: 'Cash', reference: '' }),
  )
})

test('payment reversal is append-only, restores balance and blocks double reversal', () => {
  const { s, d } = setup()
  const paidState = addPayment(s, d.id, {
    amount: 40000,
    date: today(),
    method: 'Bank transfer',
    reference: 'FT-100',
  })
  const pmt = paidState.payments[0]
  assert.equal(balance(paidState, d), 60000)
  assert.throws(() => reversePayment(paidState, pmt.id, '', today()))
  const reversedState = reversePayment(paidState, pmt.id, 'Duplicate entry', today())
  assert.equal(reversedState.payments.length, paidState.payments.length)
  assert.ok(reversedState.payments[0].reversed)
  assert.equal(paid(reversedState, d), 0)
  assert.equal(balance(reversedState, d), 100000)
  assert.equal(status(reversedState, d), 'Unpaid')
  assert.throws(() => reversePayment(reversedState, pmt.id, 'Again', today()))
})

test('credit note reduces outstanding and preserves paid amount', () => {
  const { s, d } = setup()
  let n = addPayment(s, d.id, { amount: 20000, date: today(), method: 'Cash', reference: '' })
  n = addCredit(n, d.id, { amount: 10000, date: today(), reason: 'Adjustment' })
  assert.equal(credited(n, d), 10000)
  assert.equal(paid(n, d), 20000)
  assert.equal(balance(n, d), 70000)
  assert.throws(() => addCredit(n, d.id, { amount: 70001, date: today(), reason: 'too much' }))
  assert.throws(() => addCredit(n, d.id, { amount: 1, date: today(), reason: '' }))
})

test('issued invoice can be voided before settlement but not after payment', () => {
  const { s, d } = setup()
  assert.equal(changeDoc(s, d.id, 'Voided').docs[0].state, 'Voided')
  const n = addPayment(s, d.id, { amount: 100, date: today(), method: 'Card', reference: '' })
  assert.throws(() => changeDoc(n, d.id, 'Voided'))
})

test('accepted quote converts once; source remains converted', () => {
  let s = seed()
  const d = {
    ...blankDoc(s, 'Quote'),
    items: [{ ...blankItem(), description: 'Proposal', rate: 18000 }],
  }
  s = saveDoc(s, d, true)
  assert.throws(() => convertQuote(s, d.id))
  s = changeDoc(s, d.id, 'Accepted')
  s = convertQuote(s, d.id)
  assert.equal(s.docs[0].kind, 'Invoice')
  assert.equal(s.docs[0].state, 'Draft')
  assert.equal(s.docs.find((x) => x.id === d.id)?.state, 'Converted')
  assert.throws(() => convertQuote(s, d.id))
})

test('client and business profile edits do not alter issued document snapshots', () => {
  const { s, d } = setup()
  const c = s.clients.find((cl) => cl.id === d.clientId)!
  let n = saveClient(s, { ...c, name: 'Changed Client Ltd' })
  n = saveBusiness(n, { ...n.business, name: 'Renamed Studio Holdings' })
  const frozenDoc = n.docs.find((x) => x.id === d.id)!
  assert.equal(frozenDoc.client.name, d.client.name)
  assert.equal(frozenDoc.business.name, d.business.name)
  assert.equal(n.business.name, 'Renamed Studio Holdings')
})

test('document duplication creates fresh draft referencing original sourceId', () => {
  const { s, d } = setup()
  const dup = duplicateDoc(s, d.id)
  assert.notEqual(dup.id, d.id)
  assert.equal(dup.state, 'Draft')
  assert.equal(dup.number, 'DRAFT')
  assert.equal(dup.sourceId, d.id)
})

test('recurring due schedule generates draft, advances date, pauses and prevents future run', () => {
  const { s, d } = setup()
  const r = { id: id(), templateId: d.id, next: today(), interval: 'Monthly' as const, active: true }
  const saved = saveRecurring(s, r)
  const paused = toggleRecurring(saved, r.id)
  assert.throws(() => generateRecurring(paused, r.id))

  const next = generateRecurring(saved, r.id)
  assert.equal(next.docs[0].state, 'Draft')
  assert.equal(next.docs[0].sourceId, d.id)
  const updatedRec = next.recurring.find((x) => x.id === r.id)!
  assert.equal(updatedRec.next, addMonths(today(), 1, updatedRec.anchorDay))
  assert.equal(updatedRec.lastGeneratedAt, today())
  assert.throws(() => generateRecurring(next, r.id))
})

test('month rollover clamps to month end and preserves anchor day on subsequent months', () => {
  assert.equal(addMonths('2024-01-31', 1, 31), '2024-02-29')
  const feb = addMonths('2026-01-31', 1, 31)
  assert.equal(feb, '2026-02-28')
  const mar = addMonths(feb, 1, 31)
  assert.equal(mar, '2026-03-31')
})

test('expense add/delete and analytics functions track real recorded data', () => {
  const s = seed()
  const old = metrics(s)
  const expId = id()
  const added = addExpense(s, {
    id: expId,
    vendor: 'Test Vendor',
    category: 'Software',
    date: today(),
    amount: 5000,
    note: '',
  })
  assert.equal(metrics(added).expenses, old.expenses + 5000)
  const removed = deleteExpense(added, expId)
  assert.equal(metrics(removed).expenses, old.expenses)
  assert.throws(() =>
    addExpense(s, {
      id: id(),
      vendor: 'X',
      category: 'Other',
      amount: -1,
      date: today(),
      note: '',
    }),
  )

  const aging = receivablesAging(s)
  assert.equal(aging.length, 4)
  assert.equal(
    aging.reduce((sum, b) => sum + b.amount, 0),
    metrics(s).outstanding,
  )

  const series = cashSeries(s, 30)
  assert.equal(series.length, 6)
  const cats = expensesByCategory(s)
  assert.ok(cats.length > 0)
  const summaries = clientSummaries(s)
  assert.equal(summaries.length, 4)
})

test('backup validator migrates v1 state to v2 and rejects corrupt payloads', () => {
  const s = seed()
  const v1Like = {
    ...s,
    version: 1,
    payments: s.payments.map(({ receiptNumber: _r, ...rest }) => rest),
  }
  const migrated = validateAndMigrateState(v1Like)
  assert.equal(migrated.version, 2)
  assert.ok(migrated.payments.every((p) => Boolean(p.receiptNumber)))
  assert.throws(() => validateAndMigrateState(null))
  assert.throws(() => validateAndMigrateState({ version: 99 }))
})

test('CSV protects formula text and escapes quotes', () => {
  assert.equal(csv([['=SUM(1,2)', 'a"b', 2]]), '"\'=SUM(1,2)","a""b","2"')
})

test('PDF generators produce valid headers for all 3 templates, multi-page invoices, receipts and credit notes', () => {
  const { s, d } = setup()
  const long = {
    ...d,
    items: Array.from({ length: 25 }, (_, i) => ({
      id: String(i),
      description: 'Long item ' + 'Detailed work description '.repeat(7),
      quantity: 1,
      rate: 1000,
    })),
  }
  for (const template of ['executive', 'editorial', 'minimal'] as const) {
    const pdf = documentPdf(s, { ...long, template })
    assert.ok(pdf.output().startsWith('%PDF-'))
    assert.ok(pdf.getNumberOfPages() > 1)
  }

  let settled = addPayment(s, d.id, {
    amount: 30000,
    date: today(),
    method: 'Bank transfer',
    reference: 'FT-909',
  })
  const rPdf = receiptPdf(settled, settled.payments[0])
  assert.ok(rPdf.output().startsWith('%PDF-'))

  const reversed = reversePayment(settled, settled.payments[0].id, 'Correction', today())
  const revPdf = receiptPdf(reversed, reversed.payments[0])
  assert.ok(revPdf.output().startsWith('%PDF-'))

  settled = addCredit(settled, d.id, {
    amount: 15000,
    date: today(),
    reason: 'Agreed fee credit',
  })
  const cPdf = creditNotePdf(settled, settled.credits[0])
  assert.ok(cPdf.output().startsWith('%PDF-'))
})

test('temporary signature validates PNG data URL, freezes on issue and renders in PDF', () => {
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const s = seed()
  const sig = {
    mode: 'type' as const,
    dataUrl: tinyPng,
    typedText: 'Ama Mensah',
    signerName: 'Ama Mensah',
    signerTitle: 'Managing Partner',
    updatedAt: today(),
  }
  const badDraft = {
    ...blankDoc(s, 'Invoice'),
    items: [{ ...blankItem(), description: 'Signed engagement', rate: 10000 }],
    signature: { ...sig, dataUrl: 'javascript:alert(1)' },
  }
  assert.throws(() => saveDoc(s, badDraft, true))

  const draft = { ...badDraft, signature: sig }
  let next = saveDoc(s, draft, true)
  const issuedDoc = next.docs[0]
  assert.equal(issuedDoc.signature?.signerName, 'Ama Mensah')

  // Updating business profile signature later does not alter issued document snapshot
  next = saveBusiness(next, { ...next.business, signature: undefined })
  assert.equal(next.docs.find((x) => x.id === issuedDoc.id)?.signature?.signerName, 'Ama Mensah')

  const pdf = documentPdf(next, issuedDoc)
  assert.ok(pdf.output().startsWith('%PDF-'))
})
