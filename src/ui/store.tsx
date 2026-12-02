import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Context, HabitKind, ISODate } from '../domain/types'
import * as repo from '../data/repo'
import { emptySnapshot, habitOf, localToday, toContext, type EntryRow, type Snapshot } from '../data/rows'

export type SyncStatus = 'carregando' | 'ok' | 'pendente' | 'erro'

interface Store {
  snap: Snapshot
  ctx: Context
  today: ISODate
  status: SyncStatus
  pending: number
  error: string | null
  reload: () => Promise<void>
  addEntry: (kind: HabitKind, value: number, opts?: { date?: ISODate; meta?: EntryRow['meta'] }) => void
  run: (action: () => Promise<unknown>) => Promise<void>
}

const StoreContext = createContext<Store | null>(null)

/** Junta o que veio do servidor com o que ainda está na fila local. */
function withQueue(s: Snapshot): Snapshot {
  const known = new Set(s.entries.map((e) => e.external_id))
  const queued: EntryRow[] = repo.queue
    .list()
    .filter((q) => !known.has(q.external_id))
    .map((q) => ({ ...q, id: q.external_id, pending: true }))
  return { ...s, entries: [...s.entries, ...queued] }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [snap, setSnap] = useState<Snapshot>(emptySnapshot)
  const [status, setStatus] = useState<SyncStatus>('carregando')
  const [error, setError] = useState<string | null>(null)
  const [today, setToday] = useState(localToday)

  const sync = useCallback(async () => {
    try {
      await repo.flushQueue()
    } catch {
      // sem conexão: segue com o que tem e mostra pendentes
    }
    try {
      const s = await repo.loadSnapshot()
      setSnap(withQueue(s))
      setStatus(repo.queue.list().length ? 'pendente' : 'ok')
      setError(null)
    } catch (e) {
      setSnap((old) => withQueue(old))
      setStatus('erro')
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    void sync()
    const onOnline = () => void sync()
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setToday(localToday())
        void sync()
      }
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [sync])

  const addEntry = useCallback<Store['addEntry']>(
    (kind, value, opts = {}) => {
      const habit = habitOf(snap, kind)
      if (!habit) return
      repo.newEntry(habit.id, opts.date ?? today, value, opts.meta ?? {})
      setSnap((s) => withQueue(s))
      setStatus('pendente')
      void sync()
    },
    [snap, today, sync],
  )

  const run = useCallback<Store['run']>(
    async (action) => {
      try {
        await action()
        await sync()
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
        setStatus('erro')
      }
    },
    [sync],
  )

  const value = useMemo<Store>(
    () => ({
      snap,
      ctx: toContext(snap, today),
      today,
      status,
      pending: snap.entries.filter((e) => e.pending).length,
      error,
      reload: sync,
      addEntry,
      run,
    }),
    [snap, today, status, error, sync, addEntry, run],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore fora do StoreProvider')
  return s
}
