import { useState, type FormEvent } from 'react'
import { bootstrap } from '../data/repo'
import { suggestedWeekly } from '../domain/targets'
import { useStore } from './store'

/** Primeiro acesso: define a meta anual de treinos e cria os 3 hábitos. */
export function Onboarding() {
  const { run, today } = useStore()
  const now = new Date(today)
  const year = now.getUTCMonth() === 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear()
  const [yearly, setYearly] = useState(208)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    await run(() => bootstrap(year, yearly))
    setBusy(false)
  }

  return (
    <main className="page narrow">
      <h1 className="title">Metas {year}</h1>
      <form onSubmit={submit} className="card stack">
        <label className="field">
          <span>Quantos treinos você quer fazer em {year}?</span>
          <input type="number" min={1} max={1000} inputMode="numeric" value={yearly} onChange={(e) => setYearly(Number(e.target.value))} />
        </label>
        <p className="muted">
          Isso dá {suggestedWeekly(yearly || 1)} treinos por semana. Água começa em 2.500 ml/dia (5 dias por semana) e leitura em 50
          páginas por semana. Tudo ajustável depois.
        </p>
        <button className="cta" disabled={busy || !yearly}>
          {busy ? 'Criando…' : 'Começar'}
        </button>
      </form>
    </main>
  )
}
