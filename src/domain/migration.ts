import type { Doc, Payment, Preset, Recurring, Signature, State } from './types'
import { VALID_TEMPLATES, validateSignature } from './documents'
import { PAYMENT_METHODS } from './ledger'
import { amountOk, validDate } from './money'

const VALID_PRESETS: readonly Preset[] = ['Creative studio', 'Consulting firm', 'Field services']

export function validateAndMigrateState(raw: unknown): State {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file must be a valid JSON object.')
  }
  const obj = raw as Record<string, unknown>
  if (obj.version !== 1 && obj.version !== 2) {
    throw new Error('Unsupported workspace backup version.')
  }
  if (
    !Array.isArray(obj.clients) ||
    !Array.isArray(obj.docs) ||
    !Array.isArray(obj.payments) ||
    !Array.isArray(obj.credits) ||
    !Array.isArray(obj.expenses) ||
    !Array.isArray(obj.recurring)
  ) {
    throw new Error('Workspace backup is missing required collections.')
  }
  if (!obj.business || typeof obj.business !== 'object') {
    throw new Error('Workspace backup is missing business profile data.')
  }
  const biz = obj.business as Record<string, unknown>
  if (typeof biz.name !== 'string' || !biz.name.trim() || typeof biz.email !== 'string') {
    throw new Error('Business profile in backup is incomplete.')
  }

  const preset: Preset = VALID_PRESETS.includes(obj.preset as Preset)
    ? (obj.preset as Preset)
    : 'Creative studio'

  let sequence =
    typeof obj.sequence === 'number' && Number.isSafeInteger(obj.sequence) && obj.sequence >= 0
      ? obj.sequence
      : 1000

  // Validate basic structural integrity of records
  for (const c of obj.clients) {
    if (!c || typeof c !== 'object' || typeof (c as Record<string, unknown>).id !== 'string' || typeof (c as Record<string, unknown>).name !== 'string') {
      throw new Error('Invalid client record in backup.')
    }
  }

  const docs: Doc[] = (obj.docs as Doc[]).map((d) => {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !Array.isArray(d.items)) {
      throw new Error('Invalid document record in backup.')
    }
    let safeSig: Signature | undefined
    if (d.signature) {
      try {
        safeSig = validateSignature(d.signature)
      } catch {
        safeSig = undefined
      }
    }
    return {
      ...d,
      template: d.template && VALID_TEMPLATES.includes(d.template) ? d.template : 'executive',
      signature: safeSig,
    }
  })

  const payments: Payment[] = (obj.payments as Payment[]).map((p) => {
    if (
      !p ||
      typeof p !== 'object' ||
      typeof p.id !== 'string' ||
      typeof p.invoiceId !== 'string' ||
      !amountOk(p.amount) ||
      !validDate(p.date) ||
      !PAYMENT_METHODS.includes(p.method)
    ) {
      throw new Error('Invalid payment record in backup.')
    }
    if (p.receiptNumber) return p
    sequence += 1
    return {
      ...p,
      receiptNumber: `RCT-${String(sequence).padStart(4, '0')}`,
    }
  })

  const recurring: Recurring[] = (obj.recurring as Recurring[]).map((r) => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !validDate(r.next)) {
      throw new Error('Invalid recurring schedule in backup.')
    }
    const anchorDay =
      r.anchorDay && Number.isInteger(r.anchorDay) && r.anchorDay >= 1 && r.anchorDay <= 31
        ? r.anchorDay
        : Number(r.next.split('-')[2])
    return { ...r, anchorDay }
  })

  return {
    version: 2,
    preset,
    business: {
      name: biz.name.trim(),
      email: biz.email.trim(),
      address: typeof biz.address === 'string' ? biz.address : '',
      phone: typeof biz.phone === 'string' ? biz.phone : '',
      tagline: typeof biz.tagline === 'string' ? biz.tagline : '',
      paymentInstructions:
        typeof biz.paymentInstructions === 'string' ? biz.paymentInstructions : '',
      defaultTemplate:
        biz.defaultTemplate && VALID_TEMPLATES.includes(biz.defaultTemplate as Doc['template'] & string)
          ? (biz.defaultTemplate as NonNullable<Doc['template']>)
          : 'executive',
      signature: (() => {
        if (!biz.signature || typeof biz.signature !== 'object') return undefined
        try {
          return validateSignature(biz.signature as Signature)
        } catch {
          return undefined
        }
      })(),
    },
    clients: obj.clients as State['clients'],
    docs,
    payments,
    credits: obj.credits as State['credits'],
    expenses: obj.expenses as State['expenses'],
    recurring,
    sequence,
  }
}
