import type { Entry, ISODate } from './types'

export function waterByDay(entries: Entry[]): Map<ISODate, number> {
  const m = new Map<ISODate, number>()
  for (const e of entries) if (e.kind === 'water') m.set(e.date, (m.get(e.date) ?? 0) + e.value)
  return m
}

export function waterMetDays(entries: Entry[], dailyMl: number): Set<ISODate> {
  const out = new Set<ISODate>()
  for (const [d, ml] of [...waterByDay(entries)].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (ml >= dailyMl) out.add(d)
  }
  return out
}
