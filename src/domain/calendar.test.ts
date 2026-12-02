import { describe, expect, it } from 'vitest'
import {
  addDays,
  dayOfYear,
  daysInMonth,
  daysInYear,
  isoDate,
  mondayOf,
  weekDays,
  weeksOfMonth,
  yearOf,
} from './calendar'

describe('calendar', () => {
  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('segunda-feira da semana (semana começa na segunda)', () => {
    expect(mondayOf('2027-01-01')).toBe('2026-12-28') // sexta
    expect(mondayOf('2027-01-04')).toBe('2027-01-04') // segunda
    expect(mondayOf('2027-01-10')).toBe('2027-01-04') // domingo
  })

  it('dias da semana', () => {
    expect(weekDays('2027-03-29')).toEqual([
      '2027-03-29', '2027-03-30', '2027-03-31', '2027-04-01', '2027-04-02', '2027-04-03', '2027-04-04',
    ])
  })

  it('semanas do mês = segundas que caem no mês', () => {
    expect(weeksOfMonth(2027, 1)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'])
    expect(weeksOfMonth(2027, 3)).toEqual(['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-29'])
  })

  it('tamanhos de mês e ano, dia do ano', () => {
    expect(daysInMonth(2027, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(daysInYear(2027)).toBe(365)
    expect(daysInYear(2028)).toBe(366)
    expect(dayOfYear('2027-01-01')).toBe(1)
    expect(dayOfYear('2027-12-31')).toBe(365)
  })

  it('formata e extrai ano', () => {
    expect(isoDate(2027, 1, 5)).toBe('2027-01-05')
    expect(yearOf('2027-01-05')).toBe(2027)
  })
})
