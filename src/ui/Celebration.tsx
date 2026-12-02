import { useState } from 'react'
import { ACHIEVEMENTS, newlyUnlocked } from '../domain/achievements'
import { markSeen } from '../data/repo'
import { useStore } from './store'

/** Mostra uma vez as conquistas desbloqueadas que ainda não foram vistas. */
export function Celebration() {
  const { ctx, snap, status, run } = useStore()
  const [closing, setClosing] = useState(false)
  if (status === 'carregando' || snap.habits.length === 0 || closing) return null
  const fresh = newlyUnlocked(ctx, snap.seen)
  if (fresh.length === 0) return null
  const items = ACHIEVEMENTS.filter((a) => fresh.includes(a.code))

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Nova conquista">
      <div className="card celebrate">
        <div className="confetti" aria-hidden="true">🎉</div>
        <h2>{items.length > 1 ? `${items.length} novas conquistas` : 'Nova conquista'}</h2>
        <ul className="list">
          {items.map((a) => (
            <li key={a.code}>
              <strong>🏅 {a.title}</strong>
              <br />
              <span className="muted small">{a.description}</span>
            </li>
          ))}
        </ul>
        <button
          className="cta"
          onClick={async () => {
            setClosing(true)
            await run(() => markSeen(fresh))
            setClosing(false)
          }}
        >
          Boa!
        </button>
      </div>
    </div>
  )
}
