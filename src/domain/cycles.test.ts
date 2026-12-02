import { describe, expect, it } from 'vitest'
import { addDays } from './calendar'
import { goalFor, monthSummary, weekMet, weekValue, yearSummary } from './cycles'
import { ctx, pages, water, workout } from './test-helpers'

describe('ciclos', () => {
  it('valor da semana por tipo de hábito', () => {
    const c = ctx({
      entries: [
        workout('2027-01-04'), workout('2027-01-10'), workout('2027-01-11'),
        water('2027-01-04', 2500), water('2027-01-05', 1000),
        pages('2027-01-06', 30), pages('2027-01-07', 25),
      ],
    })
    expect(weekValue('workout', '2027-01-04', c)).toBe(2)
    expect(weekValue('water', '2027-01-04', c)).toBe(1)
    expect(weekValue('reading', '2027-01-04', c)).toBe(55)
  })

  it('semana batida usa a meta do ano da segunda-feira', () => {
    const entries = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((d) => workout(d))
    expect(weekMet('workout', '2027-01-04', ctx({ entries }))).toBe(true)
    expect(weekMet('workout', '2027-01-04', ctx({ entries: entries.slice(1) }))).toBe(false)
  })

  it('semana sem meta definida para o ano não é avaliável (null)', () => {
    // segunda 28/12/2026 pertence a 2026, que não tem meta aqui
    expect(goalFor('workout', '2026-12-28', ctx())).toBeNull()
    expect(weekMet('workout', '2026-12-28', ctx())).toBeNull()
  })

  it('resumo do mês: realizado pela data do registro, meta proporcional', () => {
    const entries = Array.from({ length: 19 }, (_, i) => workout(addDays('2027-01-01', i)))
    expect(monthSummary('workout', 2027, 1, ctx({ entries }))).toEqual({ value: 19, target: 18 })
  })

  it('resumo do ano com ritmo ideal; meta anual nula deriva da semanal', () => {
    const c = ctx({ today: '2027-07-02', entries: [workout('2027-02-01'), workout('2026-12-31')] })
    expect(yearSummary('workout', 2027, c)).toEqual({ value: 1, target: 208, idealPace: 104 })
    expect(yearSummary('reading', 2027, c).target).toBe(2607) // 50*365/7
  })
})
