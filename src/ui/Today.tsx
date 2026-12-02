import { useState } from 'react'
import { addDays, mondayOf, yearOf } from '../domain/calendar'
import { goalFor, weekValue, yearSummary } from '../domain/cycles'
import { currentBookProgress } from '../domain/reading'
import { habitStreak } from '../domain/streaks'
import type { HabitKind } from '../domain/types'
import { isValidWorkout, workoutType } from '../domain/workout'
import { waterByDay } from '../domain/water'
import { finishBook, startBook } from '../data/repo'
import { Bar, Big, COLOR, fmt, LABEL, WORKOUT_TYPES } from './parts'
import { useStore } from './store'

export function Today({ open }: { open: (k: HabitKind) => void }) {
  return (
    <main className="page">
      <WeekHeader />
      <WorkoutCard open={open} />
      <WaterCard open={open} />
      <ReadingCard open={open} />
    </main>
  )
}

function WeekHeader() {
  const { today } = useStore()
  const monday = mondayOf(today)
  const d = new Date(today + 'T12:00:00')
  return (
    <header className="head">
      <h1 className="title">{d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
      <p className="muted">
        Semana de {monday.slice(8)}/{monday.slice(5, 7)} a {addDays(monday, 6).slice(8)}/{addDays(monday, 6).slice(5, 7)}
      </p>
    </header>
  )
}

function WeekLine({ kind, unit }: { kind: HabitKind; unit: string }) {
  const { ctx, today } = useStore()
  const monday = mondayOf(today)
  const g = goalFor(kind, monday, ctx)
  const v = weekValue(kind, monday, ctx)
  const s = habitStreak(kind, ctx)
  return (
    <div className="week">
      <div className="row">
        <span>
          Semana: <strong>{fmt(v)}</strong>
          {g ? ` / ${fmt(g.weeklyTarget)}` : ''} {unit}
          {g && v >= g.weeklyTarget ? ' ✓' : ''}
        </span>
        {s.current > 0 && <span className="streak">🔥 {s.current} sem.</span>}
      </div>
      <Bar value={v} target={g?.weeklyTarget ?? null} color={COLOR[kind]} />
    </div>
  )
}

function CardHead({ kind, open, extra }: { kind: HabitKind; open: (k: HabitKind) => void; extra?: string }) {
  return (
    <button className="card-title" onClick={() => open(kind)}>
      <h2>{LABEL[kind]}</h2>
      <span className="muted">{extra} ›</span>
    </button>
  )
}

function WorkoutCard({ open }: { open: (k: HabitKind) => void }) {
  const { ctx, snap, today, addEntry } = useStore()
  const [adding, setAdding] = useState(false)
  const habitId = snap.habits.find((h) => h.kind === 'workout')?.id
  const todays = snap.entries.filter((e) => e.habit_id === habitId && e.date === today)
  const y = yearSummary('workout', yearOf(today), ctx)
  return (
    <section className="card">
      <CardHead kind="workout" open={open} extra={`${fmt(y.value)} no ano`} />
      <Big value={y.value} target={y.target} unit="treinos" />
      <Bar value={y.value} target={y.target} color={COLOR.workout} tick={y.idealPace} />
      <p className="muted small">
        Ritmo ideal: {fmt(y.idealPace)}.{' '}
        {y.target !== null && (y.value >= y.idealPace ? `${y.value - y.idealPace} à frente.` : `${y.idealPace - y.value} atrás.`)}
      </p>
      <WeekLine kind="workout" unit="treinos" />
      <ul className="list">
        {todays.map((e) => {
          const entry = { kind: 'workout' as const, date: e.date, value: 1, source: e.source, meta: e.meta }
          const valid = isValidWorkout(entry, ctx.settings.minWorkoutMinutes)
          return (
            <li key={e.id} className={valid ? '' : 'faded'}>
              {e.source === 'watch' ? '❤️' : '✍️'} {workoutType(entry)}
              {e.meta?.duration_min ? ` · ${Math.round(e.meta.duration_min)} min` : ''}
              {!valid && ' · curto demais'}
              {e.pending && ' · aguardando envio'}
            </li>
          )
        })}
        {todays.length === 0 && <li className="muted">Nenhum treino hoje ainda.</li>}
      </ul>
      {adding ? (
        <div className="chips">
          {WORKOUT_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => {
                addEntry('workout', 1, { meta: { workout_type: t } })
                setAdding(false)
              }}
            >
              {t}
            </button>
          ))}
          <button className="ghost" onClick={() => setAdding(false)}>
            Cancelar
          </button>
        </div>
      ) : (
        <button className="cta" onClick={() => setAdding(true)}>
          + Treino manual
        </button>
      )}
    </section>
  )
}

