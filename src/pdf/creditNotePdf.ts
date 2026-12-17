import { jsPDF } from 'jspdf'
import {
  type Credit,
  type State,
  balance,
  credited,
  dateLabel,
  paid,
  plainMoney,
  totals,
} from '../domain'
import { CONTENT_W, MARGIN, PAGE_W, applyFooters, drawText, drawWrapped } from './shared'

export function creditNotePdf(s: State, credit: Credit): jsPDF {
  const invoice = s.docs.find((d) => d.id === credit.invoiceId)
  if (!invoice) throw new Error('Linked invoice not found for this credit note.')

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })

  // Deep slate-indigo accent bar
  pdf.setFillColor(48, 63, 110)
  pdf.rect(0, 0, PAGE_W, 6, 'F')

  let y = 22
  drawText(pdf, invoice.business.name, MARGIN, y, {
    size: 18,
    style: 'bold',
    color: [18, 33, 62],
  })
  drawText(pdf, 'CREDIT NOTE', PAGE_W - MARGIN, y, {
    size: 20,
    style: 'bold',
    color: [48, 63, 110],
    align: 'right',
  })

  const leftY = drawWrapped(
    pdf,
    [invoice.business.address, invoice.business.email, invoice.business.phone]
      .filter(Boolean)
      .join('\n'),
    MARGIN,
    y + 6,
    95,
    { size: 8.8, color: [92, 107, 130] },
  )

  drawText(pdf, credit.number, PAGE_W - MARGIN, y + 7, {
    size: 11.5,
    style: 'bold',
    color: [18, 33, 62],
    align: 'right',
  })
  drawText(pdf, `Issued: ${dateLabel(credit.date)}`, PAGE_W - MARGIN, y + 13, {
    size: 9,
    color: [92, 107, 130],
    align: 'right',
  })
  drawText(pdf, `Reference Invoice: ${invoice.number}`, PAGE_W - MARGIN, y + 18.5, {
    size: 9,
    style: 'bold',
    color: [40, 91, 217],
    align: 'right',
  })

  y = Math.max(leftY, y + 24) + 6
  pdf.setDrawColor(226, 232, 240)
  pdf.setLineWidth(0.3)
  pdf.line(MARGIN, y, PAGE_W - MARGIN, y)
  y += 8

  // Client snapshot
  drawText(pdf, 'CREDITED TO', MARGIN, y, { size: 8, style: 'bold', color: [100, 116, 139] })
  drawText(pdf, 'CREDIT AMOUNT', PAGE_W - MARGIN, y, {
    size: 8,
    style: 'bold',
    color: [100, 116, 139],
    align: 'right',
  })
  y += 5.5

  drawText(pdf, invoice.client.name, MARGIN, y, {
    size: 11.5,
    style: 'bold',
    color: [18, 33, 62],
  })
  drawText(pdf, plainMoney(credit.amount), PAGE_W - MARGIN, y + 1, {
    size: 15,
    style: 'bold',
    color: [48, 63, 110],
    align: 'right',
  })

  const clientY = drawWrapped(
    pdf,
    [invoice.client.contact, invoice.client.address, invoice.client.email]
      .filter(Boolean)
      .join('\n'),
    MARGIN,
    y + 5,
    105,
    { size: 8.8, color: [92, 107, 130] },
  )
  y = Math.max(clientY, y + 12) + 10

  // Credit details table
  pdf.setFillColor(238, 242, 249)
  pdf.rect(MARGIN, y - 5, CONTENT_W, 8.5, 'F')
  drawText(pdf, 'CREDIT DESCRIPTION / REASON', MARGIN + 3, y, {
    size: 8,
    style: 'bold',
    color: [24, 36, 59],
  })
  drawText(pdf, 'INVOICE', 142, y, {
    size: 8,
    style: 'bold',
    color: [24, 36, 59],
    align: 'right',
  })
  drawText(pdf, 'CREDIT', PAGE_W - MARGIN - 3, y, {
    size: 8,
    style: 'bold',
    color: [24, 36, 59],
    align: 'right',
  })
  y += 10

  const reasonEndY = drawWrapped(pdf, credit.reason, MARGIN + 3, y, 108, {
    size: 9.5,
    color: [18, 33, 62],
  })
  drawText(pdf, invoice.number, 142, y, { size: 9.2, color: [71, 85, 105], align: 'right' })
  drawText(pdf, plainMoney(credit.amount), PAGE_W - MARGIN - 3, y, {
    size: 9.5,
    style: 'bold',
    color: [18, 33, 62],
    align: 'right',
  })

  y = Math.max(reasonEndY, y + 7) + 4
  pdf.setDrawColor(226, 232, 240)
  pdf.setLineWidth(0.25)
  pdf.line(MARGIN, y, PAGE_W - MARGIN, y)
  y += 12

  // Adjusted invoice ledger summary
  const invTotal = totals(invoice).total
  const totalPaid = paid(s, invoice)
  const totalCredited = credited(s, invoice)
  const remaining = balance(s, invoice)

  const sumLeft = 108
  const rows: [string, string, boolean][] = [
    [`Original Invoice Total (${invoice.number})`, plainMoney(invTotal), false],
    ['Active Payments Recorded', plainMoney(totalPaid), false],
    ['Total Credits Applied to Invoice', plainMoney(totalCredited), true],
    ['Adjusted Remaining Balance', plainMoney(remaining), true],
  ]

  for (const [label, val, bold] of rows) {
    drawText(pdf, label, sumLeft, y, {
      size: bold ? 9.5 : 9,
      style: bold ? 'bold' : 'normal',
      color: bold ? [18, 33, 62] : [92, 107, 130],
    })
    drawText(pdf, val, PAGE_W - MARGIN - 2.5, y, {
      size: bold ? 9.8 : 9,
      style: bold ? 'bold' : 'normal',
      color: [18, 33, 62],
      align: 'right',
    })
    y += 7.5
  }

  y += 8
  drawText(pdf, 'CREDIT APPLICATION NOTE', MARGIN, y, {
    size: 8,
    style: 'bold',
    color: [100, 116, 139],
  })
  drawWrapped(
    pdf,
    'This credit note reduces the unsettled balance of the referenced invoice in Ledgerwise. Credit notes do not initiate external cash refunds or bank transfers.',
    MARGIN,
    y + 5,
    CONTENT_W,
    { size: 8.8, color: [92, 107, 130] },
  )

  applyFooters(
    pdf,
    'Ledgerwise demo credit note | Reduces unsettled invoice balances only, not a tax credit filing',
  )
  return pdf
}
