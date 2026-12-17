create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  host_name text not null,
  match_name text not null default 'Partida',
  visibility text not null default 'public',
  player1_id text,
  player2_id text,
  status text not null default 'waiting',
  finished_at timestamptz,
  finish_reason text,
  left_player integer,
  state jsonb not null,
  constraint matches_visibility_check check (visibility in ('public', 'private')),
  constraint matches_status_check check (status in ('waiting', 'playing', 'finished'))
);

create table if not exists public.private_room_codes (
  match_id uuid primary key references public.matches(id) on delete cascade,
  room_code text not null unique,
  constraint private_room_codes_room_code_check check (
    room_code ~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$'
  )
);

alter table public.matches enable row level security;
alter table public.private_room_codes enable row level security;

revoke all on public.private_room_codes from anon, authenticated;

drop policy if exists "matches are publicly readable" on public.matches;
drop policy if exists "anyone can create matches" on public.matches;
drop policy if exists "anyone can update matches" on public.matches;

create policy "matches are publicly readable"
on public.matches
for select
using (visibility = 'public');

create policy "anyone can create matches"
on public.matches
for insert
with check (true);

create policy "anyone can update matches"
on public.matches
for update
using (true)
with check (true);

create or replace function public.create_private_match(
  p_host_name text,
  p_match_name text,
  p_player1_id text,
  p_state jsonb,
  p_room_code text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  created_match_id uuid;
begin
  if p_room_code is null
     or p_room_code !~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$'
     or p_match_name is null
     or length(trim(p_match_name)) = 0
  then
    raise exception 'Invalid private match';
  end if;
  insert into public.matches(host_name, match_name, visibility, player1_id, status, state)
  values (p_host_name, p_match_name, 'private', p_player1_id, 'waiting', p_state)
  returning id into created_match_id;
  insert into public.private_room_codes(match_id, room_code)
  values (created_match_id, p_room_code);
  return created_match_id;
end;
$$;

create or replace function public.fetch_match_by_id(
  p_match_id uuid,
  p_room_code text default null
)
returns setof public.matches
language sql
security definer
set search_path = public, pg_temp
as $$
  select m.*
  from public.matches m
  where m.id = p_match_id
    and (
      m.visibility = 'public'
      or exists (
        select 1
        from public.private_room_codes c
        where c.match_id = m.id
          and c.room_code = p_room_code
      )
    );
$$;

create or replace function public.find_private_match(p_room_code text)
returns setof public.matches
language sql
security definer
set search_path = public, pg_temp
as $$
  select m.*
  from public.matches m
  join public.private_room_codes c on c.match_id = m.id
  where c.room_code = p_room_code
    and m.visibility = 'private'
    and m.status = 'waiting'
  limit 1;
$$;

create or replace function public.claim_private_match(
  p_match_id uuid,
  p_state jsonb,
  p_player2_id text,
  p_room_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  updated_count integer;
begin
  update public.matches
  set status = 'playing', state = p_state, player2_id = p_player2_id
  where id = p_match_id
    and visibility = 'private'
    and status = 'waiting'
    and exists (
      select 1
      from public.private_room_codes c
      where c.match_id = p_match_id
        and c.room_code = p_room_code
    );
  get diagnostics updated_count = row_count;
  return updated_count > 0;
end;
$$;

create or replace function public.update_match_state(
  p_match_id uuid,
  p_state jsonb,
  p_cell_id integer default null,
  p_cell jsonb default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_state jsonb;
  current_board jsonb;
  current_version integer;
  incoming_version integer;
begin
  if p_state is null
     or jsonb_typeof(p_state) <> 'object'
     or p_state ? 'board'
     or jsonb_typeof(p_state->'version') <> 'number'
     or p_state->>'version' !~ '^[0-9]+$'
  then
    raise exception 'Invalid match state';
  end if;
  incoming_version := (p_state->>'version')::integer;
  if (p_cell_id is null and p_cell is not null)
     or (p_cell_id is not null and (
       p_cell_id < 0
       or p_cell is null
       or jsonb_typeof(p_cell) <> 'object'
       or p_cell->>'id' <> p_cell_id::text
       or p_cell->>'owner' not in ('1', '2')
     ))
  then
    raise exception 'Invalid match cell';
  end if;

  select state
  into current_state
  from public.matches
  where id = p_match_id
    and status = 'playing'
  for update;

  if not found then
    return false;
  end if;
  current_board := current_state->'board';
  if current_board is null or jsonb_typeof(current_board) <> 'array' then
    raise exception 'Invalid board';
  end if;

  if jsonb_typeof(current_state->'version') <> 'number'
     or current_state->>'version' !~ '^[0-9]+$'
  then
    raise exception 'Invalid board version';
  end if;
  current_version := (current_state->>'version')::integer;
  if incoming_version <> current_version + 1 then
    return false;
  end if;

  if p_cell_id is not null then
    if p_cell_id >= jsonb_array_length(current_board) then
      raise exception 'Invalid board index';
    end if;
    if coalesce(current_board->p_cell_id->>'owner', '0') <> '0' then
      return false;
    end if;
    current_board := jsonb_set(
      current_board,
      array[p_cell_id::text],
      p_cell,
      false
    );
  end if;

  update public.matches
  set state = (p_state - 'board') || jsonb_build_object('board', current_board)
  where id = p_match_id
    and status = 'playing';

  return found;
end;
$$;

revoke all on function public.create_private_match(text, text, text, jsonb, text) from public;
revoke all on function public.fetch_match_by_id(uuid, text) from public;
revoke all on function public.find_private_match(text) from public;
revoke all on function public.claim_private_match(uuid, jsonb, text, text) from public;
revoke all on function public.update_match_state(uuid, jsonb, integer, jsonb) from public;

grant execute on function public.create_private_match(text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.fetch_match_by_id(uuid, text) to anon, authenticated;
grant execute on function public.find_private_match(text) to anon, authenticated;
grant execute on function public.claim_private_match(uuid, jsonb, text, text) to anon, authenticated;
grant execute on function public.update_match_state(uuid, jsonb, integer, jsonb) to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'matches'
  ) then
    alter publication supabase_realtime add table public.matches;
  end if;
end;
$$;

notify pgrst, 'reload schema';
