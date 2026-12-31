-- The room's work board. A task is a real row with a real owner and a real status; the
-- statuses only move on events (assigned here, working when the member's call actually
-- starts, done only when a result was written by that call, failed with the provider's words).
-- Nothing in this file can mark a task done by assertion: the assistant may assign, correct,
-- approve or reject, and that is all.

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  room_id text not null default 'main',
  goal text,
  title text not null,
  brief text not null,
  owner_name text,
  status text not null default 'assigned',
  note text,
  result text,
  error text,
  provider_msg text,
  provider text,
  model text,
  tokens int,
  attempt int not null default 1,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  reviewed_at timestamptz
);

create index if not exists tasks_status on public.tasks (status);
create index if not exists tasks_created on public.tasks (created_at);

alter table public.tasks enable row level security;
grant select on public.tasks to anon, authenticated;
drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to anon, authenticated using (true);
-- writes: only through the routes below, never straight from a browser key
revoke insert, update, delete on public.tasks from anon, authenticated;

create or replace function private.need_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
end;
$$;

create or replace function public.task_assign(
  p_token text, p_title text, p_brief text, p_owner text, p_goal text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare new_id uuid;
begin
  perform private.need_token(p_token);
  if p_title is null or btrim(p_title) = '' then raise exception 'title required' using errcode = '22023'; end if;
  if p_brief is null or btrim(p_brief) = '' then raise exception 'brief required' using errcode = '22023'; end if;
  if p_owner is null or btrim(p_owner) = '' then raise exception 'owner required' using errcode = '22023'; end if;
  insert into public.tasks (goal, title, brief, owner_name, status)
  values (nullif(btrim(coalesce(p_goal, '')), ''), btrim(p_title), btrim(p_brief), btrim(p_owner), 'assigned')
  returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id, 'status', 'assigned');
end;
$$;

create or replace function public.task_revise(p_token text, p_id uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare changed int;
begin
  perform private.need_token(p_token);
  if p_note is null or btrim(p_note) = '' then raise exception 'note required' using errcode = '22023'; end if;
  update public.tasks
     set status = 'assigned', note = btrim(p_note), attempt = attempt + 1,
         result = null, error = null, provider_msg = null, started_at = null, finished_at = null
   where id = p_id and status in ('review', 'done', 'failed', 'approved', 'rejected');
  get diagnostics changed = row_count;
  if changed = 0 then return jsonb_build_object('ok', false, 'reason', 'not revisable right now'); end if;
  return jsonb_build_object('ok', true, 'id', p_id, 'status', 'assigned');
end;
$$;

create or replace function public.task_review(p_token text, p_id uuid, p_ok boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare changed int;
begin
  perform private.need_token(p_token);
  update public.tasks
     set status = case when coalesce(p_ok, false) then 'approved' else 'rejected' end,
         reviewed_at = now()
   where id = p_id and status in ('review', 'done');
  get diagnostics changed = row_count;
  if changed = 0 then return jsonb_build_object('ok', false, 'reason', 'nothing to review'); end if;
  return jsonb_build_object('ok', true, 'id', p_id, 'status', case when coalesce(p_ok, false) then 'approved' else 'rejected' end);
end;
$$;

-- the board: everything, or only what moved since your cursor, with the counts to decide fast
create or replace function public.room_board(p_token text, p_since timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare items jsonb;
begin
  perform private.need_token(p_token);
  select coalesce(jsonb_agg(x), '[]'::jsonb) into items from (
    select jsonb_build_object(
      'id', t.id, 'goal', t.goal, 'title', t.title, 'brief', t.brief,
      'owner', t.owner_name, 'status', t.status, 'note', t.note,
      'result', t.result, 'error', t.error, 'provider_msg', t.provider_msg,
      'provider', t.provider, 'model', t.model, 'tokens', t.tokens,
      'attempt', t.attempt, 'created_at', t.created_at, 'started_at', t.started_at,
      'finished_at', t.finished_at, 'reviewed_at', t.reviewed_at
    ) as x
    from public.tasks t
    where p_since is null or coalesce(t.finished_at, t.started_at, t.created_at) > p_since
    order by t.created_at asc
    limit 100
  ) s;
  return jsonb_build_object(
    'ok', true,
    'now', now(),
    'counts', (select jsonb_object_agg(status, n) from (
      select status, count(*) n from public.tasks group by status
    ) q),
    'items', items
  );
end;
$$;

revoke all on function public.task_assign(text, text, text, text, text) from public;
revoke all on function public.task_revise(text, uuid, text) from public;
revoke all on function public.task_review(text, uuid, boolean) from public;
revoke all on function public.room_board(text, timestamptz) from public;
grant execute on function public.task_assign(text, text, text, text, text) to anon, authenticated;
grant execute on function public.task_revise(text, uuid, text) to anon, authenticated;
grant execute on function public.task_review(text, uuid, boolean) to anon, authenticated;
grant execute on function public.room_board(text, timestamptz) to anon, authenticated;
