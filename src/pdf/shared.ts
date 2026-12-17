import { jsPDF } from 'jspdf'

export type RGB = [number, number, number]

export const PAGE_W = 210
export const PAGE_H = 297
export const MARGIN = 18
export const CONTENT_W = PAGE_W - MARGIN * 2

export function drawText(
  pdf: jsPDF,
  value: string,
  x: number,
  y: number,
  options?: {
    size?: number
    style?: 'normal' | 'bold' | 'italic'
    color?: RGB
    align?: 'left' | 'right' | 'center'
  },
) {
  const { size = 10, style = 'normal', color = [24, 36, 59], align = 'left' } = options || {}
  pdf.setFont('helvetica', style)
  pdf.setFontSize(size)
  pdf.setTextColor(color[0], color[1], color[2])
  pdf.text(value, x, y, { align })
}

export function drawWrapped(
  pdf: jsPDF,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  options?: {
    size?: number
    style?: 'normal' | 'bold' | 'italic'
    color?: RGB
    lineHeight?: number
  },
): number {
  const { size = 9.5, style = 'normal', color = [71, 85, 105], lineHeight } = options || {}
  pdf.setFont('helvetica', style)
  pdf.setFontSize(size)
  pdf.setTextColor(color[0], color[1], color[2])
  const lines = pdf.splitTextToSize(value, maxWidth) as string[]
  const step = lineHeight ?? size * 0.44
  for (const line of lines) {
    pdf.text(line, x, y)
    y += step
  }
  return y
}

export function applyFooters(pdf: jsPDF, note: string) {
  const totalPages = pdf.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p)
    pdf.setDrawColor(226, 232, 240)
    pdf.setLineWidth(0.25)
    pdf.line(MARGIN, PAGE_H - 16, PAGE_W - MARGIN, PAGE_H - 16)
    drawText(pdf, note, MARGIN, PAGE_H - 10, { size: 7.5, color: [116, 128, 151] })
    drawText(pdf, `Page ${p} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 10, {
      size: 7.5,
      style: 'bold',
      color: [100, 116, 139],
      align: 'right',
    })
  }
}
