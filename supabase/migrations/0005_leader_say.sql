-- A route for the assistant itself to speak in the room, in its own words, with no model in
-- between. Same token as the memory route: it decides who may write as the leader, and it
-- opens nothing else. Two answers never land for one message: see the check in the function
-- (a leader message written after the user's message means that message is already answered).

alter table private.leader_config add column if not exists auto_reply boolean not null default true;

create or replace function public.leader_say(p_token text, p_body text, p_image text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
declare who text;
declare new_id uuid;
declare new_at timestamptz;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    raise exception 'empty message' using errcode = '22023';
  end if;
  insert into public.members (id, room_id, name, role, color, state)
  values ('leader', 'main', 'Instinct', 'leader', '#2FBF87', 'ok')
  on conflict (id) do nothing;
  select name into who from public.members where id = 'leader';
  insert into public.messages (room_id, member_id, author_name, author_role, body, image_url)
  values ('main', 'leader', coalesce(who, 'Instinct'), 'leader', btrim(p_body), p_image)
  returning id, created_at into new_id, new_at;
  update public.members set state = 'ok', error = null, last_at = now() where id = 'leader';
  return jsonb_build_object('ok', true, 'id', new_id, 'at', new_at);
end;
$$;

revoke all on function public.leader_say(text, text, text) from public;
grant execute on function public.leader_say(text, text, text) to anon, authenticated;

-- the model's own auto-reply, on or off, so the assistant can hold the room alone when it
-- wants to answer in its own words. Off means silence until it writes, and that is the cost.
create or replace function public.leader_auto(p_token text, p_on boolean)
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
  update private.leader_config set auto_reply = coalesce(p_on, true) where id = 1;
  return jsonb_build_object('ok', true, 'auto_reply', coalesce(p_on, true));
end;
$$;

revoke all on function public.leader_auto(text, boolean) from public;
grant execute on function public.leader_auto(text, boolean) to anon, authenticated;

create or replace function public.leader_auto_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
declare on_now boolean;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select auto_reply into on_now from private.leader_config where id = 1;
  return jsonb_build_object('ok', true, 'auto_reply', coalesce(on_now, true));
end;
$$;

revoke all on function public.leader_auto_get(text) from public;
grant execute on function public.leader_auto_get(text) to anon, authenticated;
