-- Two layers: the model answers instantly for normal talk, and anything that reads like a
-- real request is marked so the assistant itself can pick it up and answer in its own words.
-- The mark is a signal, not a decision: it is cheap to over-mark and expensive to miss.

alter table public.messages add column if not exists needs_main boolean not null default false;
create index if not exists messages_needs_main on public.messages (needs_main) where needs_main;
create index if not exists messages_created_at on public.messages (created_at);

create or replace function private.looks_like_task(p text)
returns boolean
language sql
immutable
as $$
  select coalesce(p, '') ~* (
    '(انسكت|إنستنكت|انستنكت|انستنت|instinct)'
    '|(^|\s)(اعمل|أعمل|اعملي|سوي|سوّي|ابعت|أبعت|راجع|راجعي|اكتب|أكتب|اظبط|ظبط|جهز|جهّز|ابحث|دور|دوّر|لاقي|هات|احجز|اشتري|نظم|نظّم|لخص|لخّص|ترجم|عدل|عدّل|غير|غيّر|ضيف|شيل|افتح|اقرا|اقرأ|احسب|حلل|حلّل|خطط|خطّط|كلم|عايزك|محتاجك|ساعدني|ساعدنى|ذكرني|فكرني)(\s|$)'
    '|(please|can you|could you|would you|i need you|i want you|do this|make sure|send|check|review|fix|build|create|find|book|buy|write|summarize|translate|update|add|remove|schedule|plan|remind)\b'
  );
$$;

create or replace function public.mark_needs_main()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if new.author_role = 'user' then
    new.needs_main := private.looks_like_task(new.body);
  else
    new.needs_main := false;
  end if;
  return new;
end;
$$;

drop trigger if exists on_message_mark on public.messages;
create trigger on_message_mark
before insert on public.messages
for each row execute function public.mark_needs_main();

-- the cheapest possible check: one tiny row, no message bodies, no list.
-- compare last_at with the cursor you already hold; if it moved, ask for the new ones.
create or replace function public.room_tick(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
declare out jsonb;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select jsonb_build_object(
    'ok', true,
    'now', now(),
    'last_at', max(created_at),
    'total', count(*),
    'needs_main', count(*) filter (where needs_main)
  ) into out from public.messages;
  return out;
end;
$$;

revoke all on function public.room_tick(text) from public;
grant execute on function public.room_tick(text) to anon, authenticated;

-- what actually came in since your cursor, with the escalated ones marked
create or replace function public.room_new(p_token text, p_since timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare expected text;
declare items jsonb;
declare from_ts timestamptz;
begin
  select write_token into expected from private.leader_config where id = 1;
  if p_token is null or expected is null or p_token <> expected then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  from_ts := coalesce(p_since, now() - interval '1 day');
  select coalesce(jsonb_agg(x), '[]'::jsonb) into items from (
    select jsonb_build_object(
      'id', m.id, 'at', m.created_at, 'role', m.author_role,
      'name', m.author_name, 'needs_main', m.needs_main, 'body', m.body
    ) as x
    from public.messages m
    where m.created_at > from_ts
    order by m.created_at asc
    limit 50
  ) s;
  return jsonb_build_object(
    'ok', true,
    'now', now(),
    'count', jsonb_array_length(items),
    'escalated', (select count(*) from public.messages where created_at > from_ts and needs_main),
    'items', items
  );
end;
$$;

revoke all on function public.room_new(text, timestamptz) from public;
grant execute on function public.room_new(text, timestamptz) to anon, authenticated;
