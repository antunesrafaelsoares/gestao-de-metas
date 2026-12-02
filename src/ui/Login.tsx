import { useState, type FormEvent } from 'react'
import { supabase } from '../data/supabase'

/** Login por código enviado ao e-mail (link mágico não funciona dentro da PWA no iOS). */
export function Login() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } })
    setBusy(false)
    if (error) setMsg(error.message)
    else setStep('code')
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setMsg('Código inválido ou expirado. Confira o e-mail mais recente.')
  }

  return (
    <main className="page narrow">
      <h1 className="title">Metas</h1>
      <p className="muted">Treino, água e leitura.</p>
      {step === 'email' ? (
        <form onSubmit={sendCode} className="card stack">
          <label className="field">
            <span>E-mail</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="cta" disabled={busy}>
            {busy ? 'Enviando…' : 'Receber código'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="card stack">
          <p>Enviamos um código para <strong>{email}</strong>.</p>
          <label className="field">
            <span>Código</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,10}"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button className="cta" disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
          <button type="button" className="link" onClick={() => setStep('email')}>
            Usar outro e-mail
          </button>
        </form>
      )}
      {msg && <p className="error">{msg}</p>}
    </main>
  )
}
