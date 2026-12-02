import type { Entry, ISODate } from './types'

/** Tipo usado nos treinos importados de 2026, que não registravam a modalidade. */
export const UNKNOWN_TYPE = 'não informado'

/** Treinos do Watch abaixo do mínimo são ignorados; manuais e importados sempre contam. */
export function isValidWorkout(e: Entry, minMinutes: number): boolean {
  if (e.kind !== 'workout') return false
  if (e.source !== 'watch') return true
  return (e.meta?.duration_min ?? 0) >= minMinutes
}

export const validWorkouts = (entries: Entry[], minMinutes: number) =>
  entries.filter((e) => isValidWorkout(e, minMinutes))

export const workoutType = (e: Entry) => e.meta?.workout_type ?? UNKNOWN_TYPE

/** Dois ou mais treinos de tipos diferentes (conhecidos) no mesmo dia. */
export function isDoubleDay(workoutsOfDay: Entry[]): boolean {
  const types = new Set(workoutsOfDay.map(workoutType).filter((t) => t !== UNKNOWN_TYPE))
  return types.size >= 2
}

export function doubleDays(entries: Entry[], minMinutes: number): ISODate[] {
  const byDay = new Map<ISODate, Entry[]>()
  for (const e of validWorkouts(entries, minMinutes)) {
    byDay.set(e.date, [...(byDay.get(e.date) ?? []), e])
  }
  return [...byDay].filter(([, es]) => isDoubleDay(es)).map(([d]) => d).sort()
}
