-- Civic Connect shared backend.
--
-- Access model: the browser never touches a table. Every table has row level security on, with no
-- policies and no grants. All reads and writes go through the public functions below, which run as
-- the owner, take the caller from auth.uid(), and enforce the rules (who may confirm, daily limits,
-- points, roles). Helpers live in the "private" schema, which the API does not expose.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- reference data
-- Keep in step with src/lib/noida.ts (supabase/tests/backend.test.ts fails if they drift).

create table public.sectors (id text primary key, lat double precision, lng double precision);
insert into public.sectors (id, lat, lng) values
  ('12', 28.5975, 77.342), ('15', 28.5855, 77.3105), ('18', 28.5706, 77.326), ('37', 28.565, 77.344),
  ('44', 28.554, 77.338), ('50', 28.572, 77.364), ('62', 28.621, 77.365), ('76', 28.569, 77.383),
  ('93', 28.528, 77.383), ('104', 28.539, 77.368), ('125', 28.544, 77.333), ('137', 28.511, 77.408),
  ('other', null, null);

create table public.categories (id text primary key, sla_days int not null);
insert into public.categories (id, sla_days) values
  ('road', 7), ('garbage', 2), ('light', 3), ('water', 2), ('drain', 3), ('park', 10), ('other', 7);

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  sector_id text not null references public.sectors (id),
  role text not null default 'citizen' check (role in ('citizen', 'ngo', 'authority')),
  org text check (char_length(org) <= 60),
  points int not null default 0 check (points >= 0),
  is_admin boolean not null default false,
  banned boolean not null default false,
  accepted_terms_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.issues (
  id uuid primary key,
  category text not null references public.categories (id),
  title text not null check (char_length(title) between 1 and 80),
  note text not null default '' check (char_length(note) <= 500),
  landmark text not null default '' check (char_length(landmark) <= 60),
  lat double precision not null,
  lng double precision not null,
  sector_id text not null references public.sectors (id),
  photo text,
  reporter_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'in_progress', 'fix_submitted', 'resolved')),
  assignee_id uuid references public.profiles (id) on delete set null,
  fix_by uuid references public.profiles (id) on delete set null,
  fix_role text,
  fix_photo text,
  fix_note text check (char_length(fix_note) <= 140),
  fix_at timestamptz,
  fix_distance_m int,
  resolved_at timestamptz,
  reopen_count int not null default 0,
  hidden boolean not null default false,
  reviewed boolean not null default false
);
create index issues_status_created on public.issues (status, created_at desc);
create index issues_sector on public.issues (sector_id, status);
create index issues_reporter on public.issues (reporter_id, created_at desc);

create table public.issue_seen (
  issue_id uuid references public.issues (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  primary key (issue_id, user_id)
);
create index issue_seen_user on public.issue_seen (user_id);

-- Votes on the fix that is currently posted. Cleared when an issue is reopened.
create table public.fix_votes (
  issue_id uuid references public.issues (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  ok boolean not null,
  primary key (issue_id, user_id)
);
create index fix_votes_user on public.fix_votes (user_id);

create table public.issue_events (
  id bigint generated always as identity primary key,
  issue_id uuid not null references public.issues (id) on delete cascade,
  at timestamptz not null default clock_timestamp(),
  type text not null check (type in ('reported', 'verified', 'taken', 'released', 'fix', 'resolved', 'reopened', 'comment')),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role text,
  body text check (char_length(body) <= 200),
  hidden boolean not null default false
);
create index issue_events_issue on public.issue_events (issue_id, id);
create index issue_events_actor on public.issue_events (actor_id, at desc);

create table public.flags (
  issue_id uuid references public.issues (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 200),
  at timestamptz not null default now(),
  primary key (issue_id, user_id)
);
create index flags_user on public.flags (user_id, at desc);

-- A blocked person who deletes their account must not be able to come straight back.
create table private.blocked (email_hash text primary key);

do $$
declare t text;
begin
  foreach t in array array['sectors','categories','profiles','issues','issue_seen','fix_votes','issue_events','flags'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- helpers

create function private.me() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into p from public.profiles where id = auth.uid();
  if not found then raise exception 'NO_PROFILE'; end if;
  if p.banned then raise exception 'BLOCKED'; end if;
  return p;
end $$;

create function private.admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.me()).is_admin then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function private.distance_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8) returns float8
language sql immutable set search_path = '' as $$
  select 12742000 * asin(least(1, sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2)))
$$;

