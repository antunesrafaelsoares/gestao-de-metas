import type { Book, Entry, ISODate } from './types'

export function pagesByDay(entries: Entry[]): Map<ISODate, number> {
  const m = new Map<ISODate, number>()
  for (const e of entries) if (e.kind === 'reading') m.set(e.date, (m.get(e.date) ?? 0) + e.value)
  return m
}

/** Páginas lidas do livro = iniciais + páginas registradas a partir do dia em que começou. */
export function currentBookProgress(book: Book, entries: Entry[]): number {
  let total = book.initialPages
  for (const e of entries) if (e.kind === 'reading' && e.date >= book.startedOn) total += e.value
  return total
}
