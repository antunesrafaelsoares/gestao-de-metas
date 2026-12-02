import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configured, supabase } from './data/supabase'
import type { HabitKind } from './domain/types'
import { Achievements } from './ui/Achievements'
import { Celebration } from './ui/Celebration'
import { HabitDetail } from './ui/HabitDetail'
import { Login } from './ui/Login'
import { Onboarding } from './ui/Onboarding'
import { Settings } from './ui/Settings'
import { StoreProvider, useStore } from './ui/store'
import { Today } from './ui/Today'
import './ui/app.css'

type Tab = 'hoje' | 'conquistas' | 'ajustes'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!configured) return <p className="page">App sem configuração do Supabase.</p>
  if (session === undefined) return null
  if (!session) return <Login />
  return (
    <StoreProvider key={session.user.id}>
      <Shell />
    </StoreProvider>
  )
}

function Shell() {
  const { snap, status } = useStore()
  const [tab, setTab] = useState<Tab>('hoje')
  const [habit, setHabit] = useState<HabitKind | null>(null)

  if (status === 'carregando' && snap.habits.length === 0) return <p className="page muted">Carregando…</p>
  if (snap.habits.length === 0 && status !== 'erro') return <Onboarding />

  return (
    <>
      {tab === 'hoje' && (habit ? <HabitDetail kind={habit} back={() => setHabit(null)} /> : <Today open={setHabit} />)}
      {tab === 'conquistas' && <Achievements />}
      {tab === 'ajustes' && <Settings />}
      <nav className="tabs">
        {(
          [
            ['hoje', 'Hoje', '◎'],
            ['conquistas', 'Conquistas', '🏅'],
            ['ajustes', 'Ajustes', '⚙'],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            className={tab === id ? 'on' : ''}
            onClick={() => {
              setTab(id)
              setHabit(null)
              window.scrollTo(0, 0)
            }}
          >
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
      <Celebration />
    </>
  )
}
