// Lógica pura da função (sem Deno), testada com Vitest.

export interface WorkoutRow {
  date: string
  value: 1
  source: 'watch'
  external_id: string
  meta: { workout_type: string; start: string; duration_min: number; kcal?: number }
}

const dateInSaoPaulo = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function num(x: unknown): number | null {
  if (x === null || x === undefined || x === '') return null
  const n = Number(String(x).trim().replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** ISO em UTC sem milissegundos: chave estável para o mesmo treino. */
function normalizeStart(x: unknown): string | null {
  if (typeof x !== 'string' || !/\d{4}-\d{2}-\d{2}/.test(x)) return null
  const t = Date.parse(x)
  if (Number.isNaN(t)) return null
  return new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function parseWorkouts(body: unknown): { rows: WorkoutRow[]; invalid: number } {
  if (!body || typeof body !== 'object') throw new Error('corpo inválido')
  const b = body as Record<string, unknown>
  const list = 'workouts' in b ? b.workouts : [b]
  if (!Array.isArray(list)) throw new Error('"workouts" deve ser uma lista')

  const rows: WorkoutRow[] = []
  let invalid = 0
  for (const item of list) {
    const w = (item ?? {}) as Record<string, unknown>
    const type = typeof w.type === 'string' ? w.type.trim() : ''
    const start = normalizeStart(w.start)
    const duration = num(w.duration_min)
    const kcal = num(w.kcal)
    if (!type || !start || duration === null || duration < 0) {
      invalid++
      continue
    }
    rows.push({
      date: dateInSaoPaulo.format(new Date(start)),
      value: 1,
      source: 'watch',
      external_id: `${start}|${type}`,
      meta: { workout_type: type, start, duration_min: duration, ...(kcal !== null ? { kcal } : {}) },
    })
  }
  return { rows, invalid }
}

export function bearer(header: string | null): string | null {
  const m = header?.match(/^Bearer\s+(\S+)$/i)
  return m ? m[1] : null
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
