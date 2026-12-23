-- Groups swipe through a shared deck in a "round". An option everyone in the round likes is a match.
-- Clients only ever read tables; every write goes through a function below.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40)
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  region text,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on public.group_members (user_id);

-- region null = nationwide. group_id set = a local place one group added for itself.
create table public.options (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  tagline text not null default '',
  category text not null default 'local',
  emoji text not null default '🍽️',
  region text,
  group_id uuid references public.groups on delete cascade,
  active boolean not null default true
);
create unique index options_shared_key on public.options (name, coalesce(region, '')) where group_id is null;
create unique index options_group_key on public.options (group_id, lower(name)) where group_id is not null;

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  started_by uuid references public.profiles on delete set null,
  started_at timestamptz not null default now(),
  open boolean not null default true
);
create unique index one_open_round_per_group on public.rounds (group_id) where open;

-- Who is deciding is fixed when the round starts, so a late joiner can't undo a match.
create table public.round_members (
  round_id uuid not null references public.rounds on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (round_id, user_id)
);

create table public.round_options (
  round_id uuid not null references public.rounds on delete cascade,
  option_id uuid not null references public.options on delete cascade,
  position int not null,
  primary key (round_id, option_id)
);

create table public.swipes (
  round_id uuid not null,
  option_id uuid not null,
  user_id uuid not null,
  liked boolean not null,
  primary key (round_id, option_id, user_id),
  foreign key (round_id, option_id) references public.round_options on delete cascade,
  foreign key (round_id, user_id) references public.round_members on delete cascade
);

create table public.matches (
  round_id uuid not null,
  option_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (round_id, option_id),
  foreign key (round_id, option_id) references public.round_options on delete cascade
);

-- Access checks ------------------------------------------------------------------------------

create function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;

create function public.can_see_round(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rounds r where r.id = rid and public.is_member(r.group_id));
$$;

create function public.shares_group(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a join public.group_members b using (group_id)
    where a.user_id = auth.uid() and b.user_id = uid);
$$;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.options enable row level security;
alter table public.rounds enable row level security;
alter table public.round_members enable row level security;
alter table public.round_options enable row level security;
alter table public.swipes enable row level security;
alter table public.matches enable row level security;

create policy read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_group(id));
create policy read on public.groups for select to authenticated using (public.is_member(id));
create policy read on public.group_members for select to authenticated using (public.is_member(group_id));
create policy read on public.options for select to authenticated
  using (group_id is null or public.is_member(group_id));
create policy read on public.rounds for select to authenticated using (public.is_member(group_id));
create policy read on public.round_members for select to authenticated using (public.can_see_round(round_id));
create policy read on public.round_options for select to authenticated using (public.can_see_round(round_id));
create policy read on public.matches for select to authenticated using (public.can_see_round(round_id));
-- Swipes stay private: nobody can look up what someone else said no to.
create policy read on public.swipes for select to authenticated using (user_id = (select auth.uid()));

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;

-- Actions ------------------------------------------------------------------------------------

create function public.set_name(new_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into public.profiles (id, name) values (auth.uid(), trim(new_name))
  on conflict (id) do update set name = excluded.name;
end $$;

create function public.create_group(group_name text, group_region text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O or 1/I/L
  new_code text;
  gid uuid;
begin
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into new_code from generate_series(1, 6);
    insert into public.groups (name, region, code) values (trim(group_name), group_region, new_code)
      on conflict (code) do nothing returning id into gid;
    exit when gid is not null;
  end loop;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

create function public.join_group(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  select id into gid from public.groups where code = upper(trim(invite_code));
  if gid is null then raise exception 'No group has that code'; end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid()) on conflict do nothing;
  return gid;
end $$;

create function public.add_group_option(gid uuid, option_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(gid) then raise exception 'Not in this group'; end if;
  insert into public.options (name, tagline, category, emoji, group_id)
  values (trim(option_name), 'Your local', 'local', '📍', gid)
  on conflict (group_id, lower(name)) where group_id is not null do update set active = true;
end $$;

create function public.remove_group_option(oid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Hidden, not deleted, so rounds that already include it keep working.
  update public.options set active = false
  where id = oid and group_id is not null and public.is_member(group_id);
end $$;

-- Starts a round, replacing any open one. The deck is shuffled once, so everyone sees the same order.
create function public.start_round(gid uuid) returns uuid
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
  return rid;
end $$;

-- Records a swipe. Returns true when it completes a match.
create function public.swipe(rid uuid, oid uuid, is_liked boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare matched boolean;
begin
  -- Locking the round makes simultaneous swipes queue up. Without it, two people liking the same
  -- option at the same instant would each miss the other's swipe and the match would be lost.
  perform 1 from public.rounds where id = rid and open for update;
  if not found then raise exception 'This round has ended'; end if;
  if not exists (select 1 from public.round_members where round_id = rid and user_id = auth.uid()) then
    raise exception 'You are not in this round';
  end if;

  insert into public.swipes (round_id, option_id, user_id, liked)
  values (rid, oid, auth.uid(), is_liked) on conflict do nothing;

  if not is_liked then return false; end if;
  insert into public.matches (round_id, option_id)
  select rid, oid
  where (select count(*) from public.swipes where round_id = rid and option_id = oid and liked)
      = (select count(*) from public.round_members where round_id = rid)
  on conflict do nothing
  returning true into matched;
  return coalesce(matched, false);
end $$;

-- How far through the deck each person is, without revealing what they chose.
create function public.round_progress(rid uuid) returns table (user_id uuid, swiped int)
language sql stable security definer set search_path = '' as $$
  select m.user_id, count(s.option_id)::int
  from public.round_members m
  left join public.swipes s on s.round_id = m.round_id and s.user_id = m.user_id
  where m.round_id = rid and public.can_see_round(rid)
  group by m.user_id;
$$;

-- Like counts, so a group with no unanimous match still gets an answer.
-- Only once everyone has finished, so nobody can work out live who said what.
create function public.round_votes(rid uuid) returns table (option_id uuid, likes int)
language sql stable security definer set search_path = '' as $$
  select s.option_id, count(*)::int
  from public.swipes s
  where s.round_id = rid and s.liked and public.can_see_round(rid)
    and (select count(*) from public.swipes where round_id = rid)
      = (select count(*) from public.round_members where round_id = rid)
      * (select count(*) from public.round_options where round_id = rid)
  group by s.option_id;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- Live updates. Row-level security applies, so people only hear about their own groups.
alter publication supabase_realtime add table public.matches, public.rounds, public.group_members;
