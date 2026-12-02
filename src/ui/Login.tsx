import { useState, type FormEvent } from 'react'
import { supabase } from '../data/supabase'

const MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'User already registered': 'Já existe conta com este e-mail. Use "Entrar".',
  'Signups not allowed for this instance': 'Novos cadastros estão desativados.',
}

/** Login por e-mail e senha (o iPhone pode guardar a senha nas Senhas). */
export function Login() {
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const creds = { email: email.trim(), password }
    const { error } =
      mode === 'entrar' ? await supabase.auth.signInWithPassword(creds) : await supabase.auth.signUp(creds)
    setBusy(false)
    if (error) setMsg(MESSAGES[error.message] ?? error.message)
  }

  return (
    <main className="page narrow">
      <h1 className="title">Metas</h1>
      <p className="muted">Treino, água e leitura.</p>
      <form onSubmit={submit} className="card stack">
        <label className="field">
          <span>E-mail</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="cta" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === 'entrar' ? 'criar' : 'entrar')}>
          {mode === 'entrar' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}
        </button>
      </form>
      {msg && <p className="error">{msg}</p>}
    </main>
  )
}
