-- The leader, woken by the database itself: a message row lands, Postgres calls the edge
-- function, the reply is written back. No browser, no polling, no card.
-- Written against 0001_room.sql: messages(id, room_id, member_id, author_name,
-- author_role, body, image_url, created_at), members(id, room_id, name, provider, model,
-- role, color, avatar_url, created_at).

create extension if not exists pg_net with schema extensions;

-- the leader says what state it is in, like any other member
alter table public.members add column if not exists state text;
alter table public.members add column if not exists error text;
alter table public.members add column if not exists last_at timestamptz;

insert into public.members (id, room_id, name, role, color, state)
values ('leader', 'main', 'Instinct', 'leader', '#2FBF87', 'ok')
on conflict (id) do update set role = 'leader', name = 'Instinct';

create or replace function public.wake_leader()
returns trigger
language plpgsql
security definer
as $$
declare
  fn_url text := coalesce(current_setting('app.leader_url', true), '');
  shared text := coalesce(current_setting('app.leader_secret', true), '');
begin
  -- never wake on the leader's own words, and never on another member's aside
  if new.author_role = 'leader' then return new; end if;
  if new.author_role <> 'user' then return new; end if;
  if fn_url = '' then return new; end if;   -- nothing configured yet: the row stands, no call
  perform extensions.net.http_post(
    url := fn_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-leader-secret', shared),
    body := jsonb_build_object('room', new.room_id, 'message_id', new.id),
    timeout_milliseconds := 8000
  );
  return new;
end;
$$;

drop trigger if exists on_message_wake_leader on public.messages;
create trigger on_message_wake_leader
after insert on public.messages
for each row execute function public.wake_leader();
