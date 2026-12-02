import { yearOf } from '../domain/calendar'
import { ACHIEVEMENTS, unlockedCodes } from '../domain/achievements'
import { habitStreak, perfectStreak } from '../domain/streaks'
import { HABIT_KINDS } from '../domain/types'
import { yearXp } from '../domain/xp'
import { COLOR, fmt, LABEL, Section } from './parts'
import { useStore } from './store'

export function Achievements() {
  const { ctx, today } = useStore()
  const year = yearOf(today)
  const unlocked = new Set(unlockedCodes(ctx))
  const perfect = perfectStreak(ctx)
  return (
    <main className="page">
      <h1 className="title">Conquistas {year}</h1>
      <div className="big">
        {fmt(yearXp(year, ctx))}
        <small> XP</small>
      </div>

      <Section title="Sequências semanais">
        <ul className="list">
          {HABIT_KINDS.map((k) => {
            const s = habitStreak(k, ctx)
            return (
              <li key={k} className="row">
                <span style={{ color: COLOR[k], fontWeight: 700 }}>{LABEL[k]}</span>
                <span>
                  🔥 {s.current} <span className="muted small">· recorde {s.best}</span>
                </span>
              </li>
            )
          })}
          <li className="row">
            <strong>Semana perfeita</strong>
            <span>
              ⭐ {perfect.current} <span className="muted small">· recorde {perfect.best}</span>
            </span>
          </li>
        </ul>
      </Section>

      <Section title={`Vitrine · ${unlocked.size}/${ACHIEVEMENTS.length}`}>
        <div className="badges">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.code} className={unlocked.has(a.code) ? 'badge on' : 'badge'}>
              <span className="badge-icon">{unlocked.has(a.code) ? '🏅' : '🔒'}</span>
              <strong>{a.title}</strong>
              <span className="muted small">{a.description}</span>
            </div>
          ))}
        </div>
      </Section>
    </main>
  )
}
