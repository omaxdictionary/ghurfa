-- The leader's own memory, kept in the room: one private row that is read on every reply,
-- on top of the room's recent messages. It is written through one route with a token, so it
-- can be updated from outside without a deploy and without ever passing through a key.

create table if not exists private.leader_memory (
  id int primary key default 1,
  body text not null default '',
  updated_at timestamptz not null default now()
);

alter table private.leader_memory enable row level security;
revoke all on private.leader_memory from anon, authenticated, public;
insert into private.leader_memory (id, body) values (1, '') on conflict (id) do nothing;

-- one write token for the memory route. it is not a provider key and it is not a password:
-- it only decides who may rewrite the leader's standing context.
alter table private.leader_config add column if not exists write_token text;
update private.leader_config
  set write_token = encode(extensions.gen_random_bytes(18), 'hex')
  where id = 1 and (write_token is null or write_token = '');

create or replace function public.leader_memory_set(p_token text, p_body text)
returns jsonb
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
  if p_body is null or length(btrim(p_body)) = 0 then
    raise exception 'empty memory' using errcode = '22023';
  end if;
  insert into private.leader_memory (id, body, updated_at)
  values (1, p_body, now())
  on conflict (id) do update set body = excluded.body, updated_at = now();
  return jsonb_build_object('ok', true, 'chars', length(p_body), 'at', now());
end;
$$;

revoke all on function public.leader_memory_set(text, text) from public;
grant execute on function public.leader_memory_set(text, text) to anon, authenticated;

-- reading it back is how whoever writes it checks what the leader is actually carrying
create or replace function public.leader_memory_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
declare row_body text;
declare row_at timestamptz;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select body, updated_at into row_body, row_at from private.leader_memory where id = 1;
  return jsonb_build_object('ok', true, 'body', coalesce(row_body, ''), 'at', row_at);
end;
$$;

revoke all on function public.leader_memory_get(text) from public;
grant execute on function public.leader_memory_get(text) to anon, authenticated;
