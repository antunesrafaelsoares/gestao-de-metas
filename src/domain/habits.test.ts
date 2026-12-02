import { describe, expect, it } from 'vitest'
import { pages, water, workout } from './test-helpers'
import { doubleDays, isDoubleDay, isValidWorkout, UNKNOWN_TYPE, validWorkouts } from './workout'
import { waterByDay, waterMetDays } from './water'
import { currentBookProgress, pagesByDay } from './reading'

describe('treino', () => {
  it('treino do Watch abaixo do mínimo é ignorado; manual e importado sempre contam', () => {
    expect(isValidWorkout(workout('2027-01-04', 'Corrida', 9), 10)).toBe(false)
    expect(isValidWorkout(workout('2027-01-04', 'Corrida', 10), 10)).toBe(true)
    expect(isValidWorkout(workout('2027-01-04', 'Corrida', 5, 'manual'), 10)).toBe(true)
    expect(isValidWorkout(workout('2027-01-04', UNKNOWN_TYPE, 0, 'import'), 10)).toBe(true)
  })

  it('filtra só treinos válidos', () => {
    const es = [workout('2027-01-04'), workout('2027-01-04', 'Corrida', 3), water('2027-01-04', 500)]
    expect(validWorkouts(es, 10)).toHaveLength(1)
  })

  it('treino duplo exige tipos diferentes', () => {
    expect(isDoubleDay([workout('d', 'Corrida'), workout('d', 'Musculação')])).toBe(true)
    expect(isDoubleDay([workout('d', 'Corrida'), workout('d', 'Corrida')])).toBe(false)
    expect(isDoubleDay([workout('d', 'Corrida')])).toBe(false)
  })

  it('tipo "não informado" nunca forma treino duplo', () => {
    expect(isDoubleDay([workout('d', UNKNOWN_TYPE, 0, 'import'), workout('d', 'Corrida')])).toBe(false)
  })

  it('lista dias duplos ignorando treinos curtos', () => {
    const es = [
      workout('2027-01-04', 'Corrida'),
      workout('2027-01-04', 'Musculação'),
      workout('2027-01-05', 'Corrida'),
      workout('2027-01-05', 'Musculação', 5), // curto demais
    ]
    expect(doubleDays(es, 10)).toEqual(['2027-01-04'])
  })
})

describe('água', () => {
  it('soma registros do dia e marca dias batidos', () => {
    const es = [water('2027-01-04', 2000), water('2027-01-04', 500), water('2027-01-05', 2400)]
    expect(waterByDay(es).get('2027-01-04')).toBe(2500)
    expect([...waterMetDays(es, 2500)]).toEqual(['2027-01-04'])
  })

  it('desfazer (valor negativo) reduz o total', () => {
    const es = [water('2027-01-04', 2500), water('2027-01-04', -200)]
    expect(waterMetDays(es, 2500).size).toBe(0)
  })
})

describe('leitura', () => {
  it('páginas por dia', () => {
    expect(pagesByDay([pages('2027-01-04', 10), pages('2027-01-04', 20)]).get('2027-01-04')).toBe(30)
  })

  it('progresso do livro atual = iniciais + páginas desde o início', () => {
    const book = { title: 'X', totalPages: 300, initialPages: 40, startedOn: '2027-01-05', finishedOn: null }
    const es = [pages('2027-01-04', 99), pages('2027-01-05', 10), pages('2027-01-09', 20)]
    expect(currentBookProgress(book, es)).toBe(70)
  })
})
