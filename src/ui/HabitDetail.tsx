import { useState } from 'react'
import { monthOf, mondayOf, weekDays, yearOf } from '../domain/calendar'
import { goalFor, monthSummary, yearSummary } from '../domain/cycles'
import { habitStreak } from '../domain/streaks'
import { suggestedWeekly } from '../domain/targets'
import type { HabitKind, ISODate } from '../domain/types'
import { isValidWorkout, validWorkouts, workoutType } from '../domain/workout'
import { waterByDay, waterMetDays } from '../domain/water'
import { pagesByDay } from '../domain/reading'
import { deleteEntry, saveGoal, saveHabitConfig } from '../data/repo'
import { habitOf } from '../data/rows'
import { Bar, Big, COLOR, fmt, fmtDate, LABEL, MESES, MESES_LONGOS, MonthCalendar, Section, WORKOUT_TYPES } from './parts'
import { useStore } from './store'

const UNIT: Record<HabitKind, string> = { workout: 'treinos', water: 'dias', reading: 'págs' }

export function HabitDetail({ kind, back }: { kind: HabitKind; back: () => void }) {
  const { ctx, today } = useStore()
  const year = yearOf(today)
  const [month, setMonth] = useState(monthOf(today))
  const [day, setDay] = useState<ISODate>(today)
  const y = yearSummary(kind, year, ctx)
  const s = habitStreak(kind, ctx)

  const isOn = (() => {
    if (kind === 'workout') {
      const days = new Set(validWorkouts(ctx.entries, ctx.settings.minWorkoutMinutes).map((e) => e.date))
      return (d: ISODate) => days.has(d)
    }
    if (kind === 'water') {
      const met = waterMetDays(ctx.entries, ctx.settings.dailyWaterMl)
      return (d: ISODate) => met.has(d)
    }
    const p = pagesByDay(ctx.entries)
    return (d: ISODate) => (p.get(d) ?? 0) > 0
  })()

  return (
    <main className="page">
      <button className="link back" onClick={back}>
        ‹ Hoje
      </button>
      <h1 className="title" style={{ color: COLOR[kind] }}>
        {LABEL[kind]} {year}
      </h1>

      <Section title="Ano">
        <Big value={y.value} target={y.target} unit={UNIT[kind]} />
        <Bar value={y.value} target={y.target} color={COLOR[kind]} tick={y.idealPace} />
        <p className="muted small">
          Ritmo ideal hoje: {fmt(y.idealPace)} · Sequência: {s.current} sem. (recorde {s.best})
        </p>
      </Section>

      <WeekBreakdown kind={kind} />

      <Section title="Meses">
        {MESES.map((m, i) => {
          const sum = monthSummary(kind, year, i + 1, ctx)
          const future = i + 1 > monthOf(today)
          return (
            <button key={m} className={`mrow${i + 1 === month ? ' sel' : ''}${future ? ' fut' : ''}`} onClick={() => setMonth(i + 1)}>
              <span>{m}</span>
              <Bar value={sum.value} target={sum.target} color={COLOR[kind]} />
              <span className="num">
                {fmt(sum.value)}
                {sum.target !== null && `/${fmt(sum.target)}`}
                {sum.target !== null && sum.value >= sum.target && !future ? ' ✓' : ''}
              </span>
            </button>
          )
        })}
        <h3 className="cal-title">
          {MESES_LONGOS[month - 1]} {year}
        </h3>
        <MonthCalendar year={year} month={month} today={today} selected={day} isOn={isOn} onPick={setDay} color={COLOR[kind]} />
        <DayEditor kind={kind} day={day} />
      </Section>

      <GoalSettings kind={kind} year={year} />
    </main>
  )
}