-- Too far from every listed centre: say so instead of blaming the wrong sector.
create function private.sector_at(p_lat float8, p_lng float8) returns text
language sql stable set search_path = '' as $$
  select coalesce((
    select s.id from public.sectors s
    where s.lat is not null and private.distance_m(p_lat, p_lng, s.lat, s.lng) <= 1500
    order by private.distance_m(p_lat, p_lng, s.lat, s.lng) limit 1), 'other')
$$;

create function private.award(p_user uuid, p_points int) returns void
language sql set search_path = '' as $$
  update public.profiles set points = greatest(0, points + p_points) where id = p_user
$$;

create function private.log(p_issue uuid, p_type text, p public.profiles, p_body text default null) returns void
language sql set search_path = '' as $$
  insert into public.issue_events (issue_id, type, actor_id, actor_role, body)
  values (p_issue, p_type, p.id, p.role, nullif(btrim(p_body), ''))
$$;

-- Locks the row, so two taps at the same moment are handled one after the other.
create function private.lock_issue(p_id uuid) returns public.issues
language plpgsql set search_path = '' as $$
declare i public.issues;
begin
  select * into i from public.issues where id = p_id and not hidden for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  return i;
end $$;

create function private.is_late(i public.issues) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(i.fix_at, now()) > i.created_at + c.sla_days * interval '1 day'
  from public.categories c where c.id = i.category
$$;

create function private.check_photo(p_path text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_path is not null and p_path !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$') then
    raise exception 'BAD_PHOTO';
  end if;
end $$;

create function private.person(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'org', p.org) from public.profiles p where p.id = p_id),
    jsonb_build_object('id', 'gone', 'name', 'Former member', 'role', 'citizen'))
$$;

create function private.ms(t timestamptz) returns bigint
language sql immutable set search_path = '' as $$ select (extract(epoch from t) * 1000)::bigint $$;

-- Who confirmed or voted is never sent out, only how many and whether you did.
create function private.issue_json(i public.issues) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', i.id, 'category', i.category, 'title', i.title, 'note', i.note, 'landmark', i.landmark,
    'lat', i.lat, 'lng', i.lng, 'sectorId', i.sector_id, 'photo', i.photo, 'status', i.status,
    'createdAt', private.ms(i.created_at), 'resolvedAt', private.ms(i.resolved_at),
    'reopenCount', i.reopen_count, 'hidden', i.hidden,
    'reporter', private.person(i.reporter_id),
    'assignee', case when i.assignee_id is not null then private.person(i.assignee_id) end,
    'seenCount', (select count(*) from public.issue_seen s where s.issue_id = i.id),
    'seenByMe', exists (select 1 from public.issue_seen s where s.issue_id = i.id and s.user_id = auth.uid()),
    'fix', case when i.fix_at is not null then jsonb_build_object(
      'by', private.person(i.fix_by), 'photo', i.fix_photo, 'note', i.fix_note, 'at', private.ms(i.fix_at),
      'distanceM', i.fix_distance_m,
      'confirmCount', (select count(*) from public.fix_votes v where v.issue_id = i.id and v.ok),
      'rejectCount', (select count(*) from public.fix_votes v where v.issue_id = i.id and not v.ok),
      'myVote', (select v.ok from public.fix_votes v where v.issue_id = i.id and v.user_id = auth.uid())) end)
$$;

create function private.reopen(i public.issues, p public.profiles, p_reason text) returns void
language plpgsql set search_path = '' as $$
begin
  if i.status = 'resolved' and i.fix_by is not null then perform private.award(i.fix_by, -50); end if;
  delete from public.fix_votes where issue_id = i.id;
  update public.issues set
    status = case when i.status = 'fix_submitted' and i.assignee_id is not null then 'in_progress' else 'open' end,
    assignee_id = case when i.status = 'fix_submitted' then i.assignee_id end,
    fix_by = null, fix_role = null, fix_photo = null, fix_note = null, fix_at = null, fix_distance_m = null,
    resolved_at = null, reopen_count = reopen_count + 1
  where id = i.id;
  perform private.log(i.id, 'reopened', p, p_reason);
end $$;

-- ---------------------------------------------------------------- account

create function public.get_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', name, 'sectorId', sector_id, 'role', role, 'org', org,
    'points', points, 'isAdmin', is_admin, 'banned', banned)
  from public.profiles where id = auth.uid()
$$;

