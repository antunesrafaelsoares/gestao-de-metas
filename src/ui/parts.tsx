import type { ReactNode } from 'react'
import { daysInMonth, isoDate } from '../domain/calendar'
import type { HabitKind, ISODate } from '../domain/types'

export const COLOR: Record<HabitKind, string> = { workout: 'var(--train)', water: 'var(--water)', reading: 'var(--read)' }
export const LABEL: Record<HabitKind, string> = { workout: 'Treino', water: 'Água', reading: 'Leitura' }
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const MESES_LONGOS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
export const WORKOUT_TYPES = ['Musculação', 'Corrida', 'Caminhada', 'Ciclismo', 'Natação', 'Funcional', 'Yoga', 'Outro']

export const fmt = (n: number) => n.toLocaleString('pt-BR')
export const fmtDate = (d: ISODate) => `${d.slice(8)}/${d.slice(5, 7)}`

export function Bar({ value, target, color, tick }: { value: number; target: number | null; color: string; tick?: number }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0
  const tickPct = target && tick !== undefined ? Math.min(100, (tick / target) * 100) : null
  return (
    <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={target ?? undefined}>
      <div className="bar-fill" style={{ width: `${pct}%`, background: color }} />
      {tickPct !== null && <div className="bar-tick" style={{ left: `${tickPct}%` }} />}
    </div>
  )
}

export function Big({ value, target, unit }: { value: number; target: number | null; unit: string }) {
  return (
    <div className="big">
      {fmt(value)}
      <small>
        {target !== null ? ` / ${fmt(target)}` : ''} {unit}
      </small>
    </div>
  )
}

/** Calendário mensal; `cell` decide estado e rótulo de cada dia. */
export function MonthCalendar({
  year,
  month,
  today,
  selected,
  isOn,
  onPick,
  color,
}: {
  year: number
  month: number
  today: ISODate
  selected?: ISODate
  isOn: (d: ISODate) => boolean
  onPick: (d: ISODate) => void
  color: string
}) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const offset = (first + 6) % 7 // semana começa na segunda
  const cells: ReactNode[] = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((h, i) => (
    <span key={`h${i}`} className="cal-h">
      {h}
    </span>
  ))
  for (let i = 0; i < offset; i++) cells.push(<span key={`e${i}`} />)
  for (let day = 1; day <= daysInMonth(year, month); day++) {
    const d = isoDate(year, month, day)
    const on = isOn(d)
    const future = d > today
    cells.push(
      <button
        key={d}
        className={`cal-d${on ? ' on' : ''}${d === today ? ' today' : ''}${d === selected ? ' sel' : ''}`}
        style={on ? { background: color } : selected === d ? { outlineColor: color } : undefined}
        disabled={future}
        onClick={() => onPick(d)}
        aria-label={`${day} de ${MESES[month - 1]}${on ? ', feito' : ''}`}
      >
        {day}
      </button>,
    )
  }
  return <div className="cal">{cells}</div>
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
