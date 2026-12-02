import type { ISODate } from '../domain/types'
import { EntryQueue, newManualId, type NewEntry } from './queue'
import type { BookRow, EntryRow, GoalRow, HabitRow, Snapshot } from './rows'
import { supabase } from './supabase'
import { generateToken, sha256Hex } from './tokens'

export const queue = new EntryQueue(localStorage)

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

/** Carrega todos os dados do usuário (volume pessoal: alguns milhares de linhas). */
export async function loadSnapshot(): Promise<Snapshot> {
  const [habits, goals, books, seen] = await Promise.all([
    supabase.from('habits').select('id,kind,name,color,active,config').order('created_at'),
    supabase.from('goals').select('id,habit_id,year,yearly_target,weekly_target'),
    supabase.from('books').select('id,title,total_pages,initial_pages,started_on,finished_on').order('started_on'),
    supabase.from('seen_achievements').select('code'),
  ])
  const entries: EntryRow[] = []
  // PostgREST limita a 1000 linhas por página.
  for (let from = 0; ; from += 1000) {
    const page = check(
      await supabase
        .from('entries')
        .select('id,habit_id,date,value,source,external_id,meta,created_at')
        .order('date')
        .order('created_at')
        .range(from, from + 999),
    ) as EntryRow[]
    entries.push(...page)
    if (page.length < 1000) break
  }
  return {
    habits: check(habits) as HabitRow[],
    goals: check(goals) as GoalRow[],
    books: check(books) as BookRow[],
    entries,
    seen: new Set((check(seen) as { code: string }[]).map((s) => s.code)),
  }
}

export async function bootstrap(year: number, workoutYearly: number) {
  check(await supabase.rpc('bootstrap_user', { p_year: year, p_workout_yearly: workoutYearly }))
}

async function sendEntries(batch: NewEntry[]) {
  check(await supabase.from('entries').upsert(batch, { onConflict: 'user_id,external_id', ignoreDuplicates: true }))
}

export const flushQueue = () => queue.flush(sendEntries)

/** Novo registro manual: vai para a fila e tenta enviar na hora. */
export function newEntry(habitId: string, date: ISODate, value: number, meta: NewEntry['meta'] = {}): NewEntry {
  const e: NewEntry = { habit_id: habitId, date, value, source: 'manual', external_id: newManualId(), meta }
  queue.push(e)
  return e
}

export async function deleteEntry(id: string) {
  check(await supabase.from('entries').delete().eq('id', id))
}

export async function saveGoal(habitId: string, year: number, yearly: number | null, weekly: number) {
  check(
    await supabase
      .from('goals')
      .upsert({ habit_id: habitId, year, yearly_target: yearly, weekly_target: weekly }, { onConflict: 'habit_id,year' }),
  )
}

export async function saveHabitConfig(habitId: string, config: HabitRow['config']) {
  check(await supabase.from('habits').update({ config }).eq('id', habitId))
}

export async function startBook(title: string, totalPages: number, initialPages: number, startedOn: ISODate) {
  check(
    await supabase
      .from('books')
      .insert({ title, total_pages: totalPages, initial_pages: initialPages, started_on: startedOn }),
  )
}

export async function finishBook(id: string, finishedOn: ISODate) {
  check(await supabase.from('books').update({ finished_on: finishedOn }).eq('id', id))
}

export async function markSeen(codes: string[]) {
  if (codes.length === 0) return
  check(
    await supabase
      .from('seen_achievements')
      .upsert(codes.map((code) => ({ code })), { onConflict: 'user_id,code', ignoreDuplicates: true }),
  )
}

export interface TokenRow {
  id: string
  created_at: string
  revoked_at: string | null
  last_used_at: string | null
}

export async function listTokens(): Promise<TokenRow[]> {
  return check(
    await supabase.from('ingest_tokens').select('id,created_at,revoked_at,last_used_at').order('created_at', { ascending: false }),
  ) as TokenRow[]
}

/** Cria um token e devolve o texto puro (exibido uma única vez). */
export async function createToken(): Promise<string> {
  const token = generateToken()
  check(await supabase.from('ingest_tokens').insert({ token_hash: await sha256Hex(token) }))
  return token
}

export async function revokeToken(id: string) {
  check(await supabase.from('ingest_tokens').update({ revoked_at: new Date().toISOString() }).eq('id', id))
}

export async function lastWatchWorkout(): Promise<string | null> {
  const r = check(
    await supabase.from('entries').select('created_at').eq('source', 'watch').order('created_at', { ascending: false }).limit(1),
  ) as { created_at: string }[]
  return r[0]?.created_at ?? null
}


/** Grava o resultado da importação de 2026. Idempotente: pode rodar de novo sem duplicar. */
export async function importBackup(r: import('../import2026/convert').ImportResult, snap: Snapshot) {
  const habitId = (k: string) => {
    const h = snap.habits.find((x) => x.kind === k)
    if (!h) throw new Error('Hábitos ainda não criados.')
    return h.id
  }
  const rows = r.entries.map((e) => ({
    habit_id: habitId(e.kind), date: e.date, value: e.value, source: 'import' as const, external_id: e.external_id, meta: e.meta,
  }))
  for (let i = 0; i < rows.length; i += 500) {
    check(await supabase.from('entries').upsert(rows.slice(i, i + 500), { onConflict: 'user_id,external_id', ignoreDuplicates: true }))
  }
  check(
    await supabase.from('goals').upsert(
      r.goals.map((g) => ({ habit_id: habitId(g.kind), year: g.year, yearly_target: g.yearly_target, weekly_target: g.weekly_target })),
      { onConflict: 'habit_id,year', ignoreDuplicates: true },
    ),
  )
  const hasCurrent = snap.books.some((b) => b.finished_on === null)
  const newBooks = r.books.filter(
    (b) =>
      !snap.books.some((x) => x.title === b.title && x.finished_on === b.finished_on) && (b.finished_on !== null || !hasCurrent),
  )
  if (newBooks.length) check(await supabase.from('books').insert(newBooks))
  return { entries: rows.length, books: newBooks.length, goals: r.goals.length }
}
