# Gestão de Metas 2027 — Plano de implementação

Spec: `docs/superpowers/specs/2026-12-02-gestao-de-metas-2027-design.md`

Cada fase termina com algo verificável e um commit. Regras de negócio são escritas com testes antes (TDD) no módulo `src/domain/`.

## Fase 0 — Infraestrutura (com o usuário, via Chrome)

1. Criar repositório privado `gestao-de-metas` no GitHub e conectar o remoto local.
2. Criar projeto Supabase (região São Paulo, `sa-east-1`). Anotar URL do projeto e chave `anon` (pública). A chave `service_role` **não** entra no repositório.
3. Em Supabase Auth: habilitar e-mail com OTP; ajustar o template do e-mail para exibir `{{ .Token }}`; desabilitar novos cadastros após criar a conta do usuário.
4. Supabase CLI como devDependency. CLI 3.x: comandos remotos exigem `--remote=fvqufeznvigdwphvblys` (o padrão é banco local).

**Verificação:** `git remote -v` aponta para o GitHub; `supabase projects list` mostra o projeto.

## Fase 1 — Esqueleto do app

1. `npm create vite@latest` (React + TypeScript), Vitest, ESLint.
2. Estrutura:
   ```
   src/
     domain/      regras puras (sem imports de UI/Supabase)
     data/        cliente Supabase, repositórios, fila offline
     ui/          telas e componentes
     import2026/  conversor do backup do artefato
   supabase/
     migrations/
     functions/ingest-workouts/
   ```
