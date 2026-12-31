-- Where a key is entered: the room itself. He types a key once, in the room's settings,
-- and it lands in a private table. The browser can write through the room's own server
-- route and can never read a key back. The leader reads its own key from here, so a new
-- provider or a new model needs no secret, no link and no second place to type anything.

create table if not exists private.leader_config (
  id int primary key default 1,
  url text not null,
  secret text not null
);

alter table private.leader_config add column if not exists provider text not null default 'groq';
alter table private.leader_config add column if not exists model text not null default 'openai/gpt-oss-120b';
alter table private.leader_config enable row level security;
revoke all on private.leader_config from anon, authenticated, public;

create table if not exists private.room_keys (
  room_id text not null default 'main',
  provider text not null,
  slot text not null default 'main',
  api_key text not null,
  model text,
  updated_at timestamptz not null default now(),
  primary key (room_id, provider, slot)
);

-- no policy and no grant: neither the app nor any key holder can select these rows.
-- the server routes reach them over the database connection, and nothing else does.
alter table private.room_keys enable row level security;
revoke all on private.room_keys from anon, authenticated, public;

-- the room's own messages: the app writes what he types, and only as himself.
-- reads were already granted in 0001; writes stay limited to a plain user message.
grant insert on public.messages to anon, authenticated;
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages
  for insert to anon, authenticated
  with check (
    author_role = 'user'
    and member_id is null
    and length(btrim(body)) between 1 and 4000
  );

-- the trigger as it stands in the project: it reads its url and secret from the config
-- table and hands the words over with the row, so the function never re-reads a message.
create or replace function public.wake_leader()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions', 'net'
as $$
declare cfg record;
begin
  if new.author_role = 'leader' then return new; end if;
  if new.author_role <> 'user' then return new; end if;
  select url, secret into cfg from private.leader_config where id = 1;
  if cfg.url is null then return new; end if;
  perform net.http_post(
    url := cfg.url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-leader-secret', cfg.secret),
    body := jsonb_build_object('room', new.room_id, 'message_id', new.id, 'body', new.body, 'author_role', new.author_role),
    timeout_milliseconds := 8000);
  return new;
end;
$$;
