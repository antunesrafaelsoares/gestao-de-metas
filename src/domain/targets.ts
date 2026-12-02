import { dayOfYear, daysInMonth, daysInYear, yearOf } from './calendar'
import type { ISODate } from './types'

export const suggestedWeekly = (yearly: number) => Math.ceil(yearly / 52)

export const monthlyTarget = (weekly: number, year: number, month: number) =>
  Math.round((weekly * daysInMonth(year, month)) / 7)

export const yearlyFromWeekly = (weekly: number, year: number) => Math.round((weekly * daysInYear(year)) / 7)

export const idealPace = (yearly: number, d: ISODate) =>
  Math.round((yearly * dayOfYear(d)) / daysInYear(yearOf(d)))
