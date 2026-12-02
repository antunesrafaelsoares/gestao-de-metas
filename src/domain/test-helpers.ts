import { DEFAULT_SETTINGS, type Context, type Entry, type Goal, type ISODate } from './types'

export function workout(date: ISODate, type = 'Corrida', duration_min = 30, source: Entry['source'] = 'watch'): Entry {
  return { kind: 'workout', date, value: 1, source, meta: { workout_type: type, duration_min } }
}

export function water(date: ISODate, ml: number): Entry {
  return { kind: 'water', date, value: ml, source: 'manual' }
}

export function pages(date: ISODate, n: number): Entry {
  return { kind: 'reading', date, value: n, source: 'manual' }
}

export const GOALS_2027: Goal[] = [
  { kind: 'workout', year: 2027, yearlyTarget: 208, weeklyTarget: 4 },
  { kind: 'water', year: 2027, yearlyTarget: null, weeklyTarget: 5 },
  { kind: 'reading', year: 2027, yearlyTarget: null, weeklyTarget: 50 },
]

export function ctx(partial: Partial<Context> = {}): Context {
  return {
    entries: [],
    goals: GOALS_2027,
    books: [],
    settings: DEFAULT_SETTINGS,
    today: '2027-03-15',
    ...partial,
  }
}

/** Gera uma semana inteira (seg a dom) batendo as 3 metas de 2027. */
export function perfectWeek(monday: ISODate, addDays: (d: ISODate, n: number) => ISODate): Entry[] {
  const out: Entry[] = []
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i)
    if (i < 4) out.push(workout(d))
    if (i < 5) out.push(water(d, 2500))
    if (i === 0) out.push(pages(d, 50))
  }
  return out
}
