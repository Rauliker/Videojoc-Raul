-- Ejecuta este SQL en Supabase > SQL Editor.
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  host_name text not null,
  player1_id text,
  player2_id text,
  status text not null default 'waiting' check (status in ('waiting','playing','finished')),
  finished_at timestamptz,
  finish_reason text,
  left_player integer,
  state jsonb not null
);

alter table public.matches add column if not exists player1_id text;
alter table public.matches add column if not exists player2_id text;
alter table public.matches add column if not exists finished_at timestamptz;
alter table public.matches add column if not exists finish_reason text;
alter table public.matches add column if not exists left_player integer;

alter table public.matches enable row level security;

-- Prototipo de clase: permite leer y crear partidas sin el SDK.
-- En producción, limita las escrituras y valida los movimientos en una función o servidor.
create policy "matches are readable" on public.matches for select using (true);
create policy "anyone can create matches" on public.matches for insert with check (true);
create policy "anyone can update matches" on public.matches for update using (true) with check (true);

alter publication supabase_realtime add table public.matches;
