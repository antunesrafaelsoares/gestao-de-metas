import { useEffect, useState } from 'react'
import { convertBackup, type ImportResult } from '../import2026/convert'
import { createToken, importBackup, lastWatchWorkout, listTokens, revokeToken, type TokenRow } from '../data/repo'
import { supabase } from '../data/supabase'
import { fmt, Section } from './parts'
import { useStore } from './store'

const INGEST_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ingest-workouts`
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function Settings() {
  const { status, pending, error, reload } = useStore()
  const [email, setEmail] = useState('')
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''))
  }, [])

  return (
    <main className="page">
      <h1 className="title">Ajustes</h1>
      <Section title="Sincronização">
        <p>
          {status === 'ok' && 'Sincronizado ✓'}
          {status === 'pendente' && `${pending} registro(s) aguardando envio`}
          {status === 'carregando' && 'Carregando…'}
          {status === 'erro' && `Erro: ${error}`}
        </p>
        <button className="cta outline" onClick={() => void reload()}>
          Sincronizar agora
        </button>
      </Section>
      <ShortcutToken />
      <Import2026 />
      <Backup />
      <Section title="Conta">
        <p className="muted">{email}</p>
        <button className="cta outline" onClick={() => void supabase.auth.signOut()}>
          Sair
        </button>
      </Section>
      <p className="muted small center">Metas e ajustes de cada hábito: toque no cartão dele na tela Hoje.</p>
    </main>
  )
}

function ShortcutToken() {
  const [tokens, setTokens] = useState<TokenRow[]>([])
  const [fresh, setFresh] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const refresh = async () => {
    try {
      setTokens(await listTokens())
      setLast(await lastWatchWorkout())
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    }
  }
  useEffect(() => {
    void refresh()
  }, [])

  const active = tokens.filter((t) => !t.revoked_at)
  return (
    <Section title="Apple Watch (Atalhos)">
      <p className="muted small">Último treino recebido do Watch: {last ? when(last) : 'nenhum ainda'}</p>
      <p className="muted small">
        Endereço para o atalho:
        <br />
        <code className="mono">{INGEST_URL}</code>
      </p>
      {fresh && (
        <div className="token-box">
          <p>
            <strong>Copie agora:</strong> este token não será mostrado de novo.
          </p>
          <code className="mono">{fresh}</code>
          <button className="cta small" onClick={() => void navigator.clipboard.writeText(fresh).then(() => setMsg('Token copiado.'))}>
            Copiar token
          </button>
        </div>
      )}
      <ul className="list">
        {active.map((t) => (
          <li key={t.id} className="row">
            <span className="small">
              Token de {when(t.created_at)}
              {t.last_used_at ? ` · usado ${when(t.last_used_at)}` : ' · nunca usado'}
            </span>
            <button className="link danger" onClick={() => void revokeToken(t.id).then(refresh)}>
              revogar
            </button>
          </li>
        ))}
      </ul>
      <button
        className="cta"
        onClick={async () => {
          setFresh(await createToken())
          await refresh()
        }}
      >
        Gerar novo token
      </button>
      {msg && <p className="muted small">{msg}</p>}
    </Section>
  )
}

function Import2026() {
  const { snap, run } = useStore()
  const [preview, setPreview] = useState<ImportResult | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setMsg(null)
    try {
      setPreview(convertBackup(JSON.parse(await file.text())))
    } catch (e) {
      setPreview(null)
      setMsg(e instanceof Error ? e.message : String(e))
    }
  }

  const count = (k: string) => preview?.entries.filter((e) => e.kind === k).length ?? 0
  return (
    <Section title="Importar histórico do artefato">
      <p className="muted small">Use o arquivo do botão "Baixar backup" do artefato Meus hábitos. Importar de novo não duplica nada.</p>
      <input type="file" accept="application/json,.json" onChange={(e) => void onFile(e.target.files?.[0])} />
      {preview && (
        <div className="stack">
          <p>
            {fmt(count('workout'))} treinos · {fmt(count('water'))} dias de água · {fmt(count('reading'))} dias de leitura ·{' '}
            {preview.books.length} livros
          </p>
          <button
            className="cta"
            onClick={() =>
              run(async () => {
                const r = await importBackup(preview, snap)
                setMsg(`Importado: ${fmt(r.entries)} registros e ${r.books} livros.`)
                setPreview(null)
              })
            }
          >
            Importar
          </button>
        </div>
      )}
      {msg && <p className="muted small">{msg}</p>}
    </Section>
  )
}

function Backup() {
  const { snap, today } = useStore()
  const download = () => {
    const data = { exportedAt: new Date().toISOString(), ...snap, seen: [...snap.seen] }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `metas-backup-${today}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <Section title="Backup">
      <button className="cta outline" onClick={download}>
        Exportar dados (JSON)
      </button>
    </Section>
  )
}