create function public.save_profile(p_name text, p_sector text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if exists (
    select 1 from private.blocked b join auth.users u on u.id = auth.uid()
    where b.email_hash = encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex')
  ) then raise exception 'BLOCKED'; end if;
  insert into public.profiles (id, name, sector_id) values (auth.uid(), btrim(p_name), p_sector)
  on conflict (id) do update set name = excluded.name, sector_id = excluded.sector_id;
end $$;

-- Reports stay, without a name, because neighbours have acted on them.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  insert into private.blocked (email_hash)
    select encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex')
    from auth.users u join public.profiles p on p.id = u.id
    where u.id = auth.uid() and p.banned and u.email is not null
    on conflict do nothing;
  update public.issues set status = 'open', assignee_id = null where assignee_id = auth.uid() and status = 'in_progress';
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- reading

-- A bounded slice, so the app stays quick as reports pile up. Scores come from get_scores instead.
create function public.get_feed() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles := private.me();
begin
  return coalesce((
    select jsonb_agg(private.issue_json(i) order by i.created_at desc)
    from public.issues i
    where i.id in (
      (select id from public.issues where reporter_id = p.id order by created_at desc limit 100)
      union (select id from public.issues where not hidden and status = 'fix_submitted' order by fix_at desc limit 100)
      union (select id from public.issues where not hidden and status <> 'resolved' and sector_id = p.sector_id order by created_at desc limit 150)
      union (select id from public.issues where not hidden and status <> 'resolved' order by created_at desc limit 300)
      union (select id from public.issues where not hidden and status = 'resolved' order by resolved_at desc limit 100)
    )), '[]'::jsonb);
end $$;

create function public.get_issue(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues;
begin
  select * into i from public.issues where id = p_id and (not hidden or p.is_admin or reporter_id = p.id);
  if not found then raise exception 'NOT_FOUND'; end if;
  return private.issue_json(i) || jsonb_build_object('timeline', coalesce((
    select jsonb_agg(jsonb_build_object('id', e.id, 'at', private.ms(e.at), 'type', e.type, 'text', e.body, 'role', e.actor_role,
      'actor', case when e.type = 'verified' then '' else private.person(e.actor_id) ->> 'name' end) order by e.id)
    from (select * from public.issue_events where issue_id = p_id and not hidden order by id desc limit 200) e), '[]'::jsonb));
end $$;

create function public.get_scores() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.me();
  return jsonb_build_object(
    'sectors', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select i.sector_id as "sectorId", count(*) as total,
        count(*) filter (where i.status = 'resolved') as resolved,
        count(*) filter (where i.status <> 'resolved') as open,
        count(*) filter (where i.status <> 'resolved' and private.is_late(i)) as overdue,
        count(*) filter (where i.status = 'resolved' and not private.is_late(i)) as "onTime",
        sum(i.reopen_count) as reopened,
        percentile_cont(0.5) within group (order by extract(epoch from i.fix_at - i.created_at) / 86400)
          filter (where i.status = 'resolved') as "medianDays",
        avg((select count(*) from public.issue_seen s where s.issue_id = i.id)
          + (select count(*) from public.fix_votes v where v.issue_id = i.id and v.ok)) as engagement
      from public.issues i where not i.hidden group by i.sector_id) x),
    'split', (select jsonb_build_object(
        'authority', count(*) filter (where fix_role = 'authority'),
        'ngo', count(*) filter (where fix_role = 'ngo'),
        'citizen', count(*) filter (where fix_role = 'citizen'))
      from public.issues where status = 'resolved' and not hidden),
    'people', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select p.id, p.name, p.role, p.points,
        (select count(*) from public.issues i where i.reporter_id = p.id and not i.hidden) as reports,
        (select count(*) from public.issues i where i.fix_by = p.id and i.status = 'resolved' and not i.hidden) as fixes
      from public.profiles p
      where (p.role <> 'authority' and not p.banned and p.points > 0) or p.id = auth.uid()
      order by p.points desc, p.created_at limit 15) x));
end $$;

-- ---------------------------------------------------------------- reporting and fixing

