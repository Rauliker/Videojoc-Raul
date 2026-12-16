-- Executa aquest SQL a Supabase > SQL Editor.
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  host_name text not null,
  status text not null default 'waiting' check (status in ('waiting','playing','finished')),
  state jsonb not null
);

alter table public.matches enable row level security;

-- Prototip de classe: permet llegir i crear partides sense SDK.
-- En producció, limita les escriptures i valida els moviments en una funció/servidor.
create policy "matches are readable" on public.matches for select using (true);
create policy "anyone can create matches" on public.matches for insert with check (true);
create policy "anyone can update matches" on public.matches for update using (true) with check (true);

alter publication supabase_realtime add table public.matches;
