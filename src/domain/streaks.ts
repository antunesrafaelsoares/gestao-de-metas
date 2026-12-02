import { addDays, isoDate, mondayOf } from './calendar'
import { weekMet } from './cycles'
import { HABIT_KINDS, type Context, type HabitKind, type ISODate } from './types'

export interface Streak {
  current: number
  best: number
}

/** Segundas-feiras desde a primeira semana com meta até a semana atual (inclusive). */
export function weeksUntilToday(c: Context): ISODate[] {
  if (c.goals.length === 0) return []
  const firstYear = Math.min(...c.goals.map((g) => g.year))
  const out: ISODate[] = []
  for (let m = mondayOf(isoDate(firstYear, 1, 1)); m <= c.today; m = addDays(m, 7)) out.push(m)
  return out
}

/**
 * Sequência de semanas batidas. A semana em andamento só soma se já foi batida;
 * se ainda não foi, não quebra a sequência.
 */
export function streakOf(isMet: (monday: ISODate) => boolean, c: Context): Streak {
  const weeks = weeksUntilToday(c)
  const currentMonday = mondayOf(c.today)
  let run = 0
  let best = 0
  for (const m of weeks) {
    if (isMet(m)) {
      run++
      best = Math.max(best, run)
    } else if (m !== currentMonday) {
      run = 0
    }
  }
  return { current: run, best }
}

export const habitStreak = (kind: HabitKind, c: Context) => streakOf((m) => weekMet(kind, m, c) === true, c)

export const isPerfectWeek = (monday: ISODate, c: Context) =>
  HABIT_KINDS.every((k) => weekMet(k, monday, c) === true)

export const perfectStreak = (c: Context) => streakOf((m) => isPerfectWeek(m, c), c)
