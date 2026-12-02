// Recebe treinos do Atalhos do iPhone (spec §2.4 e §8).
// Autenticação por token pessoal (Bearer); só o hash SHA-256 fica no banco.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { bearer, parseWorkouts, sha256Hex } from './parse.ts'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'use POST' })

  const token = bearer(req.headers.get('Authorization'))
  if (!token) return json(401, { error: 'token ausente' })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const { data: tok } = await db
    .from('ingest_tokens')
    .select('id,user_id')
    .eq('token_hash', await sha256Hex(token))
    .is('revoked_at', null)
    .maybeSingle()
  if (!tok) return json(401, { error: 'token inválido ou revogado' })

  let parsed
  try {
    parsed = parseWorkouts(await req.json())
  } catch (e) {
    return json(400, { error: e instanceof Error ? e.message : 'corpo inválido' })
  }

  const { data: habit } = await db
    .from('habits')
    .select('id')
    .eq('user_id', tok.user_id)
    .eq('kind', 'workout')
    .limit(1)
    .maybeSingle()
  if (!habit) return json(409, { error: 'abra o app e conclua o primeiro acesso antes' })

  await db.from('ingest_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', tok.id)

  if (parsed.rows.length === 0) return json(200, { inserted: 0, skipped: 0, invalid: parsed.invalid })

  const { data: inserted, error } = await db
    .from('entries')
    .upsert(
      parsed.rows.map((r) => ({ ...r, user_id: tok.user_id, habit_id: habit.id })),
      { onConflict: 'user_id,external_id', ignoreDuplicates: true },
    )
    .select('id')
  if (error) return json(500, { error: error.message })

  const n = inserted?.length ?? 0
  return json(200, { inserted: n, skipped: parsed.rows.length - n, invalid: parsed.invalid })
})