function WeekBreakdown({ kind }: { kind: HabitKind }) {
  const { ctx, today } = useStore()
  const monday = mondayOf(today)
  const g = goalFor(kind, monday, ctx)
  const value = (d: ISODate) => {
    if (kind === 'workout') return validWorkouts(ctx.entries, ctx.settings.minWorkoutMinutes).filter((e) => e.date === d).length
    if (kind === 'water') return waterByDay(ctx.entries).get(d) ?? 0
    return pagesByDay(ctx.entries).get(d) ?? 0
  }
  return (
    <Section title={`Semana${g ? ` · meta ${fmt(g.weeklyTarget)} ${UNIT[kind]}` : ''}`}>
      <div className="weekgrid">
        {weekDays(monday).map((d, i) => (
          <div key={d} className={d === today ? 'wd today' : 'wd'}>
            <span className="muted small">{['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][i]}</span>
            <strong>{d > today ? '·' : fmt(value(d))}</strong>
          </div>
        ))}
      </div>
    </Section>
  )
}

function DayEditor({ kind, day }: { kind: HabitKind; day: ISODate }) {
  const { ctx, snap, addEntry, run } = useStore()
  const [draft, setDraft] = useState<string | null>(null)
  const habitId = habitOf(snap, kind)?.id

  if (kind === 'workout') {
    const rows = snap.entries.filter((e) => e.habit_id === habitId && e.date === day)
    return (
      <div className="stack day-editor">
        <p className="muted">Treinos em {fmtDate(day)}</p>
        <ul className="list">
          {rows.map((e) => {
            const entry = { kind: 'workout' as const, date: e.date, value: 1, source: e.source, meta: e.meta }
            return (
              <li key={e.id} className="row">
                <span className={isValidWorkout(entry, ctx.settings.minWorkoutMinutes) ? '' : 'faded'}>
                  {e.source === 'watch' ? '❤️' : e.source === 'import' ? '📦' : '✍️'} {workoutType(entry)}
                  {e.meta?.duration_min ? ` · ${Math.round(e.meta.duration_min)} min` : ''}
                </span>
                {!e.pending && (
                  <button className="link danger" onClick={() => run(() => deleteEntry(e.id))}>
                    remover
                  </button>
                )}
              </li>
            )
          })}
          {rows.length === 0 && <li className="muted">Nenhum.</li>}
        </ul>
        <div className="chips">
          {WORKOUT_TYPES.map((t) => (
            <button key={t} onClick={() => addEntry('workout', 1, { date: day, meta: { workout_type: t } })}>
              + {t}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const current = kind === 'water' ? waterByDay(ctx.entries).get(day) ?? 0 : pagesByDay(ctx.entries).get(day) ?? 0
  const unit = kind === 'water' ? 'ml' : 'páginas'
  const value = draft ?? String(current)
  return (
    <label className="field day-editor">
      <span>
        Total de {fmtDate(day)} ({unit})
      </span>
      <div className="row">
        <input inputMode="numeric" value={value} onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))} />
        <button
          className="cta small"
          disabled={draft === null || Number(draft) === current}
          onClick={() => {
            // ajuste = registro com a diferença; histórico preservado
            addEntry(kind, Number(draft) - current, { date: day })
            setDraft(null)
          }}
        >
          Salvar
        </button>
      </div>
    </label>
  )
}

function GoalSettings({ kind, year }: { kind: HabitKind; year: number }) {
  const { snap, run } = useStore()
  const habit = habitOf(snap, kind)
  const goal = snap.goals.find((g) => g.habit_id === habit?.id && g.year === year)
  const [yearly, setYearly] = useState(goal?.yearly_target ? String(goal.yearly_target) : '')
  const [weekly, setWeekly] = useState(goal ? String(goal.weekly_target) : '')
  const [cfg, setCfg] = useState(
    kind === 'workout' ? String(habit?.config.min_minutes ?? 10) : kind === 'water' ? String(habit?.config.daily_ml ?? 2500) : '',
  )
  if (!habit) return null

  const save = () =>
    run(async () => {
      const y = kind === 'workout' ? Number(yearly) || null : null
      const w = Number(weekly) || (y ? suggestedWeekly(y) : 1)
      await saveGoal(habit.id, year, y, w)
      if (kind === 'workout') await saveHabitConfig(habit.id, { ...habit.config, min_minutes: Number(cfg) || 10 })
      if (kind === 'water') await saveHabitConfig(habit.id, { ...habit.config, daily_ml: Number(cfg) || 2500 })
    })

  return (
    <Section title={`Ajustes de ${year}`}>
      <div className="stack">
        {kind === 'workout' && (
          <label className="field">
            <span>Meta de treinos no ano</span>
            <input
              inputMode="numeric"
              value={yearly}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '')
                setYearly(v)
                if (Number(v)) setWeekly(String(suggestedWeekly(Number(v))))
              }}
            />
          </label>
        )}
        <label className="field">
          <span>Meta semanal ({kind === 'workout' ? 'treinos' : kind === 'water' ? 'dias batendo a meta' : 'páginas'})</span>
          <input inputMode="numeric" value={weekly} onChange={(e) => setWeekly(e.target.value.replace(/\D/g, ''))} />
        </label>
        {kind !== 'reading' && (
          <label className="field">
            <span>{kind === 'workout' ? 'Duração mínima de treino vindo do Saúde (min)' : 'Meta diária de água (ml)'}</span>
            <input inputMode="numeric" value={cfg} onChange={(e) => setCfg(e.target.value.replace(/\D/g, ''))} />
          </label>
        )}
        <button className="cta" onClick={save}>
          Salvar ajustes
        </button>
      </div>
    </Section>
  )
}
