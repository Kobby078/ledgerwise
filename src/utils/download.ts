import type { Credit, Doc, Payment, State } from '../domain'

export function downloadBlob(filename: string, data: string, mimeType = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([data], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadDocumentPdf(state: State, doc: Doc) {
  const { documentPdf } = await import('../pdf')
  documentPdf(state, doc).save(`${doc.number}.pdf`)
}

export async function downloadReceiptPdf(state: State, payment: Payment) {
  const { receiptPdf } = await import('../pdf')
  const receiptNo = payment.receiptNumber || `RCT-${payment.id.slice(0, 6).toUpperCase()}`
  receiptPdf(state, payment).save(`${receiptNo}.pdf`)
}

export async function downloadCreditNotePdf(state: State, credit: Credit) {
  const { creditNotePdf } = await import('../pdf')
  creditNotePdf(state, credit).save(`${credit.number}.pdf`)
}
