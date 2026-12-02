import { DEFAULT_SETTINGS, type Book, type Context, type Entry, type EntrySource, type Goal, type HabitKind, type ISODate } from '../domain/types'

// Linhas como vêm do Supabase (spec §3).

export interface HabitRow {
  id: string
  kind: HabitKind
  name: string
  color: string
  active: boolean
  config: { min_minutes?: number; daily_ml?: number }
}

export interface GoalRow {
  id: string
  habit_id: string
  year: number
  yearly_target: number | null
  weekly_target: number
}

export interface EntryRow {
  id: string
  habit_id: string
  date: ISODate
  value: number
  source: EntrySource
  external_id: string | null
  meta: Entry['meta'] & Record<string, unknown>
  created_at?: string
  /** true enquanto está só na fila local */
  pending?: boolean
}

export interface BookRow {
  id: string
  title: string
  total_pages: number
  initial_pages: number
  started_on: ISODate
  finished_on: ISODate | null
}

export interface Snapshot {
  habits: HabitRow[]
  goals: GoalRow[]
  entries: EntryRow[]
  books: BookRow[]
  seen: Set<string>
}

export const emptySnapshot = (): Snapshot => ({ habits: [], goals: [], entries: [], books: [], seen: new Set() })

export function habitOf(s: Snapshot, kind: HabitKind): HabitRow | undefined {
  return s.habits.find((h) => h.kind === kind)
}

/** Converte o snapshot do banco no contexto puro usado pelas regras. */
export function toContext(s: Snapshot, today: ISODate): Context {
  const kindById = new Map(s.habits.map((h) => [h.id, h.kind]))
  const entries: Entry[] = []
  for (const r of s.entries) {
    const kind = kindById.get(r.habit_id)
    if (!kind) continue
    entries.push({ kind, date: r.date, value: Number(r.value), source: r.source, meta: r.meta })
  }
  const goals: Goal[] = []
  for (const g of s.goals) {
    const kind = kindById.get(g.habit_id)
    if (!kind) continue
    goals.push({
      kind,
      year: g.year,
      yearlyTarget: g.yearly_target === null ? null : Number(g.yearly_target),
      weeklyTarget: Number(g.weekly_target),
    })
  }
  const books: Book[] = s.books.map((b) => ({
    title: b.title,
    totalPages: b.total_pages,
    initialPages: b.initial_pages,
    startedOn: b.started_on,
    finishedOn: b.finished_on,
  }))
  const w = habitOf(s, 'workout')?.config
  const a = habitOf(s, 'water')?.config
  return {
    entries,
    goals,
    books,
    today,
    settings: {
      minWorkoutMinutes: w?.min_minutes ?? DEFAULT_SETTINGS.minWorkoutMinutes,
      dailyWaterMl: a?.daily_ml ?? DEFAULT_SETTINGS.dailyWaterMl,
    },
  }
}

/** Data local do aparelho (não UTC). */
export function localToday(now = new Date()): ISODate {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}
