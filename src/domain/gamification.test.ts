import { describe, expect, it } from 'vitest'
import { addDays } from './calendar'
import { habitStreak, perfectStreak } from './streaks'
import { yearXp } from './xp'
import { ACHIEVEMENTS, newlyUnlocked, unlockedCodes } from './achievements'
import { ctx, perfectWeek, pages, water, workout } from './test-helpers'

const fourWorkouts = (monday: string) => [0, 1, 2, 3].map((i) => workout(addDays(monday, i)))

describe('sequências', () => {
  it('conta semanas fechadas consecutivas; semana atual não batida não quebra', () => {
    const entries = [...fourWorkouts('2027-01-04'), ...fourWorkouts('2027-01-11'), ...fourWorkouts('2027-01-18')]
    const c = ctx({ entries, today: '2027-01-26' }) // terça da semana de 25/01, ainda sem treinos
    expect(habitStreak('workout', c)).toEqual({ current: 3, best: 3 })
  })

  it('semana atual já batida soma à sequência', () => {
    const entries = [...fourWorkouts('2027-01-04'), ...fourWorkouts('2027-01-11')]
    expect(habitStreak('workout', ctx({ entries, today: '2027-01-14' })).current).toBe(2)
  })

  it('semana fechada abaixo da meta quebra; recorde é mantido', () => {
    const entries = [
      ...fourWorkouts('2027-01-04'), ...fourWorkouts('2027-01-11'), ...fourWorkouts('2027-01-18'),
      // 25/01 vazia
      ...fourWorkouts('2027-02-01'),
    ]
    expect(habitStreak('workout', ctx({ entries, today: '2027-02-08' }))).toEqual({ current: 1, best: 3 })
  })

  it('sequência perfeita exige os 3 hábitos', () => {
    const entries = [...perfectWeek('2027-01-04', addDays), ...perfectWeek('2027-01-11', addDays), ...fourWorkouts('2027-01-18')]
    expect(perfectStreak(ctx({ entries, today: '2027-01-25' }))).toEqual({ current: 0, best: 2 })
  })

  it('sequência atravessa a virada do ano quando há metas nos dois anos', () => {
    const goals = [
      ...ctx().goals,
      { kind: 'workout' as const, year: 2026, yearlyTarget: 190, weeklyTarget: 4 },
    ]
    const entries = [...fourWorkouts('2026-12-21'), ...fourWorkouts('2026-12-28'), ...fourWorkouts('2027-01-04')]
    expect(habitStreak('workout', ctx({ goals, entries, today: '2027-01-11' })).current).toBe(3)
  })
})

describe('XP', () => {
  it('soma eventos do ano conforme a tabela', () => {
    const entries = [
      workout('2027-01-04', 'Corrida'), workout('2027-01-04', 'Musculação'), // 20 + 15 duplo
      water('2027-01-04', 2500), // 5
      pages('2027-01-04', 25), // 2*2 = 4
      workout('2026-12-31'), // outro ano: ignorado
    ]
    expect(yearXp(2027, ctx({ entries, today: '2027-01-05' }))).toBe(44)
  })

  it('semana batida vale 25 por hábito', () => {
    const entries = fourWorkouts('2027-01-04')
    expect(yearXp(2027, ctx({ entries, today: '2027-01-11' }))).toBe(40 + 25)
  })
})

describe('conquistas', () => {
  it('todas as conquistas do spec existem com título', () => {
    const codes = ACHIEVEMENTS.map((a) => a.code)
    expect(codes).toEqual([
      'first_workout', 'first_double', 'double_5', 'workouts_50', 'workouts_100', 'workouts_200',
      'perfect_month_workout', 'variety_3', 'water_7', 'water_month', 'book_1', 'book_5', 'book_12',
      'pages_1000', 'perfect_week', 'perfect_4', 'perfect_12',
    ])
    expect(ACHIEVEMENTS.every((a) => a.title && a.description)).toBe(true)
  })

  it('primeiro treino e primeiro duplo', () => {
    const c = ctx({ entries: [workout('2027-01-04', 'Corrida'), workout('2027-01-04', 'Yoga')] })
    const u = unlockedCodes(c)
    expect(u).toContain('first_workout')
    expect(u).toContain('first_double')
    expect(u).not.toContain('double_5')
  })

  it('treino de outro ano não conta', () => {
    expect(unlockedCodes(ctx({ entries: [workout('2026-12-31')] }))).not.toContain('first_workout')
  })

  it('variedade: 3 tipos na mesma semana', () => {
    const entries = [workout('2027-01-04', 'Corrida'), workout('2027-01-06', 'Yoga'), workout('2027-01-10', 'Natação')]
    expect(unlockedCodes(ctx({ entries }))).toContain('variety_3')
  })

  it('água 7 dias seguidos', () => {
    const entries = Array.from({ length: 7 }, (_, i) => water(addDays('2027-01-03', i), 2500))
    expect(unlockedCodes(ctx({ entries }))).toContain('water_7')
    expect(unlockedCodes(ctx({ entries: entries.slice(1) }))).not.toContain('water_7')
  })

  it('mês perfeito de treino: todas as semanas com segunda no mês', () => {
    const entries = ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'].flatMap(fourWorkouts)
    expect(unlockedCodes(ctx({ entries }))).toContain('perfect_month_workout')
    expect(unlockedCodes(ctx({ entries: entries.slice(4) }))).not.toContain('perfect_month_workout')
  })

  it('livros e páginas', () => {
    const books = [{ title: 'A', totalPages: 200, initialPages: 0, startedOn: '2027-01-01', finishedOn: '2027-02-01' }]
    const entries = [pages('2027-01-10', 1000)]
    const u = unlockedCodes(ctx({ books, entries }))
    expect(u).toContain('book_1')
    expect(u).toContain('pages_1000')
    expect(u).not.toContain('book_5')
  })

  it('semana perfeita', () => {
    const entries = perfectWeek('2027-01-04', addDays)
    expect(unlockedCodes(ctx({ entries }))).toContain('perfect_week')
  })

  it('novas = desbloqueadas ainda não vistas', () => {
    const c = ctx({ entries: [workout('2027-01-04')] })
    expect(newlyUnlocked(c, new Set())).toEqual(['first_workout'])
    expect(newlyUnlocked(c, new Set(['first_workout']))).toEqual([])
  })
})
