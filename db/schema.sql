-- ============================================================
-- DOJO — schema.sql — v1
-- Rodar 1x num banco limpo (Supabase > SQL Editor > New query)
-- Se precisar rodar de novo, apague as tabelas antes (me chama).
-- ============================================================

-- ---------- 1. TIPOS (enum = lista fechada de valores válidos) ----------

create type quest_type as enum ('normal', 'relampago', 'portal');
create type rarity as enum ('comum', 'incomum', 'raro', 'epico', 'lendario');
create type dungeon_difficulty as enum ('facil', 'medio', 'dificil');
create type run_status as enum ('formando', 'em_andamento', 'concluida', 'cancelada');
create type duel_status as enum ('pendente', 'aceito', 'concluido', 'recusado');
create type xp_source as enum ('quest', 'checkin', 'dungeon', 'boss', 'arena', 'achievement', 'admin');

-- ---------- 2. TABELAS ----------

-- Perfil do aluno (1 por conta; ligado ao login do Supabase)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  sigil_seed text not null,          -- seed do avatar DiceBear (= id do aluno)
  xp_total integer not null default 0,
  level integer not null default 1,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Livro-razão de XP: cada ganho vira uma linha (ranking diário/semanal soma por período)
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount > 0),
  source xp_source not null,
  source_id text,                    -- ex.: slug da quest, data do check-in
  created_at timestamptz not null default now()
);
create index xp_events_user_created_idx on public.xp_events (user_id, created_at);
create index xp_events_created_idx on public.xp_events (created_at);

-- Catálogo de quests (a "casca": o texto da lição e o quiz vivem nos JSON do repo)
create table public.quests (
  id bigint generated always as identity primary key,
  slug text not null unique,         -- mesmo id usado no arquivo JSON
  module text not null,
  title text not null,
  rarity rarity not null default 'comum',
  xp integer not null check (xp > 0),
  quest_type quest_type not null default 'normal',
  available_from timestamptz,        -- só para relampago/portal
  available_until timestamptz,       -- só para relampago/portal
  xp_multiplier numeric not null default 1,  -- relâmpago = 2
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Conclusões de quest (1 por aluno por quest)
create table public.quest_completions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_id bigint not null references public.quests(id) on delete cascade,
  score integer not null check (score >= 0),
  max_score integer not null check (max_score > 0),
  xp_earned integer not null,
  completed_at timestamptz not null default now(),
  unique (user_id, quest_id),
  check (score <= max_score)
);

-- Check-in diário da guilda (1 por aluno por dia; streak é calculado)
create table public.checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checkin_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

-- Quadro de aulas da guilda
create table public.class_schedule (
  id bigint generated always as identity primary key,
  weekday integer not null check (weekday between 0 and 6),  -- 0 = domingo
  starts_at time not null,
  ends_at time not null,
  title text not null
);

-- Catálogo de masmorras
create table public.dungeons (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  party_size integer not null check (party_size in (2, 3, 5)),
  difficulty dungeon_difficulty not null,
  xp integer not null check (xp > 0),
  roles jsonb not null,              -- ex.: ["Batedor", "Guardiao"]
  is_active boolean not null default true
);

