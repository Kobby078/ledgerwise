import type { Doc } from './types'

export const MAX_MINOR_AMOUNT = 100_000_000_000 // GHS 1,000,000,000.00
export const MAX_LINE_ITEMS = 25
export const MAX_QUANTITY = 100_000

export const id = (): string => crypto.randomUUID()

export const today = (offsetDays = 0): string => {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export const validDate = (d: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d

export const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const daysBetween = (from: string, to: string): number => {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / 86_400_000)
}

export function addMonths(date: string, months: number, anchorDay?: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const targetDay = anchorDay && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : d
  const v = new Date(Date.UTC(y, m - 1 + months, 1))
  const lastDay = new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth() + 1, 0)).getUTCDate()
  v.setUTCDate(Math.min(targetDay, lastDay))
  return v.toISOString().slice(0, 10)
}

export const amountOk = (n: number): boolean =>
  Number.isSafeInteger(n) && n >= 0 && n <= MAX_MINOR_AMOUNT

export const money = (minorUnits: number): string =>
  new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100)

export const plainMoney = (minorUnits: number): string => {
  const sign = minorUnits < 0 ? '-' : ''
  const abs = Math.abs(minorUnits) / 100
  return `${sign}GHS ${abs.toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export const compactMoney = (minorUnits: number): string => {
  const value = minorUnits / 100
  if (Math.abs(value) >= 1_000_000) return `GHS ${(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1_000) return `GHS ${(value / 1_000).toFixed(1)}k`
  return `GHS ${Math.round(value)}`
}

export const dateLabel = (d: string): string =>
  !validDate(d)
    ? '—'
    : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(`${d}T12:00:00Z`),
      )

export function lineTotal(quantity: number, rate: number): number {
  return Math.round(quantity * rate)
}

export function totals(d: Pick<Doc, 'items' | 'discount' | 'tax'>) {
  const subtotal = d.items.reduce((sum, item) => sum + lineTotal(item.quantity, item.rate), 0)
  const discount = Math.round((subtotal * d.discount) / 10000)
  const net = subtotal - discount
  const tax = Math.round((net * d.tax) / 10000)
  return { subtotal, discount, net, tax, total: net + tax }
}

export function csv(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((v) => {
          let str = String(v)
          if (typeof v === 'string' && (/^[\s]*[=+\-@]/.test(str) || /^[\t\r\n]/.test(str))) {
            str = "'" + str
          }
          return '"' + str.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}
