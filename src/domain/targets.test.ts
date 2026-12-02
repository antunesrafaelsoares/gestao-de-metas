import { describe, expect, it } from 'vitest'
import { idealPace, monthlyTarget, suggestedWeekly } from './targets'

describe('targets', () => {
  it('meta semanal sugerida arredonda para cima', () => {
    expect(suggestedWeekly(208)).toBe(4)
    expect(suggestedWeekly(220)).toBe(5)
    expect(suggestedWeekly(52)).toBe(1)
  })

  it('meta mensal = semanal × dias do mês / 7, arredondada', () => {
    expect(monthlyTarget(4, 2027, 1)).toBe(18) // 4*31/7 = 17,7
    expect(monthlyTarget(4, 2027, 2)).toBe(16) // 4*28/7
    expect(monthlyTarget(50, 2027, 4)).toBe(214) // 50*30/7 = 214,3
  })

  it('ritmo ideal proporcional ao dia do ano', () => {
    expect(idealPace(365, '2027-01-01')).toBe(1)
    expect(idealPace(208, '2027-12-31')).toBe(208)
    expect(idealPace(208, '2027-07-02')).toBe(104) // dia 183
  })
})
