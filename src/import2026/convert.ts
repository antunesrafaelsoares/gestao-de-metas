import { yearOf } from '../domain/calendar'
import { suggestedWeekly } from '../domain/targets'
import type { HabitKind, ISODate } from '../domain/types'
import { UNKNOWN_TYPE } from '../domain/workout'

/** Formato do backup do artefato "Meus hábitos" (spec §7). */
interface Backup {
  goal?: number
  weekGoal?: number
  days?: Record<ISODate, number>
  water?: Record<ISODate, number>
  pages?: Record<ISODate, number>
  books?: { title: string; total: number; end: ISODate }[]
  book?: { title: string; total: number; read: number; start: ISODate } | null
}

export interface ImportEntry {
  kind: HabitKind
  date: ISODate
  value: number
  external_id: string
  meta: { workout_type?: string }
}

export interface ImportBook {
  title: string
  total_pages: number
  initial_pages: number
  started_on: ISODate
  finished_on: ISODate | null
}

export interface ImportGoal {
  kind: HabitKind
  year: number
  yearly_target: number | null
  weekly_target: number
}

export interface ImportResult {
  entries: ImportEntry[]
  books: ImportBook[]
  goals: ImportGoal[]
}

const isDate = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k)
const sorted = (o: Record<string, number> | undefined) =>
  Object.entries(o ?? {})
    .filter(([k, v]) => isDate(k) && Number(v) > 0)
    .sort(([a], [b]) => (a < b ? -1 : 1))

export function convertBackup(raw: unknown): ImportResult {
  if (!raw || typeof raw !== 'object' || !('days' in raw || 'water' in raw || 'pages' in raw)) {
    throw new Error('Arquivo não parece um backup do artefato "Meus hábitos".')
  }
  const b = raw as Backup
  const entries: ImportEntry[] = [
    ...sorted(b.days).map(([date]) => ({
      kind: 'workout' as const, date, value: 1, external_id: `import|${date}`, meta: { workout_type: UNKNOWN_TYPE },
    })),
    ...sorted(b.water).map(([date, ml]) => ({
      kind: 'water' as const, date, value: Number(ml), external_id: `import-water|${date}`, meta: {},
    })),
    ...sorted(b.pages).map(([date, n]) => ({
      kind: 'reading' as const, date, value: Number(n), external_id: `import-pages|${date}`, meta: {},
    })),
  ]

  const books: ImportBook[] = (b.books ?? []).map((x) => ({
    title: x.title, total_pages: x.total, initial_pages: 0, started_on: x.end, finished_on: x.end,
  }))
  if (b.book) {
    const logged = sorted(b.pages)
      .filter(([d]) => d >= b.book!.start)
      .reduce((s, [, n]) => s + Number(n), 0)
    books.push({
      title: b.book.title,
      total_pages: b.book.total,
      initial_pages: Math.max(0, b.book.read - logged),
      started_on: b.book.start,
      finished_on: null,
    })
  }

  const years = [...new Set(entries.map((e) => yearOf(e.date)))].sort()
  const goals: ImportGoal[] = years.flatMap((year) => [
    { kind: 'workout' as const, year, yearly_target: b.goal ?? 190, weekly_target: suggestedWeekly(b.goal ?? 190) },
    { kind: 'water' as const, year, yearly_target: null, weekly_target: 5 },
    { kind: 'reading' as const, year, yearly_target: null, weekly_target: b.weekGoal ?? 50 },
  ])

  return { entries, books, goals }
}
