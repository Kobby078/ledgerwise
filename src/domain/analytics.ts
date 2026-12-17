import type {
  AgingBucket,
  CashSeriesPoint,
  CategoryBreakdown,
  ClientSummary,
  State,
} from './types'
import { dateLabel, daysBetween, today, totals } from './money'
import { balance, credited, paid } from './documents'

export const issuedInvoices = (s: State) =>
  s.docs.filter((d) => d.kind === 'Invoice' && d.state === 'Issued')

export function metrics(s: State) {
  const docs = issuedInvoices(s)
  const grossBilled = docs.reduce((sum, d) => sum + totals(d).total, 0)
  const creditsTotal = docs.reduce((sum, d) => sum + credited(s, d), 0)
  const billed = grossBilled - creditsTotal
  const received = s.payments
    .filter((p) => !p.reversed)
    .reduce((sum, p) => sum + p.amount, 0)
  const outstanding = docs.reduce((sum, d) => sum + balance(s, d), 0)
  const overdueDocs = docs.filter((d) => d.due < today() && balance(s, d) > 0)
  const overdue = overdueDocs.reduce((sum, d) => sum + balance(s, d), 0)
  const expenses = s.expenses.reduce((sum, e) => sum + e.amount, 0)
  const collectionRate = billed > 0 ? Math.min(100, Math.round((received / billed) * 100)) : 0

  return {
    grossBilled,
    creditsTotal,
    billed,
    received,
    outstanding,
    overdue,
    overdueCount: overdueDocs.length,
    expenses,
    collectionRate,
  }
}

export function receivablesAging(s: State): AgingBucket[] {
  const now = today()
  const buckets: AgingBucket[] = [
    { label: 'Current', range: 'Not yet due', amount: 0, count: 0, tone: 'blue' },
    { label: '1–30 days', range: 'Recently overdue', amount: 0, count: 0, tone: 'amber' },
    { label: '31–60 days', range: 'Follow-up needed', amount: 0, count: 0, tone: 'orange' },
    { label: '60+ days', range: 'Critical aging', amount: 0, count: 0, tone: 'red' },
  ]

  for (const d of issuedInvoices(s)) {
    const bal = balance(s, d)
    if (bal <= 0) continue
    const overdueDays = daysBetween(d.due, now)
    const idx = overdueDays <= 0 ? 0 : overdueDays <= 30 ? 1 : overdueDays <= 60 ? 2 : 3
    buckets[idx].amount += bal
    buckets[idx].count += 1
  }

  return buckets
}

export function cashSeries(s: State, periodDays: number): CashSeriesPoint[] {
  const bucketCount = periodDays >= 180 ? 8 : 6
  const activePmts = s.payments.filter((p) => !p.reversed)
  return Array.from({ length: bucketCount }, (_, i) => {
    const start = today(1 - periodDays + Math.floor((i * periodDays) / bucketCount))
    const end = today(-periodDays + Math.floor(((i + 1) * periodDays) / bucketCount))
    const labelParts = dateLabel(start).split(' ')
    const label = labelParts.slice(0, 2).join(' ')
    return {
      label,
      start,
      end,
      in: activePmts
        .filter((p) => p.date >= start && p.date <= end)
        .reduce((sum, p) => sum + p.amount, 0),
      out: s.expenses
        .filter((e) => e.date >= start && e.date <= end)
        .reduce((sum, e) => sum + e.amount, 0),
    }
  })
}

export function expensesByCategory(s: State, periodDays?: number): CategoryBreakdown[] {
  const from = periodDays ? today(1 - periodDays) : null
  const now = today()
  const filtered = from
    ? s.expenses.filter((e) => e.date >= from && e.date <= now)
    : s.expenses
  const total = filtered.reduce((sum, e) => sum + e.amount, 0)
  const map = new Map<string, { amount: number; count: number }>()
  for (const e of filtered) {
    const cur = map.get(e.category) || { amount: 0, count: 0 }
    cur.amount += e.amount
    cur.count += 1
    map.set(e.category, cur)
  }
  return Array.from(map.entries())
    .map(([category, { amount, count }]) => ({
      category,
      amount,
      count,
      share: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

export function clientSummaries(s: State): ClientSummary[] {
  const invs = issuedInvoices(s)
  const now = today()
  return s.clients.map((client) => {
    const clientInvs = invs.filter((d) => d.clientId === client.id)
    const quoteCount = s.docs.filter((d) => d.kind === 'Quote' && d.clientId === client.id).length
    const netInvoiced = clientInvs.reduce((sum, d) => sum + totals(d).total - credited(s, d), 0)
    const received = clientInvs.reduce((sum, d) => sum + paid(s, d), 0)
    const creditedTotal = clientInvs.reduce((sum, d) => sum + credited(s, d), 0)
    const outstanding = clientInvs.reduce((sum, d) => sum + balance(s, d), 0)
    const overdue = clientInvs
      .filter((d) => d.due < now)
      .reduce((sum, d) => sum + balance(s, d), 0)
    const collectionRate =
      netInvoiced > 0 ? Math.min(100, Math.round((received / netInvoiced) * 100)) : 0

    return {
      client,
      invoiceCount: clientInvs.length,
      quoteCount,
      netInvoiced,
      received,
      credited: creditedTotal,
      outstanding,
      overdue,
      collectionRate,
    }
  })
}
