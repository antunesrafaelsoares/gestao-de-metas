-- Gestão de Metas 2027: esquema inicial (spec §3)
-- Toda tabela tem user_id e RLS: cada usuário só enxerga as próprias linhas.

create type public.habit_kind as enum ('workout', 'water', 'reading');
create type public.entry_source as enum ('watch', 'manual', 'import');

-- Hábitos ---------------------------------------------------------------
create table public.habits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       public.habit_kind not null,
  name       text not null,
  color      text not null,
  active     boolean not null default true,
  config     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  -- permite chaves estrangeiras compostas (habit_id, user_id) nas tabelas filhas
  unique (id, user_id)
);

-- Metas por ano ---------------------------------------------------------
create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id      uuid not null,
  year          int  not null check (year between 2020 and 2100),
  yearly_target numeric check (yearly_target > 0),
  weekly_target numeric not null check (weekly_target > 0),
  unique (habit_id, year),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

-- Registros -------------------------------------------------------------
create table public.entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id    uuid not null,
  date        date not null,
  value       numeric not null,
  source      public.entry_source not null default 'manual',
  external_id text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  -- idempotência: Atalhos e importação podem reenviar sem duplicar
  unique (user_id, external_id),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index entries_user_date_idx on public.entries (user_id, date);
create index entries_habit_date_idx on public.entries (habit_id, date);

-- Livros ----------------------------------------------------------------
create table public.books (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (length(trim(title)) > 0),
  total_pages   int  not null check (total_pages > 0),
  initial_pages int  not null default 0 check (initial_pages >= 0),
  started_on    date not null default current_date,
  finished_on   date,
  check (finished_on is null or finished_on >= started_on)
);
-- no máximo um livro atual (não terminado) por usuário
create unique index books_one_current_idx on public.books (user_id) where finished_on is null;

-- Conquistas já celebradas ---------------------------------------------
create table public.seen_achievements (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code    text not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- Tokens do Atalhos (só o hash é guardado) ------------------------------
create table public.ingest_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token_hash   text not null unique,
  created_at   timestamptz not null default now(),
  revoked_at   timestamptz,
  last_used_at timestamptz
);

-- RLS -------------------------------------------------------------------
alter table public.habits            enable row level security;
alter table public.goals             enable row level security;
alter table public.entries           enable row level security;
alter table public.books             enable row level security;
alter table public.seen_achievements enable row level security;
alter table public.ingest_tokens     enable row level security;

create policy "dono" on public.habits            for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.goals             for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.entries           for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.books             for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.seen_achievements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.ingest_tokens     for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Anônimos não tocam em nada; tokens: o app só pode criar, ler e revogar.
revoke all on public.habits, public.goals, public.entries, public.books,
  public.seen_achievements, public.ingest_tokens from anon;
revoke update on public.ingest_tokens from authenticated;
grant update (revoked_at) on public.ingest_tokens to authenticated;

-- Primeiro acesso: cria os 3 hábitos e as metas do ano ------------------
create function public.bootstrap_user(p_year int, p_workout_yearly int)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_workout uuid;
  v_water uuid;
  v_reading uuid;
begin
  if v_user is null then
    raise exception 'não autenticado';
  end if;
  if p_workout_yearly is null or p_workout_yearly < 1 then
    raise exception 'meta anual de treinos inválida';
  end if;
  if exists (select 1 from public.habits where user_id = v_user) then
    return; -- já inicializado
  end if;

  insert into public.habits (user_id, kind, name, color, config)
    values (v_user, 'workout', 'Treino', 'train', '{"min_minutes": 10}')
    returning id into v_workout;
  insert into public.habits (user_id, kind, name, color, config)
    values (v_user, 'water', 'Água', 'water', '{"daily_ml": 2500}')
    returning id into v_water;
  insert into public.habits (user_id, kind, name, color, config)
    values (v_user, 'reading', 'Leitura', 'read', '{}')
    returning id into v_reading;

  insert into public.goals (user_id, habit_id, year, yearly_target, weekly_target) values
    (v_user, v_workout, p_year, p_workout_yearly, ceil(p_workout_yearly / 52.0)),
    (v_user, v_water,   p_year, null, 5),
    (v_user, v_reading, p_year, null, 50);
end;
$$;

revoke execute on function public.bootstrap_user(int, int) from public, anon;
grant execute on function public.bootstrap_user(int, int) to authenticated;
