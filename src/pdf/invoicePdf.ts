import { jsPDF } from 'jspdf'
import {
  type Doc,
  type DocTemplate,
  type State,
  balance,
  credited,
  dateLabel,
  lineTotal,
  paid,
  plainMoney,
  status,
  totals,
} from '../domain'
import { CONTENT_W, MARGIN, PAGE_W, type RGB, applyFooters, drawText, drawWrapped } from './shared'

type ThemePalette = {
  bar: RGB
  accent: RGB
  heading: RGB
  muted: RGB
  tableHeadBg: RGB
  tableHeadText: RGB
  dueBg: RGB
  dueText: RGB
  rule: RGB
}

const PALETTES: Record<DocTemplate, ThemePalette> = {
  executive: {
    bar: [18, 37, 74],
    accent: [40, 91, 217],
    heading: [18, 33, 62],
    muted: [92, 107, 130],
    tableHeadBg: [238, 243, 251],
    tableHeadText: [24, 36, 59],
    dueBg: [235, 242, 255],
    dueText: [29, 71, 179],
    rule: [224, 231, 242],
  },
  editorial: {
    bar: [23, 37, 64],
    accent: [160, 112, 46],
    heading: [17, 24, 39],
    muted: [98, 108, 124],
    tableHeadBg: [246, 244, 239],
    tableHeadText: [31, 41, 55],
    dueBg: [250, 246, 237],
    dueText: [130, 86, 29],
    rule: [226, 221, 210],
  },
  minimal: {
    bar: [30, 41, 59],
    accent: [51, 65, 85],
    heading: [15, 23, 42],
    muted: [100, 116, 139],
    tableHeadBg: [248, 250, 252],
    tableHeadText: [51, 65, 85],
    dueBg: [241, 245, 249],
    dueText: [15, 23, 42],
    rule: [226, 232, 240],
  },
}