-- The app makes the id, so a retry after a dropped connection does not create a second report.
create function public.add_issue(p_id uuid, p_category text, p_title text, p_note text, p_landmark text,
  p_lat float8, p_lng float8, p_photo text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me();
begin
  -- Serialises one person's reports, so the daily limit cannot be raced past.
  perform 1 from public.profiles where id = p.id for update;
  if exists (select 1 from public.issues where id = p_id and reporter_id = p.id) then return; end if;
  if (select count(*) from public.issues where reporter_id = p.id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'DAILY_LIMIT';
  end if;
  if p_lat is null or p_lng is null or not (p_lat between 28.4 and 28.66 and p_lng between 77.28 and 77.52) then
    raise exception 'OUTSIDE';
  end if;
  perform private.check_photo(p_photo);
  insert into public.issues (id, category, title, note, landmark, lat, lng, sector_id, photo, reporter_id)
  values (p_id, p_category, btrim(p_title), btrim(coalesce(p_note, '')), btrim(coalesce(p_landmark, '')),
    p_lat, p_lng, private.sector_at(p_lat, p_lng), p_photo, p.id);
  perform private.log(p_id, 'reported', p);
  perform private.award(p.id, 10);
end $$;

-- Only while nobody else has relied on it.
create function public.delete_issue(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if i.reporter_id is distinct from p.id then raise exception 'NOT_ALLOWED'; end if;
  if i.status <> 'open' or i.reopen_count > 0 or exists (select 1 from public.issue_seen where issue_id = p_id) then
    raise exception 'TOO_LATE';
  end if;
  delete from public.issues where id = p_id;
  perform private.award(p.id, -10);
end $$;

create function public.toggle_seen(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if i.reporter_id = p.id then raise exception 'NOT_ALLOWED'; end if;
  if i.status not in ('open', 'in_progress') then raise exception 'CHANGED'; end if;
  delete from public.issue_seen where issue_id = p_id and user_id = p.id;
  if found then perform private.award(p.id, -2); return; end if;
  insert into public.issue_seen (issue_id, user_id) values (p_id, p.id);
  perform private.award(p.id, 2);
  if (select count(*) from public.issue_seen where issue_id = p_id) >= 3
    and not exists (select 1 from public.issue_events where issue_id = p_id and type = 'verified') then
    insert into public.issue_events (issue_id, type) values (p_id, 'verified');
  end if;
end $$;

create function public.take_up(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if p.role = 'citizen' then raise exception 'NOT_ALLOWED'; end if;
  if i.status <> 'open' then raise exception 'CHANGED'; end if;
  update public.issues set status = 'in_progress', assignee_id = p.id where id = p_id;
  perform private.log(p_id, 'taken', p);
end $$;

create function public.release_issue(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if i.status <> 'in_progress' or i.assignee_id is distinct from p.id then raise exception 'CHANGED'; end if;
  update public.issues set status = 'open', assignee_id = null where id = p_id;
  perform private.log(p_id, 'released', p);
end $$;

-- Whoever took it up has until the target date. After that anyone may fix it, so nobody can sit on a report.
create function public.submit_fix(p_id uuid, p_photo text, p_note text, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if i.status not in ('open', 'in_progress') then raise exception 'CHANGED'; end if;
  if i.status = 'in_progress' and i.assignee_id is distinct from p.id and not private.is_late(i) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_photo is null then raise exception 'BAD_PHOTO'; end if;
  perform private.check_photo(p_photo);
  if (select count(*) from public.issue_events where actor_id = p.id and type = 'fix' and at > now() - interval '1 day') >= 30 then
    raise exception 'DAILY_LIMIT';
  end if;
  delete from public.fix_votes where issue_id = p_id;
  update public.issues set status = 'fix_submitted', assignee_id = p.id, fix_by = p.id, fix_role = p.role,
    fix_photo = p_photo, fix_note = nullif(btrim(p_note), ''), fix_at = now(),
    fix_distance_m = round(private.distance_m(p_lat, p_lng, i.lat, i.lng))::int
  where id = p_id;
  perform private.log(p_id, 'fix', p, p_note);
end $$;

-- One rule for "yes, fixed", "not fixed" and "the problem is back".
-- The fixer never votes. The reporter decides alone. Otherwise it takes two citizens, so officers
-- or NGO staff cannot sign off each other's work.
create function public.vote_fix(p_id uuid, p_ok boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles := private.me();
  i public.issues := private.lock_issue(p_id);
  is_reporter boolean := i.reporter_id is not distinct from p.id;
  first_vote boolean;
begin
  if p_ok is null then raise exception 'CHANGED'; end if;
  if i.status not in ('fix_submitted', 'resolved') or (i.status = 'resolved' and p_ok) then raise exception 'CHANGED'; end if;
  if i.fix_by = p.id then raise exception 'NOT_ALLOWED'; end if;
  if not is_reporter and p.role <> 'citizen' then raise exception 'NOT_ALLOWED'; end if;
  if not p_ok and nullif(btrim(p_reason), '') is null then raise exception 'REASON'; end if;

  first_vote := not exists (select 1 from public.fix_votes where issue_id = p_id and user_id = p.id);
  if not first_vote and i.status = 'fix_submitted' then raise exception 'CHANGED'; end if;
  insert into public.fix_votes (issue_id, user_id, ok) values (p_id, p.id, p_ok)
    on conflict (issue_id, user_id) do update set ok = excluded.ok;
  if first_vote and i.status = 'fix_submitted' then perform private.award(p.id, 5); end if;

  if not (is_reporter or (select count(*) from public.fix_votes where issue_id = p_id and ok = p_ok) >= 2) then return; end if;
  if p_ok then
    update public.issues set status = 'resolved', resolved_at = now() where id = p_id;
    perform private.log(p_id, 'resolved', p);
    if i.fix_by is not null then perform private.award(i.fix_by, 50); end if;
  else
    perform private.reopen(i, p, p_reason);
  end if;
end $$;

create function public.add_comment(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me();
begin
  perform private.lock_issue(p_id);
  if nullif(btrim(p_text), '') is null then return; end if;
  if (select count(*) from public.issue_events where actor_id = p.id and type = 'comment' and at > now() - interval '1 day') >= 30 then
    raise exception 'DAILY_LIMIT';
  end if;
  perform private.log(p_id, 'comment', p, p_text);
end $$;

-- ---------------------------------------------------------------- moderation

-- Five separate people hide a report until an admin looks. Once an admin has cleared it, flags no longer hide it.
create function public.flag_issue(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.me(); i public.issues := private.lock_issue(p_id);
begin
  if (select count(*) from public.flags where user_id = p.id and at > now() - interval '1 day') >= 10 then
    raise exception 'DAILY_LIMIT';
  end if;
  insert into public.flags (issue_id, user_id, reason) values (p_id, p.id, btrim(p_reason)) on conflict do nothing;
  if not i.reviewed and (select count(*) from public.flags where issue_id = p_id) >= 5 then
    update public.issues set hidden = true where id = p_id;
  end if;
end $$;

create function public.admin_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.admin();
  return coalesce((select jsonb_agg(private.issue_json(i) || jsonb_build_object('reporterId', i.reporter_id, 'flags',
      (select coalesce(jsonb_agg(f.reason), '[]') from public.flags f where f.issue_id = i.id)) order by i.created_at desc)
    from (select * from public.issues i where i.hidden
      or (not i.reviewed and exists (select 1 from public.flags f where f.issue_id = i.id))
      order by i.created_at desc limit 100) i), '[]'::jsonb);
end $$;

create function public.admin_review(p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.admin();
  update public.issues set hidden = p_hidden, reviewed = true where id = p_id;
end $$;

create function public.admin_hide_comment(p_event bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.admin();
  update public.issue_events set hidden = true where id = p_event and type = 'comment';
end $$;

create function public.admin_people(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.admin();
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select p.id, p.name, u.email, p.role, p.org, p.banned from public.profiles p join auth.users u on u.id = p.id
    where strpos(lower(p.name), lower(btrim(p_query))) > 0 or strpos(lower(coalesce(u.email, '')), lower(btrim(p_query))) > 0
    order by p.created_at desc limit 20) x), '[]'::jsonb);
end $$;

create function public.admin_set_person(p_user uuid, p_role text, p_org text, p_banned boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.admin();
  if p_user = auth.uid() and p_banned then raise exception 'NOT_ALLOWED'; end if;
  update public.profiles set role = p_role, org = nullif(btrim(p_org), ''), banned = p_banned where id = p_user;
end $$;

-- ---------------------------------------------------------------- who may call what

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'private'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('get_me','save_profile','delete_my_account','get_feed','get_issue','get_scores','add_issue','delete_issue',
      'toggle_seen','take_up','release_issue','submit_fix','vote_fix','add_comment','flag_issue','admin_queue','admin_review',
      'admin_hide_comment','admin_people','admin_set_person') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- photo storage

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 1048576, array['image/jpeg']);

create function public.can_upload_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$')
    and exists (select 1 from public.profiles where id = auth.uid() and not banned)
    and (select count(*) from storage.objects o where o.bucket_id = 'photos'
      and o.name like auth.uid()::text || '/%' and o.created_at > now() - interval '1 day') < 50
$$;

-- A photo that a report still uses cannot be pulled out from under it.
create function public.can_delete_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name like auth.uid()::text || '/%'
    and not exists (select 1 from public.issues where photo = p_name or fix_photo = p_name)
$$;
revoke all on function public.can_upload_photo(text), public.can_delete_photo(text) from public, anon;
grant execute on function public.can_upload_photo(text), public.can_delete_photo(text) to authenticated;

create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.can_upload_photo(name));
create policy "see own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and name like auth.uid()::text || '/%');
create policy "delete own unused photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.can_delete_photo(name));
