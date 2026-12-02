# Gestão de Metas 2027 — Design

**Data:** 2026-12-02
**Status:** aprovado em brainstorming, aguardando revisão do spec

## 1. Objetivo

Substituir o artefato "Meus hábitos" (Claude) por um app próprio, usado no iPhone, para acompanhar as metas pessoais de 2027:

- registrar treinos automaticamente a partir do Apple Watch (Apple Saúde);
- quebrar metas anuais em ciclos curtos (semana + fechamento mensal) para saber ao longo do ano se está no rumo;
- gamificação leve (sequências, conquistas, XP), inspirada no Life Reset;
- preservar o histórico de 2026 do artefato.

Fora de escopo nesta versão: novos hábitos além de Treino, Água e Leitura (mas o modelo deve permitir adicioná-los sem nova tabela), níveis de XP, diário de humor, mini ferramentas (Pomodoro, meditação), app nativo.

## 2. Arquitetura

```
 Apple Watch ──► Apple Saúde ──► Atalhos (automação "fim do treino" + diária 23h)
                                     │  POST + token pessoal
                                     ▼
                         Supabase Edge Function "ingest-workouts"
                                     │  valida token, ignora duplicados
                                     ▼
 iPhone (PWA na tela inicial) ◄──► Supabase Postgres
        ▲
  GitHub Pages (hospedagem estática)
```

### Componentes

1. **App (PWA)** — React + TypeScript + Vite, com manifest e service worker para instalação na tela inicial do iPhone. Visual derivado do artefato atual (Bricolage Grotesque + DM Sans, azul treino / turquesa água / laranja leitura, tema claro e escuro).
2. **Banco (Supabase Postgres)** — todas as tabelas com Row Level Security: cada linha tem `user_id` e só o dono lê/escreve.
3. **Autenticação** — Supabase Auth com **e-mail e senha**, confirmação de e-mail desligada e cadastros desativados após criar a conta do usuário. (Código OTP por e-mail exigiria SMTP próprio para editar o template; link mágico no iOS abre no Safari e não na PWA.) Sessão persistida.
4. **Edge Function `ingest-workouts`** — recebe `POST` com header `Authorization: Bearer <token pessoal>` e um array de treinos. Calcula o hash do token, encontra o `user_id` em `ingest_tokens`, e insere em `entries` com `ON CONFLICT (user_id, external_id) DO NOTHING`. Responde `{ inserted, skipped }`.
5. **Atalho do iPhone** — passo a passo documentado (não versionado como código). Busca no Saúde os treinos do dia (tipo, início, duração, kcal) e envia para a função. Disparado por duas automações: "Treino do Apple Watch termina" e diária às 23h.
6. **Importação de 2026** — tela em Ajustes que lê o JSON de backup do artefato (`habitos-backup-*.json`) e grava o histórico.
7. **Módulo de regras (`src/domain/`)** — funções puras, sem acesso a banco ou UI, que calculam metas, ciclos, sequências, XP e conquistas a partir de registros. Toda regra de negócio vive aqui.

## 3. Modelo de dados

| Tabela | Campos |
|---|---|
| `habits` | `id`, `user_id`, `kind` (`workout` \| `water` \| `reading`), `name`, `color`, `active`, `config jsonb` |
| `goals` | `id`, `user_id`, `habit_id`, `year`, `yearly_target`, `weekly_target` — único por (`habit_id`, `year`) |
| `entries` | `id`, `user_id`, `habit_id`, `date` (data local), `value numeric`, `source` (`watch` \| `manual` \| `import`), `external_id text` (único por `user_id`, nulo permitido), `meta jsonb` (`workout_type`, `start`, `duration_min`, `kcal`), `created_at` |
| `books` | `id`, `user_id`, `title`, `total_pages`, `initial_pages` (já lidas ao começar), `started_on`, `finished_on` (nulo = livro atual) |
| `seen_achievements` | `user_id`, `code`, `seen_at` — PK (`user_id`, `code`) |
| `ingest_tokens` | `id`, `user_id`, `token_hash`, `created_at`, `revoked_at`, `last_used_at` |

Notas:
- `external_id` de treinos do Watch = `"<início ISO>|<tipo>"`. Garante idempotência do Atalhos.
- `value`: treino = 1 por treino; água = ml do registro (vários registros por dia somam); leitura = páginas do registro.
- O "livro atual" é o único `books` com `finished_on` nulo. Páginas lidas do livro = `initial_pages` + soma das páginas de leitura com data ≥ `started_on`.
- Conquistas e sequências **não são armazenadas**: são recalculadas pelo módulo de regras. `seen_achievements` existe só para a celebração aparecer uma única vez.

## 4. Regras dos hábitos

### Treino
- Cada treino conta 1. Treinos do Watch com duração **< 10 minutos** são ignorados na contagem (limite em `habits.config.min_minutes`, padrão 10).
- Meta anual definida pelo usuário; meta semanal sugerida = `ceil(anual / 52)`, editável.
- **Treino duplo:** dia com ≥ 2 treinos válidos de **tipos diferentes**. Dois treinos do mesmo tipo contam 2 treinos, mas não são duplo. Treinos importados de 2026 (tipo "não informado") nunca formam treino duplo.
- Registro manual permitido (escolhendo o tipo).