export function documentPdf(s: State, d: Doc): jsPDF {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const template: DocTemplate = d.template || 'executive'
  const palette = PALETTES[template]
  const docStatus = status(s, d)
  let y = 20

  const addContinuationPage = () => {
    pdf.addPage()
    y = 18
    if (template === 'executive') {
      pdf.setFillColor(...palette.bar)
      pdf.rect(0, 0, PAGE_W, 3, 'F')
    }
    drawText(pdf, `${d.business.name} - ${d.kind} ${d.number}`, MARGIN, y, {
      size: 9,
      style: 'bold',
      color: palette.muted,
    })
    drawText(pdf, docStatus.toUpperCase(), PAGE_W - MARGIN, y, {
      size: 8.5,
      style: 'bold',
      color: palette.accent,
      align: 'right',
    })
    y += 8
  }

  // Top visual signature by template
  if (template === 'executive') {
    pdf.setFillColor(...palette.bar)
    pdf.rect(0, 0, PAGE_W, 6, 'F')
    pdf.setFillColor(...palette.accent)
    pdf.rect(0, 6, PAGE_W * 0.36, 1.5, 'F')
    y = 22
  } else if (template === 'editorial') {
    pdf.setDrawColor(...palette.bar)
    pdf.setLineWidth(1.2)
    pdf.line(MARGIN, 13, PAGE_W - MARGIN, 13)
    pdf.setDrawColor(...palette.accent)
    pdf.setLineWidth(0.35)
    pdf.line(MARGIN, 15, PAGE_W - MARGIN, 15)
    y = 24
  } else {
    y = 20
  }

  // Business header left, document title right
  drawText(pdf, d.business.name, MARGIN, y, {
    size: template === 'editorial' ? 18 : 19,
    style: 'bold',
    color: palette.heading,
  })
  drawText(pdf, d.kind.toUpperCase(), PAGE_W - MARGIN, y, {
    size: 22,
    style: 'bold',
    color: template === 'minimal' ? palette.heading : palette.accent,
    align: 'right',
  })

  let leftY = y + 6
  if (d.business.tagline) {
    leftY = drawWrapped(pdf, d.business.tagline, MARGIN, leftY, 96, {
      size: 8.5,
      color: palette.accent,
    })
  }
  const bizDetails = [d.business.address, d.business.email, d.business.phone]
    .filter(Boolean)
    .join('\n')
  leftY = drawWrapped(pdf, bizDetails, MARGIN, leftY + 1, 96, {
    size: 8.8,
    color: palette.muted,
  })

  let rightY = y + 7
  drawText(pdf, d.number, PAGE_W - MARGIN, rightY, {
    size: 11.5,
    style: 'bold',
    color: palette.heading,
    align: 'right',
  })
  rightY += 6
  drawText(pdf, `STATUS: ${docStatus.toUpperCase()}`, PAGE_W - MARGIN, rightY, {
    size: 8.5,
    style: 'bold',
    color: palette.accent,
    align: 'right',
  })

  y = Math.max(leftY, rightY) + 8
  pdf.setDrawColor(...palette.rule)
  pdf.setLineWidth(0.3)
  pdf.line(MARGIN, y, PAGE_W - MARGIN, y)
  y += 8

  // Recipient & Dates block
  drawText(pdf, d.kind === 'Quote' ? 'PREPARED FOR' : 'BILL TO', MARGIN, y, {
    size: 8,
    style: 'bold',
    color: palette.muted,
  })
  drawText(pdf, 'ISSUE DATE', 132, y, { size: 8, style: 'bold', color: palette.muted })
  drawText(pdf, d.kind === 'Quote' ? 'VALID UNTIL' : 'DUE DATE', PAGE_W - MARGIN, y, {
    size: 8,
    style: 'bold',
    color: palette.muted,
    align: 'right',
  })
  y += 5.5

  const clientBlock = [d.client.contact, d.client.address, d.client.email]
    .filter(Boolean)
    .join('\n')
  drawText(pdf, d.client.name || 'Client', MARGIN, y, {
    size: 11,
    style: 'bold',
    color: palette.heading,
  })
  drawText(pdf, dateLabel(d.issued), 132, y, {
    size: 10,
    style: 'bold',
    color: palette.heading,
  })
  drawText(pdf, dateLabel(d.due), PAGE_W - MARGIN, y, {
    size: 10,
    style: 'bold',
    color: palette.heading,
    align: 'right',
  })

  const clientBottom = drawWrapped(pdf, clientBlock, MARGIN, y + 5, 100, {
    size: 8.8,
    color: palette.muted,
  })
  y = Math.max(clientBottom, y + 12) + 8

  // Line items table
  const drawTableHeader = () => {
    pdf.setFillColor(...palette.tableHeadBg)
    pdf.rect(MARGIN, y - 5, CONTENT_W, 8.5, 'F')
    if (template === 'minimal') {
      pdf.setDrawColor(...palette.heading)
      pdf.setLineWidth(0.35)
      pdf.line(MARGIN, y + 3.5, PAGE_W - MARGIN, y + 3.5)
    }
    drawText(pdf, 'DESCRIPTION', MARGIN + 2.5, y, {
      size: 8,
      style: 'bold',
      color: palette.tableHeadText,
    })
    drawText(pdf, 'QTY', 124, y, {
      size: 8,
      style: 'bold',
      color: palette.tableHeadText,
      align: 'right',
    })
    drawText(pdf, 'RATE', 156, y, {
      size: 8,
      style: 'bold',
      color: palette.tableHeadText,
      align: 'right',
    })
    drawText(pdf, 'AMOUNT', PAGE_W - MARGIN - 2.5, y, {
      size: 8,
      style: 'bold',
      color: palette.tableHeadText,
      align: 'right',
    })
    y += 9
  }

  drawTableHeader()

  for (const item of d.items) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    const descLines = pdf.splitTextToSize(item.description, 94) as string[]
    const rowHeight = Math.max(9.5, descLines.length * 4.4 + 4.5)
    if (y + rowHeight > 258) {
      addContinuationPage()
      drawTableHeader()
    }
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    pdf.setTextColor(...palette.heading)
    pdf.text(descLines, MARGIN + 2.5, y)
    drawText(pdf, String(item.quantity), 124, y, { size: 9, color: palette.muted, align: 'right' })
    drawText(pdf, plainMoney(item.rate), 156, y, { size: 9, color: palette.muted, align: 'right' })
    drawText(pdf, plainMoney(lineTotal(item.quantity, item.rate)), PAGE_W - MARGIN - 2.5, y, {
      size: 9.2,
      style: 'bold',
      color: palette.heading,
      align: 'right',
    })
    y += rowHeight
    pdf.setDrawColor(...palette.rule)
    pdf.setLineWidth(0.2)
    pdf.line(MARGIN, y - 3, PAGE_W - MARGIN, y - 3)
  }

  // Totals summary
  const t = totals(d)
  const rows: { label: string; value: number; bold?: boolean; highlight?: boolean }[] = [
    { label: 'Subtotal', value: t.subtotal },
  ]
  if (d.discount > 0) {
    rows.push({ label: `Discount (${(d.discount / 100).toFixed(2)}%)`, value: -t.discount })
  }
  if (d.tax > 0) {
    rows.push({ label: `Custom Tax (${(d.tax / 100).toFixed(2)}%)`, value: t.tax })
  }
  rows.push({ label: 'Total', value: t.total, bold: true })

  if (d.kind === 'Invoice' && d.state === 'Issued') {
    rows.push({ label: 'Amount Received', value: paid(s, d) })
    const cred = credited(s, d)
    if (cred > 0) rows.push({ label: 'Credit Notes Applied', value: -cred })
    rows.push({ label: 'Balance Due', value: balance(s, d), bold: true, highlight: true })
  }

  const neededHeight = rows.length * 7.5 + 10
  if (y + neededHeight > 266) {
    addContinuationPage()
  }

  y += 3
  const sumLeft = 116
  for (const row of rows) {
    if (row.highlight) {
      pdf.setFillColor(...palette.dueBg)
      pdf.roundedRect(sumLeft - 3, y - 5.2, PAGE_W - MARGIN - sumLeft + 3, 9.5, 1.5, 1.5, 'F')
      drawText(pdf, row.label, sumLeft, y + 0.8, {
        size: 10,
        style: 'bold',
        color: palette.dueText,
      })
      drawText(pdf, plainMoney(row.value), PAGE_W - MARGIN - 2.5, y + 0.8, {
        size: 10.5,
        style: 'bold',
        color: palette.dueText,
        align: 'right',
      })
      y += 10
    } else {
      if (row.bold) {
        pdf.setDrawColor(...palette.rule)
        pdf.setLineWidth(0.3)
        pdf.line(sumLeft - 3, y - 4.5, PAGE_W - MARGIN, y - 4.5)
      }
      drawText(pdf, row.label, sumLeft, y, {
        size: row.bold ? 10 : 9.2,
        style: row.bold ? 'bold' : 'normal',
        color: row.bold ? palette.heading : palette.muted,
      })
      drawText(pdf, plainMoney(row.value), PAGE_W - MARGIN - 2.5, y, {
        size: row.bold ? 10 : 9.2,
        style: row.bold ? 'bold' : 'normal',
        color: palette.heading,
        align: 'right',
      })
      y += 7
    }
  }

  // Notes section
  if (d.notes) {
    if (y > 236) addContinuationPage()
    y += 6
    drawText(pdf, 'NOTES & PAYMENT TERMS', MARGIN, y, {
      size: 8,
      style: 'bold',
      color: palette.muted,
    })
    y += 5
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    const noteLines = pdf.splitTextToSize(d.notes, CONTENT_W) as string[]
    for (const line of noteLines) {
      if (y > 270) addContinuationPage()
      drawText(pdf, line, MARGIN, y, { size: 9, color: palette.muted })
      y += 4.6
    }
  }

  // Authorized Signature (from temp localStorage / frozen document snapshot)
  if (d.signature?.dataUrl) {
    if (y > 236) addContinuationPage()
    y += 8
    drawText(pdf, 'AUTHORIZED SIGNATURE', MARGIN, y, {
      size: 8,
      style: 'bold',
      color: palette.muted,
    })
    y += 4
    try {
      pdf.addImage(d.signature.dataUrl, 'PNG', MARGIN, y, 52, 15, undefined, 'FAST')
      y += 17
    } catch {
      if (d.signature.typedText || d.signature.signerName) {
        drawText(pdf, d.signature.typedText || d.signature.signerName, MARGIN, y + 8, {
          size: 13,
          style: 'italic',
          color: palette.heading,
        })
        y += 13
      }
    }
    pdf.setDrawColor(...palette.rule)
    pdf.setLineWidth(0.35)
    pdf.line(MARGIN, y, MARGIN + 62, y)
    y += 4.5
    if (d.signature.signerName) {
      drawText(pdf, d.signature.signerName, MARGIN, y, {
        size: 9.5,
        style: 'bold',
        color: palette.heading,
      })
      y += 4.5
    }
    if (d.signature.signerTitle) {
      drawText(pdf, d.signature.signerTitle, MARGIN, y, {
        size: 8.5,
        color: palette.muted,
      })
    }
  }

  applyFooters(
    pdf,
    'Ledgerwise demonstration document | Custom tax is illustrative and not a tax-compliant filing',
  )
  return pdf
}
