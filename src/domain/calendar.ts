import type { ISODate } from './types'

// Datas como strings YYYY-MM-DD; contas feitas em UTC para não sofrer com fuso/horário de verão.

const pad = (n: number) => String(n).padStart(2, '0')

export function isoDate(year: number, month: number, day: number): ISODate {
  return `${year}-${pad(month)}-${pad(day)}`
}

function toUTC(d: ISODate): Date {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

function fromUTC(dt: Date): ISODate {
  return isoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export const yearOf = (d: ISODate) => Number(d.slice(0, 4))
export const monthOf = (d: ISODate) => Number(d.slice(5, 7))

export function addDays(d: ISODate, n: number): ISODate {
  const dt = toUTC(d)
  dt.setUTCDate(dt.getUTCDate() + n)
  return fromUTC(dt)
}

/** Segunda-feira da semana que contém `d` (semanas vão de segunda a domingo). */
export function mondayOf(d: ISODate): ISODate {
  const dow = toUTC(d).getUTCDay() // 0 = domingo
  return addDays(d, -((dow + 6) % 7))
}

export function weekDays(monday: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function daysInYear(year: number): number {
  return daysInMonth(year, 2) === 29 ? 366 : 365
}

export function dayOfYear(d: ISODate): number {
  return Math.round((toUTC(d).getTime() - Date.UTC(yearOf(d), 0, 1)) / 864e5) + 1
}

/** Segundas-feiras que caem no mês: a semana pertence ao mês da sua segunda. */
export function weeksOfMonth(year: number, month: number): ISODate[] {
  const first = isoDate(year, month, 1)
  let m = mondayOf(first)
  if (m < first) m = addDays(m, 7)
  const out: ISODate[] = []
  while (monthOf(m) === month && yearOf(m) === year) {
    out.push(m)
    m = addDays(m, 7)
  }
  return out
}

/** Todos os dias de um intervalo fechado [from, to]. */
export function daysBetween(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}