function WaterCard({ open }: { open: (k: HabitKind) => void }) {
  const { ctx, today, addEntry } = useStore()
  const ml = waterByDay(ctx.entries).get(today) ?? 0
  const goal = ctx.settings.dailyWaterMl
  return (
    <section className="card">
      <CardHead kind="water" open={open} />
      <Big value={ml} target={goal} unit="ml hoje" />
      <Bar value={ml} target={goal} color={COLOR.water} />
      <div className="chips">
        {[200, 300, 500].map((v) => (
          <button key={v} onClick={() => addEntry('water', v)}>
            +{v}
          </button>
        ))}
        <button className="ghost" disabled={ml <= 0} onClick={() => addEntry('water', -Math.min(200, ml))}>
          Desfazer
        </button>
      </div>
      <WeekLine kind="water" unit="dias" />
    </section>
  )
}

function ReadingCard({ open }: { open: (k: HabitKind) => void }) {
  const { ctx, snap, today, addEntry, run } = useStore()
  const book = snap.books.find((b) => b.finished_on === null)
  const [title, setTitle] = useState('')
  const [total, setTotal] = useState('')
  const [read, setRead] = useState('')
  const todayPages = ctx.entries.filter((e) => e.kind === 'reading' && e.date === today).reduce((s, e) => s + e.value, 0)

  if (!book) {
    return (
      <section className="card">
        <CardHead kind="reading" open={open} />
        <div className="stack">
          <label className="field">
            <span>Título do livro</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className="two">
            <label className="field">
              <span>Total de páginas</span>
              <input inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="field">
              <span>Já lidas</span>
              <input inputMode="numeric" value={read} onChange={(e) => setRead(e.target.value.replace(/\D/g, ''))} />
            </label>
          </div>
          <button
            className="cta"
            disabled={!title.trim() || !Number(total)}
            onClick={() => run(() => startBook(title.trim(), Number(total), Number(read) || 0, today))}
          >
            Começar livro
          </button>
        </div>
        <WeekLine kind="reading" unit="págs" />
      </section>
    )
  }

  const progress = currentBookProgress(
    { title: book.title, totalPages: book.total_pages, initialPages: book.initial_pages, startedOn: book.started_on, finishedOn: null },
    ctx.entries,
  )
  return (
    <section className="card">
      <CardHead kind="reading" open={open} extra={`${fmt(todayPages)} págs hoje`} />
      <p className="book">{book.title}</p>
      <p className="muted small">
        {fmt(Math.min(progress, book.total_pages))} de {fmt(book.total_pages)} páginas
      </p>
      <Bar value={progress} target={book.total_pages} color={COLOR.reading} />
      <div className="chips">
        {[10, 20, 30].map((v) => (
          <button key={v} onClick={() => addEntry('reading', v)}>
            +{v}
          </button>
        ))}
        <button className="ghost" disabled={todayPages <= 0} onClick={() => addEntry('reading', -Math.min(10, todayPages))}>
          Desfazer
        </button>
      </div>
      <WeekLine kind="reading" unit="págs" />
      <button className={progress >= book.total_pages ? 'cta' : 'cta outline'} onClick={() => run(() => finishBook(book.id, today))}>
        Terminei o livro
      </button>
    </section>
  )
}
