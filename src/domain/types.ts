/** Data local no formato YYYY-MM-DD. */
export type ISODate = string

export type HabitKind = 'workout' | 'water' | 'reading'
export const HABIT_KINDS: readonly HabitKind[] = ['workout', 'water', 'reading']

export type EntrySource = 'watch' | 'manual' | 'import'

export interface Entry {
  kind: HabitKind
  date: ISODate
  /** treino: 1 · água: ml · leitura: páginas */
  value: number
  source: EntrySource
  meta?: {
    workout_type?: string
    start?: string
    duration_min?: number
    kcal?: number
  }
}

export interface Goal {
  kind: HabitKind
  year: number
  /** nulo = derivado da meta semanal */
  yearlyTarget: number | null
  weeklyTarget: number
}

export interface Book {
  title: string
  totalPages: number
  initialPages: number
  startedOn: ISODate
  finishedOn: ISODate | null
}

export interface Settings {
  minWorkoutMinutes: number
  dailyWaterMl: number
}

export const DEFAULT_SETTINGS: Settings = { minWorkoutMinutes: 10, dailyWaterMl: 2500 }

/** Tudo o que as regras precisam para calcular. */
export interface Context {
  entries: Entry[]
  goals: Goal[]
  books: Book[]
  settings: Settings
  today: ISODate
}
