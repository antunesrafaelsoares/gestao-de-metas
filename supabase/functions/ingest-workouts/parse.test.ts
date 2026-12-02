import { describe, expect, it } from 'vitest'
import { bearer, parseWorkouts } from './parse'

describe('parseWorkouts', () => {
  it('converte treino em linha de entries com data local de São Paulo', () => {
    const r = parseWorkouts({ workouts: [{ type: 'Corrida', start: '2027-01-05T01:30:00Z', duration_min: 32.5, kcal: 310 }] })
    expect(r.invalid).toBe(0)
    expect(r.rows).toEqual([
      {
        date: '2027-01-04', // 22h30 do dia 4 em São Paulo
        value: 1,
        source: 'watch',
        external_id: '2027-01-05T01:30:00Z|Corrida',
        meta: { workout_type: 'Corrida', start: '2027-01-05T01:30:00Z', duration_min: 32.5, kcal: 310 },
      },
    ])
  })

  it('aceita números como texto com vírgula e início com fuso', () => {
    const r = parseWorkouts({ workouts: [{ type: ' Musculação ', start: '2027-01-04T07:00:00-03:00', duration_min: '45,0' }] })
    expect(r.rows[0]).toMatchObject({
      date: '2027-01-04',
      external_id: '2027-01-04T10:00:00Z|Musculação',
      meta: { duration_min: 45, workout_type: 'Musculação' },
    })
    expect(r.rows[0].meta).not.toHaveProperty('kcal')
  })

  it('mesmo treino reenviado gera o mesmo external_id', () => {
    const a = parseWorkouts({ workouts: [{ type: 'Yoga', start: '2027-01-04T10:00:00.000Z', duration_min: 20 }] })
    const b = parseWorkouts({ workouts: [{ type: 'Yoga', start: '2027-01-04T07:00:00-03:00', duration_min: 20 }] })
    expect(a.rows[0].external_id).toBe(b.rows[0].external_id)
  })

  it('aceita um único treino sem array', () => {
    expect(parseWorkouts({ type: 'Yoga', start: '2027-01-04T10:00:00Z', duration_min: 20 }).rows).toHaveLength(1)
  })

  it('conta inválidos sem derrubar os válidos', () => {
    const r = parseWorkouts({
      workouts: [
        { type: '', start: '2027-01-04T10:00:00Z', duration_min: 20 },
        { type: 'Corrida', start: 'ontem', duration_min: 20 },
        { type: 'Corrida', start: '2027-01-04T10:00:00Z', duration_min: 'x' },
        { type: 'Corrida', start: '2027-01-04T11:00:00Z', duration_min: 20 },
      ],
    })
    expect(r.rows).toHaveLength(1)
    expect(r.invalid).toBe(3)
  })

  it('corpo sem treinos é erro', () => {
    expect(() => parseWorkouts(null)).toThrow()
    expect(() => parseWorkouts({ workouts: 'x' })).toThrow()
  })
})

describe('bearer', () => {
  it('extrai o token do cabeçalho', () => {
    expect(bearer('Bearer abc_DEF-123')).toBe('abc_DEF-123')
    expect(bearer('bearer abc')).toBe('abc')
    expect(bearer(null)).toBeNull()
    expect(bearer('Basic xyz')).toBeNull()
  })
})
