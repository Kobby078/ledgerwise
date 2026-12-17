import { jsPDF } from 'jspdf'
import {
  type Payment,
  type State,
  balance,
  credited,
  dateLabel,
  paid,
  plainMoney,
  totals,
} from '../domain'
import { CONTENT_W, MARGIN, PAGE_W, applyFooters, drawText, drawWrapped } from './shared'

export function receiptPdf(s: State, payment: Payment): jsPDF {
  const invoice = s.docs.find((d) => d.id === payment.invoiceId)
  if (!invoice) throw new Error('Linked invoice not found for this payment receipt.')

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const isReversed = Boolean(payment.reversed)
  const receiptNo = payment.receiptNumber || `RCT-${payment.id.slice(0, 6).toUpperCase()}`

  // Top accent bar
  pdf.setFillColor(isReversed ? 180 : 20, isReversed ? 62 : 112, isReversed ? 58 : 88)
  pdf.rect(0, 0, PAGE_W, 6, 'F')

  let y = 22
  drawText(pdf, invoice.business.name, MARGIN, y, {
    size: 18,
    style: 'bold',
    color: [18, 33, 62],
  })
  drawText(pdf, isReversed ? 'REVERSED RECEIPT' : 'PAYMENT RECEIPT', PAGE_W - MARGIN, y, {
    size: 18,
    style: 'bold',
    color: isReversed ? [180, 62, 58] : [20, 112, 88],
    align: 'right',
  })

  let leftY = drawWrapped(
    pdf,
    [invoice.business.address, invoice.business.email, invoice.business.phone]
      .filter(Boolean)
      .join('\n'),
    MARGIN,
    y + 6,
    95,
    { size: 8.8, color: [92, 107, 130] },
  )

  drawText(pdf, receiptNo, PAGE_W - MARGIN, y + 7, {
    size: 11.5,
    style: 'bold',
    color: [18, 33, 62],
    align: 'right',
  })
  drawText(pdf, `Date: ${dateLabel(payment.date)}`, PAGE_W - MARGIN, y + 13, {
    size: 9,
    color: [92, 107, 130],
    align: 'right',
  })

  y = Math.max(leftY, y + 20) + 6

  // Highlighted amount confirmation banner
  pdf.setFillColor(isReversed ? 253 : 235, isReversed ? 240 : 248, isReversed ? 239 : 244)
  pdf.roundedRect(MARGIN, y, CONTENT_W, 24, 2.5, 2.5, 'F')
  drawText(
    pdf,
    isReversed ? 'REVERSED PAYMENT AMOUNT' : 'AMOUNT RECEIVED',
    MARGIN + 7,
    y + 8,
    {
      size: 8,
      style: 'bold',
      color: isReversed ? [180, 62, 58] : [20, 112, 88],
    },
  )
  drawText(pdf, plainMoney(payment.amount), MARGIN + 7, y + 17.5, {
    size: 19,
    style: 'bold',
    color: isReversed ? [150, 42, 38] : [16, 86, 67],
  })
  drawText(pdf, `METHOD: ${payment.method.toUpperCase()}`, PAGE_W - MARGIN - 7, y + 10, {
    size: 8.5,
    style: 'bold',
    color: [71, 85, 105],
    align: 'right',
  })
  drawText(
    pdf,
    `REF: ${payment.reference || 'Not specified'}`,
    PAGE_W - MARGIN - 7,
    y + 16.5,
    {
      size: 8.5,
      color: [92, 107, 130],
      align: 'right',
    },
  )

  y += 34

  // Received from / Applied to
  drawText(pdf, 'RECEIVED FROM', MARGIN, y, { size: 8, style: 'bold', color: [100, 116, 139] })
  drawText(pdf, 'APPLIED TO INVOICE', 120, y, { size: 8, style: 'bold', color: [100, 116, 139] })
  y += 5.5

  drawText(pdf, invoice.client.name, MARGIN, y, {
    size: 11,
    style: 'bold',
    color: [18, 33, 62],
  })
  drawText(pdf, invoice.number, 120, y, {
    size: 11,
    style: 'bold',
    color: [40, 91, 217],
  })

  const clientY = drawWrapped(
    pdf,
    [invoice.client.contact, invoice.client.address, invoice.client.email]
      .filter(Boolean)
      .join('\n'),
    MARGIN,
    y + 5,
    92,
    { size: 8.8, color: [92, 107, 130] },
  )
  const invY = drawWrapped(
    pdf,
    `Issued: ${dateLabel(invoice.issued)}\nDue: ${dateLabel(invoice.due)}\nInvoice Total: ${plainMoney(totals(invoice).total)}`,
    120,
    y + 5,
    72,
    { size: 8.8, color: [92, 107, 130] },
  )

  y = Math.max(clientY, invY) + 10

  // Settlement breakdown table
  pdf.setFillColor(238, 243, 251)
  pdf.rect(MARGIN, y - 5, CONTENT_W, 8.5, 'F')
  drawText(pdf, 'SETTLEMENT SUMMARY', MARGIN + 3, y, {
    size: 8,
    style: 'bold',
    color: [24, 36, 59],
  })
  drawText(pdf, 'AMOUNT', PAGE_W - MARGIN - 3, y, {
    size: 8,
    style: 'bold',
    color: [24, 36, 59],
    align: 'right',
  })
  y += 10

  const invTotal = totals(invoice).total
  const totalPaid = paid(s, invoice)
  const totalCredits = credited(s, invoice)
  const remaining = balance(s, invoice)

  const summaryRows: [string, string, boolean][] = [
    [`Original Invoice (${invoice.number})`, plainMoney(invTotal), false],
    [`This Receipt (${receiptNo})`, plainMoney(payment.amount), true],
    ['Total Active Payments on Invoice', plainMoney(totalPaid), false],
    ['Total Credit Notes Applied', plainMoney(totalCredits), false],
    ['Current Outstanding Balance', plainMoney(remaining), true],
  ]

  for (const [label, val, bold] of summaryRows) {
    drawText(pdf, label, MARGIN + 3, y, {
      size: bold ? 9.8 : 9.2,
      style: bold ? 'bold' : 'normal',
      color: bold ? [18, 33, 62] : [71, 85, 105],
    })
    drawText(pdf, val, PAGE_W - MARGIN - 3, y, {
      size: bold ? 9.8 : 9.2,
      style: bold ? 'bold' : 'normal',
      color: [18, 33, 62],
      align: 'right',
    })
    y += 7.5
    pdf.setDrawColor(226, 232, 240)
    pdf.setLineWidth(0.2)
    pdf.line(MARGIN, y - 3.5, PAGE_W - MARGIN, y - 3.5)
  }

  if (payment.reversed) {
    y += 8
    pdf.setFillColor(253, 240, 239)
    pdf.roundedRect(MARGIN, y, CONTENT_W, 20, 2, 2, 'F')
    drawText(pdf, 'REVERSAL AUDIT RECORD', MARGIN + 5, y + 6.5, {
      size: 8.5,
      style: 'bold',
      color: [180, 62, 58],
    })
    drawWrapped(
      pdf,
      `Reversed on ${dateLabel(payment.reversed.date)} - Reason: ${payment.reversed.reason}`,
      MARGIN + 5,
      y + 12.5,
      CONTENT_W - 10,
      { size: 8.8, color: [130, 42, 38] },
    )
  }

  applyFooters(
    pdf,
    'Ledgerwise demo payment receipt | Bookkeeping confirmation only, no live payment processed',
  )
  return pdf
}
