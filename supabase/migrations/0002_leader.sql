-- The leader, woken by the database itself: a message row is inserted, Postgres calls
-- the edge function, the reply is written back. No browser, no polling, no card.

create extension if not exists pg_net with schema extensions;

-- the leader is a member like any other, with its own identity and its own state
insert into public.members (id, room_id, name, role, model, avatar, state, created_at)
values ('instinct', 'main', 'Instinct', 'leader', null, null, 'ok', now())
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
  -- never wake on the leader's own words, and never on a member's aside
  if new.author = 'instinct' then return new; end if;
  if new.author <> 'user' then return new; end if;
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
