-- Push notifications. The database sends them itself, so they don't rely on anyone's phone staying online.

create extension if not exists pg_net with schema extensions;

-- One row per device. Not readable by anyone using the app.
create table public.push_tokens (
  token text primary key check (token like 'Expo%PushToken[%]' and char_length(token) < 200),
  user_id uuid not null references public.profiles on delete cascade
);
create index on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create function public.save_push_token(device_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  -- A phone belongs to whoever signed in on it last.
  insert into public.push_tokens (token, user_id) values (device_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id;
end $$;

-- Hands messages to Expo, which passes them on to Apple and Google. pg_net sends after the
-- transaction commits, so this never slows a swipe down or announces something that didn't happen.
create function public.send_push(recipients uuid[], title text, body text, data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare batch jsonb;
begin
  for batch in
    select jsonb_agg(jsonb_build_object(
      'to', token, 'title', send_push.title, 'body', send_push.body, 'data', send_push.data,
      'sound', 'default', 'priority', 'high', 'channelId', 'default'))
    from (
      select token, (row_number() over (order by token) - 1) / 100 as batch_number -- Expo's limit
      from public.push_tokens where user_id = any(recipients)
    ) t
    group by batch_number
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := batch);
  end loop;
exception when others then
  raise warning 'Push not sent: %', sqlerrm; -- a failed alert must never undo a swipe
end $$;

create function public.push_on_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  others uuid[];
  gid uuid;
  group_name text;
  swiper text;
begin
  -- First match of a round only. Someone catching up on a round their partner has already finished
  -- could make ten matches in a minute. swipe() locks the round, so this count is reliable.
  if (select count(*) from public.matches where round_id = new.round_id) > 1 then return null; end if;

  select g.id, g.name into gid, group_name
  from public.rounds r join public.groups g on g.id = r.group_id where r.id = new.round_id;
  select name into swiper from public.profiles where id = auth.uid();
  -- Whoever made the match has the app open and sees it there.
  select array_agg(user_id) into others
  from public.round_members where round_id = new.round_id and user_id is distinct from auth.uid();

  perform public.send_push(
    others,
    case when cardinality(others) = 1 then swiper || ' wants the same thing as you'
         else 'Everyone wants the same thing as you' end,
    case when cardinality(others) = 1 then 'It''s a match. Tap to see what you both fancy.'
         else 'It''s a match in ' || group_name || '. Tap to see what you all fancy.' end,
    jsonb_build_object('type', 'match', 'groupId', gid));
  return null;
end $$;

create trigger push_on_match after insert on public.matches
  for each row execute function public.push_on_match();

-- Called at the end of start_round, once the round's members are in place.
create function public.push_on_round(rid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
  group_name text;
  starter uuid;
  starter_name text;
begin
  select g.id, g.name, p.id, p.name into gid, group_name, starter, starter_name
  from public.rounds r
  join public.groups g on g.id = r.group_id
  join public.profiles p on p.id = r.started_by
  where r.id = rid;
  perform public.send_push(
    (select array_agg(user_id) from public.round_members where round_id = rid and user_id <> starter),
    starter_name || ' wants to know what you fancy',
    'Swipe with ' || group_name || ' to sort dinner.',
    jsonb_build_object('type', 'round', 'groupId', gid));
end $$;

-- Same as before, plus the push at the end.
create or replace function public.start_round(gid uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  group_region text;
begin
  if not public.is_member(gid) then raise exception 'Not in this group'; end if;
  select region into group_region from public.groups where id = gid for update;
  if (select count(*) from public.group_members where group_id = gid) < 2 then
    raise exception 'Invite someone first';
  end if;

  update public.rounds set open = false where group_id = gid and open;
  insert into public.rounds (group_id, started_by) values (gid, auth.uid()) returning id into rid;
  insert into public.round_members select rid, user_id from public.group_members where group_id = gid;
  insert into public.round_options
    select rid, id, row_number() over (order by random())
    from public.options
    where active and (group_id = gid or (group_id is null and (region is null or region = group_region)));
  perform public.push_on_round(rid);
  return rid;
end $$;

-- Only the database itself may send. Otherwise anyone could push any text to anyone.
revoke execute on function
  public.send_push(uuid[], text, text, jsonb), public.push_on_match(), public.push_on_round(uuid),
  public.save_push_token(text) from public, anon, authenticated;
grant execute on function public.save_push_token(text) to authenticated;
