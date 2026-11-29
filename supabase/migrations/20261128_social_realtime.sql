-- Cataloguito Social v2: actividad compartida, chats y publicación Realtime.
-- Ejecutar DESPUÉS de 20261128_social_friends.sql en Supabase SQL Editor.

create or replace function public.cataloguito_is_friend(other_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.user_a = auth.uid() and f.user_b = other_user)
        or (f.user_b = auth.uid() and f.user_a = other_user))
  );
$$;

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('completed','platinum','rating')),
  game_name text not null,
  rating numeric(3,1),
  created_at timestamptz not null default now()
);
create index if not exists activity_events_created_idx on public.activity_events(created_at desc);
create index if not exists activity_events_user_idx on public.activity_events(user_id, created_at desc);
alter table public.activity_events enable row level security;
grant select, insert on public.activity_events to authenticated;
drop policy if exists "Users can publish own game activity" on public.activity_events;
create policy "Users can publish own game activity" on public.activity_events
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Users and friends can read game activity" on public.activity_events;
create policy "Users and friends can read game activity" on public.activity_events
  for select to authenticated using (user_id = auth.uid() or public.cataloguito_is_friend(user_id));

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','group')),
  title text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id, conversation_id);
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_conversation_created_idx on public.chat_messages(conversation_id, created_at desc);

create or replace function public.cataloguito_is_conversation_member(target_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m
    where m.conversation_id = target_conversation and m.user_id = auth.uid());
$$;
create or replace function public.cataloguito_is_conversation_creator(target_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversations c where c.id = target_conversation and c.created_by = auth.uid());
$$;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.chat_messages enable row level security;
grant select, insert, update on public.conversations to authenticated;
grant select, insert, delete on public.conversation_members to authenticated;
grant select, insert on public.chat_messages to authenticated;

drop policy if exists "Members can read conversations" on public.conversations;
create policy "Members can read conversations" on public.conversations
  for select to authenticated using (created_by = auth.uid() or public.cataloguito_is_conversation_member(id));
drop policy if exists "Users can create conversations" on public.conversations;
create policy "Users can create conversations" on public.conversations
  for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "Creators can update group titles" on public.conversations;
drop policy if exists "Members can update conversation activity" on public.conversations;
create policy "Members can update conversation activity" on public.conversations
  for update to authenticated using (created_by = auth.uid() or public.cataloguito_is_conversation_member(id))
  with check (created_by = auth.uid() or public.cataloguito_is_conversation_member(id));

drop policy if exists "Members can view conversation participants" on public.conversation_members;
create policy "Members can view conversation participants" on public.conversation_members
  for select to authenticated using (user_id = auth.uid() or public.cataloguito_is_conversation_member(conversation_id));
drop policy if exists "Creators can add self and friends" on public.conversation_members;
create policy "Creators can add self and friends" on public.conversation_members
  for insert to authenticated with check (
    public.cataloguito_is_conversation_creator(conversation_id)
    and (user_id = auth.uid() or public.cataloguito_is_friend(user_id))
  );
drop policy if exists "Users can leave conversations" on public.conversation_members;
create policy "Users can leave conversations" on public.conversation_members
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "Members can read messages" on public.chat_messages;
create policy "Members can read messages" on public.chat_messages
  for select to authenticated using (public.cataloguito_is_conversation_member(conversation_id));
drop policy if exists "Members can send messages" on public.chat_messages;
create policy "Members can send messages" on public.chat_messages
  for insert to authenticated with check (sender_id = auth.uid() and public.cataloguito_is_conversation_member(conversation_id));

-- El estado conectado se calcula por Realtime Presence, no por un valor persistido.
update public.profiles set presence = 'offline', updated_at = now();

-- Habilita los cambios en tiempo real de las tablas sociales.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='profiles') then
    alter publication supabase_realtime add table public.profiles;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='friendships') then
    alter publication supabase_realtime add table public.friendships;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='activity_events') then
    alter publication supabase_realtime add table public.activity_events;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='conversations') then
    alter publication supabase_realtime add table public.conversations;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='conversation_members') then
    alter publication supabase_realtime add table public.conversation_members;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
