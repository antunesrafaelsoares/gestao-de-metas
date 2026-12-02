import { describe, expect, it } from 'vitest'
import { convertBackup } from './convert'

const backup = {
  v: 2,
  goal: 190,
  baseline: 12,
  waterGoal: 2500,
  weekGoal: 50,
  days: { '2026-03-02': 1, '2026-03-03': 1, '2026-03-04': 0 },
  water: { '2026-03-02': 2600, '2026-03-03': 0 },
  pages: { '2026-11-01': 20, '2026-11-03': 15 },
  books: [{ title: 'Livro A', total: 300, end: '2026-10-30' }],
  book: { title: 'Livro B', total: 400, read: 135, start: '2026-11-01' },
}

describe('importação do backup de 2026', () => {
  const r = convertBackup(backup)

  it('cada dia de treino vira 1 treino "não informado" com id idempotente', () => {
    const w = r.entries.filter((e) => e.kind === 'workout')
    expect(w).toEqual([
      { kind: 'workout', date: '2026-03-02', value: 1, external_id: 'import|2026-03-02', meta: { workout_type: 'não informado' } },
      { kind: 'workout', date: '2026-03-03', value: 1, external_id: 'import|2026-03-03', meta: { workout_type: 'não informado' } },
    ])
  })

  it('água e páginas por dia, ignorando zeros', () => {
    expect(r.entries.filter((e) => e.kind === 'water')).toEqual([
      { kind: 'water', date: '2026-03-02', value: 2600, external_id: 'import-water|2026-03-02', meta: {} },
    ])
    expect(r.entries.filter((e) => e.kind === 'reading').map((e) => e.external_id)).toEqual([
      'import-pages|2026-11-01',
      'import-pages|2026-11-03',
    ])
  })

  it('livros: terminados e atual (páginas iniciais descontam as já registradas)', () => {
    expect(r.books).toEqual([
      { title: 'Livro A', total_pages: 300, initial_pages: 0, started_on: '2026-10-30', finished_on: '2026-10-30' },
      { title: 'Livro B', total_pages: 400, initial_pages: 100, started_on: '2026-11-01', finished_on: null },
    ])
  })

  it('metas do ano dos dados', () => {
    expect(r.goals).toEqual([
      { kind: 'workout', year: 2026, yearly_target: 190, weekly_target: 4 },
      { kind: 'water', year: 2026, yearly_target: null, weekly_target: 5 },
      { kind: 'reading', year: 2026, yearly_target: null, weekly_target: 50 },
    ])
  })

  it('rejeita arquivo que não é backup do artefato', () => {
    expect(() => convertBackup({ foo: 1 })).toThrow(/backup/)
    expect(() => convertBackup(null)).toThrow(/backup/)
  })

  it('aceita backup sem livro atual e sem livros', () => {
    const r2 = convertBackup({ ...backup, book: null, books: undefined })
    expect(r2.books).toEqual([])
  })
})