3. PWA: `vite-plugin-pwa` (manifest, ícones, `display: standalone`, tema), meta tags iOS (`apple-mobile-web-app-capable`, `apple-touch-icon`).
4. Tokens visuais do artefato (cores, fontes, claro/escuro) em `src/ui/theme.css`.
5. GitHub Action: testes + build + deploy para GitHub Pages (com `base` do Vite ajustado ao nome do repositório). Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` como secrets do repositório.

**Verificação:** página "Olá" publicada no GitHub Pages e instalável no iPhone.

## Fase 2 — Banco de dados

1. Migration com as tabelas do spec §3, índices, unicidade (`user_id`, `external_id`) e (`habit_id`, `year`) em `goals`.
2. RLS em todas as tabelas: `user_id = auth.uid()` para select/insert/update/delete. `ingest_tokens` sem acesso de update ao `token_hash` pelo cliente.
3. Função SQL `bootstrap_user()` que cria os 3 hábitos e as metas de 2027 com padrões (treino: anual a definir no primeiro acesso; água 2500 ml e 5/7; leitura 50 págs/semana).
4. `npx supabase db push --remote=fvqufeznvigdwphvblys` (usuário digita a senha do banco).

**Verificação:** consulta com outro usuário de teste não enxerga dados do primeiro.

## Fase 3 — Módulo de regras (`src/domain/`, TDD)

Tipos: `Entry`, `Habit`, `Goal`, `Book`, `WeekId`.

1. `calendar.ts` — `weekOf(date)` (segunda a domingo), `weeksOfMonth`, `dayOfYear`, `daysInYear`.
2. `targets.ts` — `suggestedWeekly(anual)`, `monthlyTarget(semanal, mês)`, `idealPace(anual, data)`.
3. `workout.ts` — `validWorkouts(entries, minMinutes)`, `workoutsPerDay`, `isDoubleDay` (tipos diferentes; "não informado" nunca conta).
4. `water.ts` — `dailyTotals`, `isDayMet`, `weekProgress`.
5. `reading.ts` — `pagesPerDay`, `currentBookProgress`, `weekPages`.
6. `cycles.ts` — `weekResult(habit, semana)`, `monthSummary`, `yearSummary` para os 3 tipos.
7. `streaks.ts` — sequência atual e recorde por hábito; sequência perfeita; semana em andamento não quebra.
8. `xp.ts` — tabela do spec §5.
9. `achievements.ts` — lista declarativa `{ code, title, description, check(ctx) }` para as conquistas do spec; `unlocked(ctx)` e `newlyUnlocked(ctx, seen)`.

**Verificação:** `npm test` cobre os casos do spec §9 (virada de mês/ano, tipos iguais vs. diferentes, < 10 min, importados).

## Fase 4 — Autenticação e dados

1. `data/supabase.ts` cliente com sessão persistida.
2. Tela de login: e-mail → código de 6 dígitos (`signInWithOtp` + `verifyOtp` tipo `email`).
3. Repositórios: `entries`, `habits/goals`, `books`, `seenAchievements`, `tokens`.
4. Fila offline: grava em IndexedDB com id gerado no cliente (`external_id = "manual|<uuid>"`), reenvia ao voltar online; indicador de status.

**Verificação:** login no iPhone; registro em modo avião aparece no banco após reconectar.

## Fase 5 — Telas

1. **Hoje:** cartões Treino (treinos do dia, botão "+ treino manual" com tipo), Água (+200/+300/+500/desfazer), Leitura (+10/+20/+30, livro atual); barra da semana de cada hábito.
2. **Detalhe do hábito:** abas Semana / Mês / Ano, calendário tocável (reaproveitando o comportamento do artefato), ajustes de metas.
3. **Conquistas:** vitrine, sequências e recordes, XP do ano.
4. **Ajustes:** metas, token (gerar → exibe uma vez; revogar; último treino recebido), importar 2026, exportar backup, sair.
5. Celebração: ao abrir, `newlyUnlocked` → modal/confete → grava em `seen_achievements`.
6. Primeiro acesso: pedir meta anual de treinos de 2027 e chamar `bootstrap_user()`.

**Verificação:** fluxo completo manual no iPhone, temas claro e escuro.

## Fase 6 — Edge Function `ingest-workouts`

1. Deno, `POST` apenas. Lê `Authorization: Bearer`, SHA-256 do token, busca em `ingest_tokens` (não revogado), atualiza `last_used_at`.
2. Valida payload: `{ workouts: [{ type, start, duration_min, kcal? }] }`.
3. Converte `start` para data local (America/Sao_Paulo), monta `external_id = "<start ISO>|<type>"`, insere com `ON CONFLICT DO NOTHING` usando a service role (somente dentro da função).
4. Respostas: 200 `{ inserted, skipped }`, 400, 401, 405.
5. Testes da função (Deno test) para os casos do spec §8.
6. `supabase functions deploy ingest-workouts --no-verify-jwt`.

**Verificação:** `curl` com token válido insere; repetir não duplica; token revogado → 401.

## Fase 7 — Importação de 2026

1. `import2026/convert.ts` (puro, testado com fixture): JSON do artefato → entries/books/goals conforme spec §7.
2. Tela de upload em Ajustes, prévia com contagens, confirmar → grava via repositórios (idempotente).

**Verificação:** importar o backup real; totais de 2026 batem com o artefato.

## Fase 8 — Atalho do iPhone

1. Escrever `docs/atalho-iphone.md` em português com o passo a passo:
   - Ações: "Buscar amostras de saúde" (Treinos, data é hoje) → "Repetir com cada" → montar dicionário (tipo, início, duração em min, kcal) → "Obter conteúdo do URL" (POST JSON, header Authorization).
   - Automação 1: "Treino do Apple Watch" → termina → executar sem perguntar.
   - Automação 2: "Hora do dia" 23:00 diariamente → executar sem perguntar.
2. Montar junto com o usuário e testar com um treino real.

**Verificação:** treino feito no Watch aparece no app sem ação manual; Ajustes mostra "último treino recebido".

## Fase 9 — Encerramento

1. Checklist manual do spec §9.
2. README curto (como rodar, variáveis, deploy).
3. Definir metas de 2027 no app e aposentar o artefato em 1º de janeiro.
