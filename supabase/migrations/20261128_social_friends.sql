-- Cataloguito: perfiles públicos mínimos, solicitudes, amistades y acceso de amigos a catálogos.
-- Ejecutar una sola vez en Supabase > SQL Editor.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  avatar_url text,
  presence text not null default 'online' check (presence in ('online', 'offline', 'dnd')),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  blocked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_distinct_users check (user_a <> user_b),
  constraint friendships_canonical_pair check (user_a < user_b),
  constraint friendships_requester_in_pair check (requester_id = user_a or requester_id = user_b),
  constraint friendships_block_consistency check ((status = 'blocked' and blocked_by is not null and blocked_by in (user_a, user_b)) or (status <> 'blocked' and blocked_by is null))
);

create unique index if not exists friendships_unique_pair on public.friendships(user_a, user_b);
create index if not exists friendships_user_a_idx on public.friendships(user_a, status);
create index if not exists friendships_user_b_idx on public.friendships(user_b, status);

-- Mantiene el perfil sincronizado con username y avatar del usuario autenticado.
create or replace function public.sync_cataloguito_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  next_username text;
begin
  next_username := nullif(trim(new.raw_user_meta_data ->> 'username'), '');
  if next_username is null then
    next_username := 'user_' || left(replace(new.id::text, '-', ''), 12);
  end if;

  insert into public.profiles (user_id, username, avatar_url, updated_at)
  values (new.id, next_username, nullif(new.raw_user_meta_data ->> 'avatar_url', ''), now())
  on conflict (user_id) do update set
    username = excluded.username,
    avatar_url = excluded.avatar_url,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_cataloguito_profile on auth.users;
create trigger on_auth_user_cataloguito_profile
after insert or update of raw_user_meta_data on auth.users
for each row execute procedure public.sync_cataloguito_profile();

-- Backfill para cuentas que ya existían antes de activar Social.
insert into public.profiles (user_id, username, avatar_url)
select
  id,
  coalesce(nullif(trim(raw_user_meta_data ->> 'username'), ''), 'user_' || left(replace(id::text, '-', ''), 12)),
  nullif(raw_user_meta_data ->> 'avatar_url', '')
from auth.users
on conflict (user_id) do update set
  username = excluded.username,
  avatar_url = excluded.avatar_url,
  updated_at = now();

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.friendships to authenticated;

drop policy if exists "Authenticated users can view public profiles" on public.profiles;
create policy "Authenticated users can view public profiles"
on public.profiles for select to authenticated using (true);

drop policy if exists "Users can update their own public profile" on public.profiles;
create policy "Users can update their own public profile"
on public.profiles for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can view their own friendship rows" on public.friendships;
create policy "Users can view their own friendship rows"
on public.friendships for select to authenticated
using (auth.uid() = user_a or auth.uid() = user_b);

drop policy if exists "Users can send friend requests" on public.friendships;
create policy "Users can send friend requests"
on public.friendships for insert to authenticated
with check (
  requester_id = auth.uid()
  and status = 'pending'
  and blocked_by is null
);

drop policy if exists "Recipients can accept and participants can block" on public.friendships;
create policy "Recipients can accept and participants can block"
on public.friendships for update to authenticated
using (
  (auth.uid() = user_a or auth.uid() = user_b)
  and status in ('pending', 'accepted')
)
with check (
  (auth.uid() = user_a or auth.uid() = user_b)
  and (
    (status = 'accepted' and requester_id <> auth.uid() and blocked_by is null)
    or (status = 'blocked' and blocked_by = auth.uid())
  )
);

drop policy if exists "Participants can remove or reject relationships" on public.friendships;
create policy "Participants can remove or reject relationships"
on public.friendships for delete to authenticated
using (auth.uid() = user_a or auth.uid() = user_b);

-- Mantiene privada la colección salvo para el propietario y sus amistades aceptadas.
drop policy if exists "Friends can view accepted users catalogs" on public.user_catalogs;
create policy "Friends can view accepted users catalogs"
on public.user_catalogs for select to authenticated
using (
  exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and (
        (f.user_a = auth.uid() and f.user_b = user_catalogs.user_id)
        or (f.user_b = auth.uid() and f.user_a = user_catalogs.user_id)
      )
  )
);