-- Grupo formado para uma masmorra
create table public.dungeon_runs (
  id bigint generated always as identity primary key,
  dungeon_id bigint not null references public.dungeons(id) on delete cascade,
  status run_status not null default 'formando',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Quem está em qual papel dentro do grupo
create table public.dungeon_run_members (
  id bigint generated always as identity primary key,
  run_id bigint not null references public.dungeon_runs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null,
  delivered boolean not null default false,
  unique (run_id, user_id),
  unique (run_id, role)
);

-- Chefão da temporada
create table public.boss_seasons (
  id bigint generated always as identity primary key,
  title text not null,
  hp_total integer not null check (hp_total > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  xp_reward integer not null default 0,   -- prêmio por cabeça quando derrotado
  is_active boolean not null default true
);

-- Dano no chefão (cada entrega individual vira uma linha; HP restante = hp_total - soma)
create table public.boss_hits (
  id bigint generated always as identity primary key,
  season_id bigint not null references public.boss_seasons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  damage integer not null check (damage > 0),
  source text,
  created_at timestamptz not null default now()
);

-- Catálogo de insígnias
create table public.achievements (
  id bigint generated always as identity primary key,
  code text not null unique,
  title text not null,
  description text,
  icon text                          -- nome do ícone no sprite
);

-- Insígnias desbloqueadas
create table public.user_achievements (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id bigint not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

-- Duelos 1v1 (tabela pronta; a feature entra depois)
create table public.arena_duels (
  id bigint generated always as identity primary key,
  challenger_id uuid not null references public.profiles(id) on delete cascade,
  opponent_id uuid not null references public.profiles(id) on delete cascade,
  status duel_status not null default 'pendente',
  winner_id uuid references public.profiles(id),
  xp integer not null default 0,
  created_at timestamptz not null default now(),
  check (challenger_id <> opponent_id)
);

-- ---------- 3. FUNÇÕES E TRIGGERS ----------
-- (função = mini-programa que roda dentro do banco;
--  trigger = função disparada automaticamente por um evento numa tabela)

-- Curva de nível: nível n exige 100*(n-1)^2 XP  (0->1, 100->2, 400->3, 900->4...)
-- Curva chutada para começar — fácil de ajustar depois.
create or replace function public.level_for_xp(xp integer)
returns integer
language sql
immutable
as $$
  select greatest(1, floor(sqrt(xp / 100.0))::int + 1);
$$;

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, sigil_seed)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.id::text
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantém xp_total e level do perfil atualizados a cada ganho de XP
create or replace function public.apply_xp_event()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.profiles
     set xp_total = xp_total + new.amount,
         level    = public.level_for_xp(xp_total + new.amount)
   where id = new.user_id;
  return new;
end;
$$;

create trigger on_xp_event_insert
  after insert on public.xp_events
  for each row execute function public.apply_xp_event();

-- Sequência atual de check-ins (conta dias seguidos até hoje/ontem)
create or replace function public.current_streak(p_user uuid)
returns integer
language plpgsql
stable
as $$
declare
  v_streak integer := 0;
  v_day date := current_date;
begin
  if not exists (select 1 from public.checkins
                  where user_id = p_user and checkin_date = v_day) then
    v_day := v_day - 1;  -- ainda não fez hoje: conta a partir de ontem
  end if;
  loop
    exit when not exists (select 1 from public.checkins
                           where user_id = p_user and checkin_date = v_day);
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  end loop;
  return v_streak;
end;
$$;

-- Ajuda das policies: o usuário logado é admin?
-- (security definer evita o erro clássico de recursão de RLS no Supabase)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.profiles
                  where id = auth.uid() and is_admin);
$$;

-- ---------- 4. RPCs (funções que o site chama; XP nunca vem do navegador) ----------

-- Concluir quest: valida existência, janela de tempo e repetição; credita XP
create or replace function public.complete_quest(
  p_quest_slug text,
  p_score integer,
  p_max_score integer
)
returns json
language plpgsql
security definer set search_path = public
as $$
declare
  v_quest public.quests%rowtype;
  v_user uuid := auth.uid();
  v_xp integer;
begin
  if v_user is null then
    raise exception 'nao autenticado';
  end if;

  select * into v_quest
    from public.quests
   where slug = p_quest_slug and is_active;
  if not found then
    raise exception 'quest nao encontrada';
  end if;

  if v_quest.available_from is not null and now() < v_quest.available_from then
    raise exception 'quest ainda nao abriu';
  end if;
  if v_quest.available_until is not null and now() > v_quest.available_until then
    raise exception 'quest expirada';
  end if;

  if p_score < 0 or p_max_score <= 0 or p_score > p_max_score then
    raise exception 'nota invalida';
  end if;

  v_xp := round(v_quest.xp * v_quest.xp_multiplier)::int;

  insert into public.quest_completions (user_id, quest_id, score, max_score, xp_earned)
  values (v_user, v_quest.id, p_score, p_max_score, v_xp);

  insert into public.xp_events (user_id, amount, source, source_id)
  values (v_user, v_xp, 'quest', v_quest.slug);

  return json_build_object('xp_earned', v_xp);
exception
  when unique_violation then
    raise exception 'quest ja concluida';
end;
$$;

-- Check-in do dia: 1 por aluno; credita XP e devolve a sequência
create or replace function public.do_checkin()
returns json
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_xp integer := 10;   -- XP do check-in (valor inicial; ajustamos depois)
begin
  if v_user is null then
    raise exception 'nao autenticado';
  end if;

  insert into public.checkins (user_id) values (v_user);

  insert into public.xp_events (user_id, amount, source, source_id)
  values (v_user, v_xp, 'checkin', current_date::text);

  return json_build_object('xp_earned', v_xp,
                           'streak', public.current_streak(v_user));
exception
  when unique_violation then
    raise exception 'check-in de hoje ja foi feito';
end;
$$;

-- Trocar o próprio nome de exibição
create or replace function public.update_my_name(p_name text)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'nao autenticado';
  end if;
  if length(trim(p_name)) < 2 then
    raise exception 'nome muito curto';
  end if;
  update public.profiles set name = trim(p_name) where id = auth.uid();
end;
$$;

-- ---------- 5. RLS (Row Level Security) ----------
-- Regras no banco que dizem quem pode ler/escrever cada linha.
-- Sem policy = ninguém escreve. Escrita de XP/quests/check-in só pelas RPCs acima.

alter table public.profiles            enable row level security;
alter table public.xp_events           enable row level security;
alter table public.quests              enable row level security;
alter table public.quest_completions   enable row level security;
alter table public.checkins            enable row level security;
alter table public.class_schedule      enable row level security;
alter table public.dungeons            enable row level security;
alter table public.dungeon_runs        enable row level security;
alter table public.dungeon_run_members enable row level security;
alter table public.boss_seasons        enable row level security;
alter table public.boss_hits           enable row level security;
alter table public.achievements        enable row level security;
alter table public.user_achievements   enable row level security;
alter table public.arena_duels         enable row level security;

-- Leitura: turma de 9, todo mundo logado vê tudo (ranking, guilda, progresso)
create policy "read_profiles"      on public.profiles            for select to authenticated using (true);
create policy "read_xp"            on public.xp_events           for select to authenticated using (true);
create policy "read_completions"   on public.quest_completions   for select to authenticated using (true);
create policy "read_checkins"      on public.checkins            for select to authenticated using (true);
create policy "read_schedule"      on public.class_schedule      for select to authenticated using (true);
create policy "read_runs"          on public.dungeon_runs        for select to authenticated using (true);
create policy "read_run_members"   on public.dungeon_run_members for select to authenticated using (true);
create policy "read_boss_seasons"  on public.boss_seasons        for select to authenticated using (true);
create policy "read_boss_hits"     on public.boss_hits           for select to authenticated using (true);
create policy "read_achievements"  on public.achievements        for select to authenticated using (true);
create policy "read_user_achiev"   on public.user_achievements   for select to authenticated using (true);
create policy "read_duels"         on public.arena_duels         for select to authenticated using (true);

-- Quests e masmorras: aluno só vê as ativas (e quest temporária só depois de abrir — sem spoiler)
create policy "read_quests" on public.quests for select to authenticated
  using ((is_active and (available_from is null or available_from <= now()))
         or public.is_admin());
create policy "read_dungeons" on public.dungeons for select to authenticated
  using (is_active or public.is_admin());

-- Escrita de conteúdo/config: só admin (você), direto pelo painel ou pelo site
create policy "admin_quests"    on public.quests        for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin_dungeons"  on public.dungeons      for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin_schedule"  on public.class_schedule for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin_boss"      on public.boss_seasons  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin_achiev"    on public.achievements  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Masmorra/chefão/arena/insígnias: escrita entra junto com cada feature (via RPC).
-- fim
