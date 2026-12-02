import { addDays, isoDate, daysInMonth, yearOf } from './calendar'
import { idealPace, monthlyTarget, yearlyFromWeekly } from './targets'
import type { Context, Goal, HabitKind, ISODate } from './types'
import { validWorkouts } from './workout'
import { waterMetDays } from './water'

/** Meta que vale para a semana: a do ano da segunda-feira. */
export function goalFor(kind: HabitKind, monday: ISODate, c: Context): Goal | null {
  return c.goals.find((g) => g.kind === kind && g.year === yearOf(monday)) ?? null
}

/** Realizado num intervalo de datas [from, to] (treinos, dias de água batidos ou páginas). */
export function valueBetween(kind: HabitKind, from: ISODate, to: ISODate, c: Context): number {
  const inRange = (d: ISODate) => d >= from && d <= to
  if (kind === 'workout') {
    return validWorkouts(c.entries, c.settings.minWorkoutMinutes).filter((e) => inRange(e.date)).length
  }
  if (kind === 'water') {
    return [...waterMetDays(c.entries, c.settings.dailyWaterMl)].filter(inRange).length
  }
  return c.entries.filter((e) => e.kind === 'reading' && inRange(e.date)).reduce((s, e) => s + e.value, 0)
}

export const weekValue = (kind: HabitKind, monday: ISODate, c: Context) =>
  valueBetween(kind, monday, addDays(monday, 6), c)

/** true/false, ou null quando o ano da semana não tem meta definida. */
export function weekMet(kind: HabitKind, monday: ISODate, c: Context): boolean | null {
  const g = goalFor(kind, monday, c)
  if (!g) return null
  return weekValue(kind, monday, c) >= g.weeklyTarget
}

export function monthSummary(kind: HabitKind, year: number, month: number, c: Context) {
  const g = c.goals.find((x) => x.kind === kind && x.year === year)
  const from = isoDate(year, month, 1)
  const to = isoDate(year, month, daysInMonth(year, month))
  return {
    value: valueBetween(kind, from, to, c),
    target: g ? monthlyTarget(g.weeklyTarget, year, month) : null,
  }
}

export function yearTarget(kind: HabitKind, year: number, c: Context): number | null {
  const g = c.goals.find((x) => x.kind === kind && x.year === year)
  if (!g) return null
  return g.yearlyTarget ?? yearlyFromWeekly(g.weeklyTarget, year)
}

export function yearSummary(kind: HabitKind, year: number, c: Context) {
  const target = yearTarget(kind, year, c)
  const paceDay = yearOf(c.today) === year ? c.today : c.today > isoDate(year, 12, 31) ? isoDate(year, 12, 31) : null
  return {
    value: valueBetween(kind, isoDate(year, 1, 1), isoDate(year, 12, 31), c),
    target,
    idealPace: target !== null && paceDay ? idealPace(target, paceDay) : 0,
  }
}

