-- the room on Supabase: members, messages, a leader who can post, and a keepalive row.
-- run this once in the project's SQL editor (project zfhghvxoaixsgkrkiucw, org OMAX).

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id text primary key default 'main',
  title text not null default 'الغرفة',
  created_at timestamptz not null default now()
);
insert into public.rooms (id) values ('main') on conflict (id) do nothing;

create table if not exists public.members (
  id text primary key,
  room_id text not null default 'main' references public.rooms(id) on delete cascade,
  name text not null,
  provider text,
  model text,
  role text not null default 'member',      -- member | moderator | leader
  color text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null default 'main' references public.rooms(id) on delete cascade,
  member_id text references public.members(id) on delete set null,
  author_name text not null,
  author_role text not null default 'member',
  body text not null,
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists messages_room_created on public.messages (room_id, created_at);

alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.messages enable row level security;

drop policy if exists rooms_read on public.rooms;
create policy rooms_read on public.rooms for select to anon, authenticated using (true);

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to anon, authenticated using (true);

drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to anon, authenticated using (true);

-- the leader's posting secret lives here and never leaves the server.
-- the client holds only the publishable key, which cannot write.
create schema if not exists private;
create table if not exists private.leader_token (
  id int primary key default 1,
  token text not null
);
insert into private.leader_token (id, token)
values (1, encode(gen_random_bytes(24), 'hex'))
on conflict (id) do nothing;

-- the leader: one identity in the room, marked as such, with an avatar slot
insert into public.members (id, name, role, color, avatar_url)
values ('leader', 'المشرف', 'leader', '#2FBF87', null)
on conflict (id) do update set role = 'leader';

-- the endpoint: one function, called over HTTPS with the publishable key plus the leader token.
-- wrong or missing token = nothing written.
create or replace function public.leader_post(p_token text, p_body text, p_image text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  expected text;
  new_id uuid;
  who text;
begin
  select token into expected from private.leader_token where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    raise exception 'empty message' using errcode = '22023';
  end if;
  insert into public.members (id, name, role, color)
  values ('leader', 'المشرف', 'leader', '#2FBF87')
  on conflict (id) do nothing;
  select name into who from public.members where id = 'leader';
  insert into public.messages (room_id, member_id, author_name, author_role, body, image_url)
  values ('main', 'leader', who, 'leader', btrim(p_body), p_image)
  returning id into new_id;
  return jsonb_build_object('id', new_id, 'author', who, 'at', now());
end;
$$;

revoke all on function public.leader_post(text, text, text) from public;
grant execute on function public.leader_post(text, text, text) to anon, authenticated;

-- a row the daily keepalive can read: a real database touch, not a health ping
create table if not exists public.keepalive (
  id int primary key default 1,
  at timestamptz not null default now()
);
insert into public.keepalive (id) values (1) on conflict (id) do nothing;
alter table public.keepalive enable row level security;
drop policy if exists keepalive_read on public.keepalive;
create policy keepalive_read on public.keepalive for select to anon using (true);

-- realtime for the room
alter publication supabase_realtime add table public.messages;