### Água
- Registros em ml (+200 / +300 / +500 / desfazer −200). Total do dia = soma.
- Dia batido = total ≥ meta diária (`config.daily_ml`, padrão 2500).
- Meta semanal = número de dias batidos (padrão **5 de 7**).

### Leitura
- Registros de páginas por dia; livro atual e livros terminados como no artefato.
- Meta semanal em páginas (padrão 50, herdado de 2026).

### Ciclos
- **Semana:** segunda a domingo. Totais anuais e mensais somam registros pela data do registro. Para metas semanais, sequências e conquistas por semana, a semana pertence ao mês e ao ano da sua segunda-feira. Sequências são contínuas e não reiniciam na virada do ano.
- **Mês:** meta proporcional = `weekly_target × dias_do_mês / 7`, arredondada para o inteiro mais próximo. Fechamento exibido como `realizado/meta`.
- **Ano:** total realizado vs. meta anual, com marca de "ritmo ideal" = `meta_anual × dia_do_ano / dias_no_ano`.

## 5. Gamificação

### Sequências
- Por hábito: semanas consecutivas batendo a meta semanal. A semana em andamento não quebra a sequência; ela só quebra quando uma semana **fechada** fica abaixo da meta.
- **Sequência perfeita:** semanas em que todos os hábitos ativos bateram a meta.
- Mostrar sequência atual e recorde.

### XP (total do ano, sem níveis)
| Evento | XP |
|---|---|
| Treino válido | +10 |
| Treino duplo (por dia) | +15 |
| Dia com água batida | +5 |
| Cada 10 páginas lidas (no dia, arredondado para baixo) | +2 |
| Semana batida (por hábito) | +25 |

### Conquistas iniciais
| Código | Condição |
|---|---|
| `first_workout` | 1º treino do ano |
| `first_double` | 1º treino duplo |
| `double_5` | 5 treinos duplos no ano |
| `workouts_50` / `_100` / `_200` | total de treinos no ano |
| `perfect_month_workout` | todas as semanas do mês batidas (semanas com segunda-feira no mês) |
| `variety_3` | 3 tipos de treino diferentes na mesma semana |
| `water_7` | 7 dias seguidos batendo a água |
| `water_month` | todos os dias de um mês batendo a água |
| `book_1` / `book_5` / `book_12` | livros terminados no ano |
| `pages_1000` | 1.000 páginas no ano |
| `perfect_week` | 1 semana perfeita |
| `perfect_4` / `perfect_12` | sequência perfeita de 4 / 12 semanas |

Ao abrir o app, conquistas desbloqueadas e ausentes em `seen_achievements` geram uma celebração e são então gravadas.

## 6. Telas

1. **Hoje** — cartões dos 3 hábitos com ação rápida, treinos do dia vindos do Watch, progresso da semana atual.
2. **Detalhe do hábito** — semana / mês / ano, calendário mensal tocável, ajustes de metas.
3. **Conquistas** — vitrine (bloqueadas em cinza), sequências atuais e recordes, XP do ano.
4. **Ajustes** — metas, token do Atalhos (gerar / revogar / último treino recebido), importar 2026, exportar backup JSON, sair.

## 7. Importação de 2026

Entrada: JSON do artefato (`{ days, water, pages, book, books, goal, waterGoal, weekGoal, baseline }`).
- `days[data]=1` → 1 `entry` de treino, `source=import`, `meta.workout_type="não informado"`, `external_id="import|<data>"`.
- `water[data]=ml` → 1 `entry` de água com o total do dia, `external_id="import-water|<data>"`.
- `pages[data]=n` → 1 `entry` de leitura, `external_id="import-pages|<data>"`.
- `books[]` → `books` terminados; `book` (atual) → `books` com `finished_on` nulo.
- `baseline` é ignorado (dias anteriores ao artefato sem data).
- Metas de 2026 criadas em `goals` a partir de `goal`, `weekGoal`, `waterGoal`.
- Reimportar é seguro (idempotente pelos `external_id`).

## 8. Erros e resiliência

- **Offline:** registros manuais vão para uma fila local (IndexedDB/localStorage) e sincronizam ao reconectar. Indicador "Sincronizado ✓" / "N pendentes".
- **Atalho falhou:** a automação das 23h reenvia o dia; duplicados são ignorados. Ajustes mostram "último treino recebido".
- **Token comprometido:** revogar em Ajustes (`revoked_at`) e gerar outro. O token em texto puro é exibido só uma vez.
- **Erros da função:** 401 token inválido/revogado; 400 payload inválido; 200 com `{ inserted, skipped }`.

## 9. Testes

- **Unitários (Vitest) no módulo de regras:** metas derivadas, ciclos (semana cruzando meses e anos), sequências (semana em andamento, quebra, recorde), treino duplo (tipos iguais vs. diferentes, < 10 min, importados), XP, cada conquista.
- **Edge Function:** token inválido, token revogado, payload inválido, duplicados.
- **Importação:** fixture com o formato do backup de 2026.
- **Manual no iPhone:** instalar PWA, login por e-mail e senha, atalho real após um treino, offline → online.

## 10. Configuração necessária (usuário)

- Projeto Supabase (conta já existente).
- Repositório GitHub com GitHub Pages (conta já existente).
- Atalho montado no iPhone seguindo o guia, com URL da função e token pessoal.
