import { daysBetween, daysInMonth, isoDate, mondayOf, weeksOfMonth, yearOf } from './calendar'
import { valueBetween, weekMet } from './cycles'
import { isPerfectWeek, streakOf, weeksUntilToday } from './streaks'
import type { Context } from './types'
import { doubleDays, UNKNOWN_TYPE, validWorkouts, workoutType } from './workout'
import { waterMetDays } from './water'

export interface Achievement {
  code: string
  title: string
  description: string
  check: (c: Context, year: number) => boolean
}

const workoutsInYear = (c: Context, y: number) =>
  validWorkouts(c.entries, c.settings.minWorkoutMinutes).filter((e) => yearOf(e.date) === y)

const doublesInYear = (c: Context, y: number) =>
  doubleDays(c.entries, c.settings.minWorkoutMinutes).filter((d) => yearOf(d) === y).length

const booksInYear = (c: Context, y: number) =>
  c.books.filter((b) => b.finishedOn && yearOf(b.finishedOn) === y).length

const weeksInYear = (c: Context, y: number) => weeksUntilToday(c).filter((m) => yearOf(m) === y)

const months = Array.from({ length: 12 }, (_, i) => i + 1)

function bestPerfectRunInYear(c: Context, y: number): number {
  const weeks = new Set(weeksInYear(c, y))
  return streakOf((m) => weeks.has(m) && isPerfectWeek(m, c), c).best
}

function longestWaterRun(c: Context, y: number): number {
  const met = waterMetDays(c.entries, c.settings.dailyWaterMl)
  let run = 0
  let best = 0
  for (const d of daysBetween(isoDate(y, 1, 1), isoDate(y, 12, 31))) {
    run = met.has(d) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

export const ACHIEVEMENTS: Achievement[] = [
  { code: 'first_workout', title: 'Primeiro treino', description: 'O primeiro treino do ano.', check: (c, y) => workoutsInYear(c, y).length >= 1 },
  { code: 'first_double', title: 'Treino duplo', description: 'Dois tipos de treino no mesmo dia.', check: (c, y) => doublesInYear(c, y) >= 1 },
  { code: 'double_5', title: 'Dobradinha ×5', description: '5 dias de treino duplo no ano.', check: (c, y) => doublesInYear(c, y) >= 5 },
  { code: 'workouts_50', title: '50 treinos', description: '50 treinos no ano.', check: (c, y) => workoutsInYear(c, y).length >= 50 },
  { code: 'workouts_100', title: '100 treinos', description: '100 treinos no ano.', check: (c, y) => workoutsInYear(c, y).length >= 100 },
  { code: 'workouts_200', title: '200 treinos', description: '200 treinos no ano.', check: (c, y) => workoutsInYear(c, y).length >= 200 },
  {
    code: 'perfect_month_workout',
    title: 'Mês perfeito',
    description: 'Todas as semanas de um mês com a meta de treino batida.',
    check: (c, y) => months.some((m) => weeksOfMonth(y, m).every((w) => weekMet('workout', w, c) === true)),
  },
  {
    code: 'variety_3',
    title: 'Variedade',
    description: '3 tipos de treino diferentes na mesma semana.',
    check: (c, y) => {
      const byWeek = new Map<string, Set<string>>()
      for (const e of workoutsInYear(c, y)) {
        const t = workoutType(e)
        if (t === UNKNOWN_TYPE) continue
        const m = mondayOf(e.date)
        byWeek.set(m, (byWeek.get(m) ?? new Set()).add(t))
      }
      return [...byWeek.values()].some((s) => s.size >= 3)
    },
  },
  { code: 'water_7', title: 'Hidratado', description: '7 dias seguidos batendo a meta de água.', check: (c, y) => longestWaterRun(c, y) >= 7 },
  {
    code: 'water_month',
    title: 'Mês hidratado',
    description: 'Todos os dias de um mês batendo a meta de água.',
    check: (c, y) => months.some((m) => valueBetween('water', isoDate(y, m, 1), isoDate(y, m, daysInMonth(y, m)), c) === daysInMonth(y, m)),
  },
  { code: 'book_1', title: 'Primeiro livro', description: 'Terminou o primeiro livro do ano.', check: (c, y) => booksInYear(c, y) >= 1 },
  { code: 'book_5', title: '5 livros', description: '5 livros terminados no ano.', check: (c, y) => booksInYear(c, y) >= 5 },
  { code: 'book_12', title: 'Um livro por mês', description: '12 livros terminados no ano.', check: (c, y) => booksInYear(c, y) >= 12 },
  {
    code: 'pages_1000',
    title: '1.000 páginas',
    description: '1.000 páginas lidas no ano.',
    check: (c, y) => valueBetween('reading', isoDate(y, 1, 1), isoDate(y, 12, 31), c) >= 1000,
  },
  { code: 'perfect_week', title: 'Semana perfeita', description: 'Os 3 hábitos batidos na mesma semana.', check: (c, y) => weeksInYear(c, y).some((m) => isPerfectWeek(m, c)) },
  { code: 'perfect_4', title: 'Mês impecável', description: '4 semanas perfeitas seguidas.', check: (c, y) => bestPerfectRunInYear(c, y) >= 4 },
  { code: 'perfect_12', title: 'Trimestre impecável', description: '12 semanas perfeitas seguidas.', check: (c, y) => bestPerfectRunInYear(c, y) >= 12 },
]

/** Conquistas desbloqueadas no ano de `today`. */
export function unlockedCodes(c: Context): string[] {
  const y = yearOf(c.today)
  return ACHIEVEMENTS.filter((a) => a.check(c, y)).map((a) => a.code)
}

export function newlyUnlocked(c: Context, seen: Set<string>): string[] {
  return unlockedCodes(c).filter((code) => !seen.has(code))
}

