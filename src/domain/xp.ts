import { yearOf } from './calendar'
import { weekMet } from './cycles'
import { weeksUntilToday } from './streaks'
import { HABIT_KINDS, type Context } from './types'
import { doubleDays, validWorkouts } from './workout'
import { waterMetDays } from './water'
import { pagesByDay } from './reading'

export const XP = {
  workout: 10,
  doubleDay: 15,
  waterDay: 5,
  per10Pages: 2,
  weekMet: 25,
} as const

/** XP acumulado no ano (sem níveis). */
export function yearXp(year: number, c: Context): number {
  const inYear = (d: string) => yearOf(d) === year
  const min = c.settings.minWorkoutMinutes
  let xp = 0
  xp += validWorkouts(c.entries, min).filter((e) => inYear(e.date)).length * XP.workout
  xp += doubleDays(c.entries, min).filter(inYear).length * XP.doubleDay
  xp += [...waterMetDays(c.entries, c.settings.dailyWaterMl)].filter(inYear).length * XP.waterDay
  for (const [d, n] of pagesByDay(c.entries)) if (inYear(d) && n > 0) xp += Math.floor(n / 10) * XP.per10Pages
  for (const m of weeksUntilToday(c).filter(inYear)) {
    for (const k of HABIT_KINDS) if (weekMet(k, m, c) === true) xp += XP.weekMet
  }
  return xp
}
