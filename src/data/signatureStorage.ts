import { type Signature, validateSignature } from '../domain'

export const TEMP_SIGNATURE_KEY = 'ledgerwise-temp-signature'

export function loadTempSignature(): Signature | null {
  try {
    const raw = localStorage.getItem(TEMP_SIGNATURE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Signature
    return validateSignature(parsed) || null
  } catch {
    return null
  }
}

export function saveTempSignature(signature: Signature): Signature {
  const valid = validateSignature(signature)
  if (!valid) throw new Error('Invalid signature payload.')
  localStorage.setItem(TEMP_SIGNATURE_KEY, JSON.stringify(valid))
  return valid
}

export function clearTempSignature(): void {
  try {
    localStorage.removeItem(TEMP_SIGNATURE_KEY)
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
