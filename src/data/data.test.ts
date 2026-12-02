import { describe, expect, it, vi } from 'vitest'
import { EntryQueue, type KeyValueStore, type NewEntry } from './queue'
import { localToday, toContext, type Snapshot } from './rows'
import { generateToken, sha256Hex } from './tokens'

function memStore(): KeyValueStore {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

const entry = (id: string): NewEntry => ({
  habit_id: 'h1', date: '2027-01-04', value: 200, source: 'manual', external_id: id, meta: {},
})

describe('fila offline', () => {
  it('guarda e envia em lote, esvaziando a fila', async () => {
    const q = new EntryQueue(memStore())
    q.push(entry('a'))
    q.push(entry('b'))
    const send = vi.fn().mockResolvedValue(undefined)
    expect(await q.flush(send)).toBe(2)
    expect(send).toHaveBeenCalledWith([entry('a'), entry('b')])
    expect(q.list()).toEqual([])
  })

  it('erro no envio mantém os itens', async () => {
    const q = new EntryQueue(memStore())
    q.push(entry('a'))
    await expect(q.flush(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline')
    expect(q.list()).toHaveLength(1)
  })

  it('itens adicionados durante o envio não se perdem', async () => {
    const q = new EntryQueue(memStore())
    q.push(entry('a'))
    await q.flush(async () => {
      q.push(entry('b'))
    })
    expect(q.list().map((e) => e.external_id)).toEqual(['b'])
  })
})

describe('toContext', () => {
  it('mapeia habit_id para o tipo e lê configurações', () => {
    const s: Snapshot = {
      habits: [
        { id: 'w', kind: 'workout', name: 'Treino', color: 'train', active: true, config: { min_minutes: 15 } },
        { id: 'a', kind: 'water', name: 'Água', color: 'water', active: true, config: { daily_ml: 3000 } },
      ],
      goals: [{ id: 'g', habit_id: 'w', year: 2027, yearly_target: 200, weekly_target: 4 }],
      entries: [
        { id: 'e', habit_id: 'a', date: '2027-01-04', value: 300, source: 'manual', external_id: null, meta: {} },
        { id: 'x', habit_id: 'desconhecido', date: '2027-01-04', value: 1, source: 'manual', external_id: null, meta: {} },
      ],
      books: [],
      seen: new Set(),
    }
    const c = toContext(s, '2027-01-05')
    expect(c.settings).toEqual({ minWorkoutMinutes: 15, dailyWaterMl: 3000 })
    expect(c.entries).toEqual([{ kind: 'water', date: '2027-01-04', value: 300, source: 'manual', meta: {} }])
    expect(c.goals).toEqual([{ kind: 'workout', year: 2027, yearlyTarget: 200, weeklyTarget: 4 }])
  })

  it('data de hoje usa o relógio local', () => {
    expect(localToday(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05')
  })
})

describe('tokens', () => {
  it('gera tokens distintos, url-safe, e hash hex conhecido', async () => {
    const t = generateToken()
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(generateToken()).not.toBe(t)
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
