import { type State, validateAndMigrateState } from '../domain'
import { KEY, LEGACY_KEY, load as loadLocal, persist as persistLocal } from './seed'

export interface WorkspaceRepository {
  readonly mode: 'local' | 'remote'
  readonly label: string
  load(): State
  save(state: State): void
  parseBackup(jsonText: string): State
  serializeBackup(state: State): string
  subscribe(onExternalUpdate: (state: State) => void): () => void
}

export class LocalStorageRepository implements WorkspaceRepository {
  readonly mode = 'local' as const
  readonly label = 'Local demo workspace (browser storage)'

  load(): State {
    return loadLocal()
  }

  save(state: State): void {
    persistLocal(state)
  }

  parseBackup(jsonText: string): State {
    let parsed: unknown
    try {
      parsed = JSON.parse(jsonText)
    } catch {
      throw new Error('The selected file is not valid JSON.')
    }
    return validateAndMigrateState(parsed)
  }

  serializeBackup(state: State): string {
    return JSON.stringify(state, null, 2)
  }

  subscribe(onExternalUpdate: (state: State) => void): () => void {
    const handler = (e: StorageEvent) => {
      if ((e.key === KEY || e.key === LEGACY_KEY) && e.newValue) {
        try {
          onExternalUpdate(validateAndMigrateState(JSON.parse(e.newValue)))
        } catch {
          // Ignore malformed cross-tab writes
        }
      }
    }
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  }
}

/**
 * Optional Cloudflare Workers + Neon PostgreSQL adapter interface.
 * Activated only when VITE_LEDGERWISE_API_URL is explicitly configured;
 * zero external requests are made in static local demo mode.
 */
export function getConfiguredApiBaseUrl(): string | null {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
  const url = env?.VITE_LEDGERWISE_API_URL?.trim()
  return url ? url.replace(/\/+$/, '') : null
}

export const workspaceRepo: WorkspaceRepository = new LocalStorageRepository()
