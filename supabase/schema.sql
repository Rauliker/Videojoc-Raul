-- Ejecuta este SQL en Supabase > SQL Editor.
create table if not exists public.matches (
    id uuid primary key default gen_random_uuid (),
    created_at timestamptz not null default now(),
    host_name text not null,
    match_name text not null default 'Partida',
    visibility text not null default 'public' check (
        visibility in ('public', 'private')
    ),
    player1_id text,
    player2_id text,
    status text not null default 'waiting' check (
        status in (
            'waiting',
            'playing',
            'finished'
        )
    ),
    finished_at timestamptz,
    finish_reason text,
    left_player integer,
    state jsonb not null
);

alter table public.matches add column if not exists player1_id text;

alter table public.matches add column if not exists player2_id text;

alter table public.matches
add column if not exists match_name text not null default 'Partida';

alter table public.matches
add column if not exists visibility text not null default 'public' check (
    visibility in ('public', 'private')
);

alter table public.matches
add column if not exists finished_at timestamptz;

alter table public.matches
add column if not exists finish_reason text;

alter table public.matches
add column if not exists left_player integer;

-- El código privado se guarda por separado para que no aparezca en eventos Realtime.
create table if not exists public.private_room_codes (
    match_id uuid primary key references public.matches (id) on delete cascade,
    room_code text not null unique
);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'private_room_codes' and column_name = 'code_hash'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'private_room_codes' and column_name = 'room_code'
  ) then
    alter table public.private_room_codes rename column code_hash to room_code;
  end if;
end;
$$;

alter table public.private_room_codes
add column if not exists room_code text;

alter table public.private_room_codes
alter column room_code
set
    not null;

alter table public.private_room_codes
drop constraint if exists private_room_codes_code_hash_check;

alter table public.private_room_codes
drop constraint if exists private_room_codes_room_code_check;

alter table public.private_room_codes
add constraint private_room_codes_room_code_check check (length(room_code) in (12, 64));

alter table public.private_room_codes enable row level security;

revoke all on public.private_room_codes from anon, authenticated;

-- Crea la sala privada y su código en una sola operación.
drop function if exists public.create_private_match (text, text, text, jsonb, text);

create function public.create_private_match(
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
  if p_room_code is null or p_room_code !~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$'
     or p_match_name is null or length(trim(p_match_name)) = 0 then
    raise exception 'Los datos de la sala privada no son válidos.';
  end if;
  insert into public.matches(host_name, match_name, visibility, player1_id, status, state)
  values (p_host_name, p_match_name, 'private', p_player1_id, 'waiting', p_state)
  returning id into created_match_id;
  insert into public.private_room_codes(match_id, room_code)
  values (created_match_id, p_room_code);
  return created_match_id;
end;
$$;

-- Recupera una sala por su UUID, que solo reciben sus participantes.
drop function if exists public.fetch_match_by_id (uuid);

drop function if exists public.fetch_match_by_id (uuid, text);

create function public.fetch_match_by_id(p_match_id uuid, p_room_code text default null)
returns setof public.matches
language sql
security definer
set search_path = public, pg_temp
as $$
  select m.*
  from public.matches m
  where m.id = p_match_id
    and (m.visibility = 'public' or exists (
      select 1 from public.private_room_codes c
      where c.match_id = m.id and c.room_code = p_room_code
    ));
$$;

-- Permite localizar una sala privada mediante su código de acceso.
drop function if exists public.find_private_match (text);

create function public.find_private_match(p_room_code text)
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

-- Reclama una sala privada de forma atómica solo si sigue esperando rival.
drop function if exists public.claim_private_match (uuid, jsonb, text);

drop function if exists public.claim_private_match (uuid, jsonb, text, text);

create function public.claim_private_match(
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
      select 1 from public.private_room_codes c
      where c.match_id = p_match_id and c.room_code = p_room_code
    );
  get diagnostics updated_count = row_count;
  return updated_count > 0;
end;
$$;

-- Actualiza el estado de una partida y aplica una única celda al JSONB del tablero.
drop function if exists public.update_match_state (uuid, jsonb, integer, jsonb);

create function public.update_match_state(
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
  current_board jsonb;
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' or p_state ? 'board' then
    raise exception 'El estado de partida debe omitir el tablero.';
  end if;
  if (p_cell_id is null and p_cell is not null)
     or (p_cell_id is not null and (
       p_cell_id < 0
       or p_cell is null
       or jsonb_typeof(p_cell) <> 'object'
       or p_cell->>'id' <> p_cell_id::text
       or p_cell->>'owner' not in ('1', '2')
     )) then
    raise exception 'La casilla modificada no es válida.';
  end if;

  select state->'board' into current_board
  from public.matches
  where id = p_match_id and status = 'playing'
  for update;
  if not found then return false; end if;
  if current_board is null or jsonb_typeof(current_board) <> 'array' then
    raise exception 'La partida no tiene un tablero válido.';
  end if;

  if p_cell_id is not null then
    if p_cell_id >= jsonb_array_length(current_board) then
      raise exception 'La casilla modificada no existe en el tablero.';
    end if;
    current_board := jsonb_set(current_board, array[p_cell_id::text], p_cell, false);
  end if;

  update public.matches
  set state = (p_state - 'board') || jsonb_build_object('board', current_board)
  where id = p_match_id and status = 'playing';
  return found;
end;
$$;

revoke all on function public.create_private_match (text, text, text, jsonb, text)
from public;

revoke all on function public.fetch_match_by_id (uuid, text)
from public;

revoke all on function public.find_private_match (text) from public;

revoke all on function public.claim_private_match (uuid, jsonb, text, text)
from public;

revoke all on function public.update_match_state (uuid, jsonb, integer, jsonb)
from public;

grant
execute on function public.create_private_match (text, text, text, jsonb, text) to anon,
authenticated;

grant
execute on function public.fetch_match_by_id (uuid, text) to anon,
authenticated;

grant
execute on function public.find_private_match (text) to anon,
authenticated;

grant
execute on function public.claim_private_match (uuid, jsonb, text, text) to anon,
authenticated;

grant
execute on function public.update_match_state (uuid, jsonb, integer, jsonb) to anon,
authenticated;

alter table public.matches enable row level security;

-- Prototipo de clase: permite leer y crear partidas sin el SDK.
-- En producción, limita las escrituras y valida los movimientos en una función o servidor.
drop policy if exists "matches are readable" on public.matches;

drop policy if exists "matches are publicly readable" on public.matches;

drop policy if exists "anyone can create matches" on public.matches;

drop policy if exists "anyone can update matches" on public.matches;

create policy "matches are publicly readable" on public.matches for
select using (visibility = 'public');

create policy "anyone can create matches" on public.matches for
insert
with
    check (true);

create policy "anyone can update matches" on public.matches for
update using (true)
with
    check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'matches'
  ) then
    alter publication supabase_realtime add table public.matches;

end if;

end;

$$;

notify pgrst, 'reload schema';