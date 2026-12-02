import type { EntryRow } from './rows'

/**
 * Fila offline de registros novos. Todo registro manual é um INSERT idempotente
 * (external_id "manual|<uuid>"), então reenviar é sempre seguro.
 */

export type NewEntry = Omit<EntryRow, 'id' | 'created_at' | 'pending'> & { external_id: string }

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY = 'metas-fila-v1'

export class EntryQueue {
  private readonly store: KeyValueStore

  constructor(store: KeyValueStore) {
    this.store = store
  }

  list(): NewEntry[] {
    try {
      return JSON.parse(this.store.getItem(KEY) ?? '[]') as NewEntry[]
    } catch {
      return []
    }
  }

  push(e: NewEntry): void {
    this.store.setItem(KEY, JSON.stringify([...this.list(), e]))
  }

  /**
   * Envia tudo em ordem. Para no primeiro erro e mantém o restante na fila.
   * Retorna quantos foram enviados.
   */
  async flush(send: (batch: NewEntry[]) => Promise<void>): Promise<number> {
    const items = this.list()
    if (items.length === 0) return 0
    await send(items)
    const sent = new Set(items.map((i) => i.external_id))
    this.store.setItem(KEY, JSON.stringify(this.list().filter((i) => !sent.has(i.external_id))))
    return items.length
  }
}

export const newManualId = () => `manual|${crypto.randomUUID()}`
