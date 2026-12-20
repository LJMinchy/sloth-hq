-- Sloth HQ database. Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once.

-- Who may use the app: one row per staff email. Add teammates from the app's Team page.
create table if not exists public.staff (
  email text primary key,
  name text default '',
  is_admin boolean default false,
  added_at timestamptz default now()
);

-- Every item in the app (roasters, samples, orders, stock, ...) is one row: collection + id + JSON data.
create table if not exists public.docs (
  collection text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (collection, id)
);

-- Names shown as "last changed by".
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text default ''
);

-- What the customer screen / QR page shows. Written by the staff app, readable by anyone.
create table if not exists public.public_menu (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
insert into public.public_menu (id) values (1) on conflict do nothing;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where lower(email) = lower(auth.jwt() ->> 'email'));
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where lower(email) = lower(auth.jwt() ->> 'email') and is_admin);
$$;

alter table public.staff enable row level security;
alter table public.docs enable row level security;
alter table public.profiles enable row level security;
alter table public.public_menu enable row level security;

drop policy if exists "staff read" on public.staff;
create policy "staff read" on public.staff for select using (public.is_staff());
drop policy if exists "admin write" on public.staff;
create policy "admin write" on public.staff for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "staff all" on public.docs;
create policy "staff all" on public.docs for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists "staff read profiles" on public.profiles;
create policy "staff read profiles" on public.profiles for select using (public.is_staff());
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "anyone reads menu" on public.public_menu;
create policy "anyone reads menu" on public.public_menu for select using (true);
drop policy if exists "staff writes menu" on public.public_menu;
create policy "staff writes menu" on public.public_menu for update using (public.is_staff()) with check (public.is_staff());

-- Live updates between phones, tablets and computers.
do $$ begin
  begin alter publication supabase_realtime add table public.docs; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.public_menu; exception when duplicate_object then null; end;
end $$;

-- Photos (bags, cupping sheets, merch). Public bucket with random file names.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict do nothing;
drop policy if exists "staff upload photos" on storage.objects;
create policy "staff upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.is_staff());

-- FIRST ADMIN: replace the address below with your own email, then run just this line.
-- insert into public.staff (email, name, is_admin) values ('you@example.com', 'Your name', true);

-- ===================== Added December 2026: alerts, Square, customer ratings =====================
-- Run this whole file again after updating (it's safe to re-run).

-- Phones and computers that asked for low-stock push alerts.
create table if not exists public.push_subs (
  endpoint text primary key,
  sub jsonb not null,
  user_id uuid default auth.uid(),
  created_at timestamptz default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "own push subs" on public.push_subs;
create policy "own push subs" on public.push_subs for all using (public.is_staff() and user_id = auth.uid()) with check (public.is_staff() and user_id = auth.uid());

-- Private memory for the scheduled jobs (what was already alerted, Square sync position, push keys).
-- No policies on purpose: only the jobs (using the secret key) can read or write it.
create table if not exists public.server_state (
  key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
alter table public.server_state enable row level security;

-- Customer "Loved it / Not for me" votes from the QR page.
create table if not exists public.guest_votes (
  id bigint generated always as identity primary key,
  guest_id text not null,
  vote text not null check (vote in ('up', 'down')),
  at timestamptz default now()
);
alter table public.guest_votes enable row level security;
drop policy if exists "staff read votes" on public.guest_votes;
create policy "staff read votes" on public.guest_votes for select using (public.is_staff());

-- Only accepts a vote for a guest that is on the public menu today, and caps votes per guest per day.
-- tok is a random code the customer's phone makes, so that phone (and only it) can undo its own vote for 15 minutes.
alter table public.guest_votes add column if not exists tok text;
drop function if exists public.rate_guest(text, text);
create or replace function public.rate_guest(gid text, vote text, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare d text := to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD'); n int;
begin
  if vote not in ('up', 'down') then return false; end if;
  if not exists (
    select 1 from public_menu m, jsonb_array_elements(coalesce(m.data -> 'guests', '[]'::jsonb)) g
    where m.id = 1 and g ->> 'id' = gid and g ->> 'start' <= d and g ->> 'end' >= d
  ) then return false; end if;
  select count(*) into n from guest_votes where guest_id = gid and at > now() - interval '1 day';
  if n >= 400 then return false; end if;
  insert into guest_votes (guest_id, vote, tok) values (gid, vote, nullif(left(coalesce(tok, ''), 64), ''));
  update docs set data = jsonb_set(data, array[vote], to_jsonb(coalesce((data ->> vote)::numeric, 0) + 1)), updated_at = now()
    where collection = 'rotation' and id = gid;
  return true;
end $$;
revoke all on function public.rate_guest(text, text, text) from public;
grant execute on function public.rate_guest(text, text, text) to anon, authenticated;

create or replace function public.unrate_guest(gid text, tok text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if coalesce(tok, '') !~ '^[A-Za-z0-9]{16,64}$' then return false; end if;
  delete from guest_votes where id = (
    select id from guest_votes where guest_id = gid and guest_votes.tok = unrate_guest.tok and at > now() - interval '15 minutes' order by at desc limit 1
  ) returning vote into v;
  if v is null then return false; end if;
  update docs set data = jsonb_set(data, array[v], to_jsonb(greatest(coalesce((data ->> v)::numeric, 0) - 1, 0))), updated_at = now()
    where collection = 'rotation' and id = gid;
  return true;
end $$;
revoke all on function public.unrate_guest(text, text) from public;
grant execute on function public.unrate_guest(text, text) to anon, authenticated;

-- ===================== Sloth Sprint leaderboard (hidden game) =====================
create table if not exists public.game_scores (
  user_id uuid primary key default auth.uid(),
  name text default '',
  best int not null default 0,
  beans int not null default 0,
  at timestamptz default now()
);
alter table public.game_scores enable row level security;
drop policy if exists "staff read scores" on public.game_scores;
create policy "staff read scores" on public.game_scores for select using (public.is_staff());

-- Saves a score, keeping each person's best.
create or replace function public.submit_score(sc int, bn int, nm text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() or sc < 0 or sc > 1000000 then return; end if;
  insert into game_scores (user_id, name, best, beans, at) values (auth.uid(), left(coalesce(nm, ''), 40), sc, greatest(bn, 0), now())
  on conflict (user_id) do update set name = excluded.name,
    beans = case when excluded.best > game_scores.best then excluded.beans else game_scores.beans end,
    at = case when excluded.best > game_scores.best then now() else game_scores.at end,
    best = greatest(game_scores.best, excluded.best);
end $$;
revoke all on function public.submit_score(int, int, text) from public;
grant execute on function public.submit_score(int, int, text) to authenticated;

-- ===================== Admin "Reset password" on the Team page =====================
-- Removes a teammate's login (not their team membership or any data) so they can "Create your password" again.
create or replace function public.reset_login(em text) returns boolean
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then return false; end if;
  if lower(em) = lower(auth.jwt() ->> 'email') then return false; end if;
  if not exists (select 1 from public.staff where lower(email) = lower(em)) then return false; end if;
  delete from auth.users where lower(email) = lower(em);
  return true;
end $$;
revoke all on function public.reset_login(text) from public;
grant execute on function public.reset_login(text) to authenticated;

-- ===================== Guest passport (customer QR page) =====================
-- Customers' stamps live on their own phone. If they choose "Make my private link", a copy is kept here
-- under a long random code so the same link works on another phone. No names or emails, and nothing here
-- can reach HQ data: the table has no policies, so it's only reachable through the two functions below.
create table if not exists public.passports (
  code text primary key check (code ~ '^[A-Za-z0-9]{20,64}$'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
alter table public.passports enable row level security;

create or replace function public.get_passport(c text) returns jsonb
language sql security definer set search_path = public as $$
  select data from passports where code = c and c ~ '^[A-Za-z0-9]{20,64}$'
$$;
create or replace function public.save_passport(c text, d jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if c !~ '^[A-Za-z0-9]{20,64}$' or d is null or pg_column_size(d) > 60000 then return false; end if;
  insert into passports (code, data, updated_at) values (c, d, now())
  on conflict (code) do update set data = excluded.data, updated_at = now();
  return true;
end $$;
revoke all on function public.get_passport(text) from public;
revoke all on function public.save_passport(text, jsonb) from public;
grant execute on function public.get_passport(text) to anon, authenticated;
grant execute on function public.save_passport(text, jsonb) to anon, authenticated;

-- ===================== Customer comments (QR page) =====================
-- Optional short comments customers leave on a guest coffee. Only staff can read or delete them;
-- customers can only add one through comment_guest(), which checks the guest is on today and limits spam.
create table if not exists public.guest_comments (
  id bigint generated always as identity primary key,
  guest_id text not null,
  body text not null check (char_length(body) between 1 and 400),
  vote text,
  tok text,
  at timestamptz default now()
);
alter table public.guest_comments enable row level security;
drop policy if exists "staff read comments" on public.guest_comments;
create policy "staff read comments" on public.guest_comments for select using (public.is_staff());
drop policy if exists "staff delete comments" on public.guest_comments;
create policy "staff delete comments" on public.guest_comments for delete using (public.is_staff());

create or replace function public.comment_guest(gid text, body text, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare d text := to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD'); b text := btrim(coalesce(body, '')); n int; v text;
begin
  if char_length(b) < 2 or char_length(b) > 400 then return false; end if;
  if not exists (
    select 1 from public_menu m, jsonb_array_elements(coalesce(m.data -> 'guests', '[]'::jsonb)) g
    where m.id = 1 and g ->> 'id' = gid and g ->> 'start' <= d and g ->> 'end' >= d
  ) then return false; end if;
  select count(*) into n from guest_comments where guest_id = gid and at > now() - interval '1 day';
  if n >= 150 then return false; end if;
  if coalesce(tok, '') <> '' then
    select count(*) into n from guest_comments where guest_comments.tok = comment_guest.tok and at > now() - interval '1 day';
    if n >= 3 then return false; end if;
    select vote into v from guest_votes where guest_votes.tok = comment_guest.tok and guest_id = gid order by at desc limit 1;
  end if;
  insert into guest_comments (guest_id, body, vote, tok) values (gid, b, v, nullif(left(coalesce(tok, ''), 64), ''));
  return true;
end $$;
revoke all on function public.comment_guest(text, text, text) from public;
grant execute on function public.comment_guest(text, text, text) to anon, authenticated;

-- ===================== Customer extras (QR page) =====================
-- Taste-note game: which notes customers picked for a guest coffee. Staff read only; customers add via taste_guest().
create table if not exists public.guest_tastes (
  id bigint generated always as identity primary key,
  guest_id text not null,
  notes text[] not null,
  hits int not null default 0,
  tok text,
  at timestamptz default now()
);
alter table public.guest_tastes enable row level security;
drop policy if exists "staff read tastes" on public.guest_tastes;
create policy "staff read tastes" on public.guest_tastes for select using (public.is_staff());
drop policy if exists "staff delete tastes" on public.guest_tastes;
create policy "staff delete tastes" on public.guest_tastes for delete using (public.is_staff());

create or replace function public.taste_guest(gid text, picks text[], hits int default 0, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare d text := to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD'); n int; clean text[];
begin
  select array_agg(left(btrim(x), 40)) into clean from unnest(coalesce(picks, '{}')) x where char_length(btrim(x)) between 1 and 40;
  if clean is null or array_length(clean, 1) > 5 then return false; end if;
  if not exists (
    select 1 from public_menu m, jsonb_array_elements(coalesce(m.data -> 'guests', '[]'::jsonb)) g
    where m.id = 1 and g ->> 'id' = gid and g ->> 'start' <= d and g ->> 'end' >= d
  ) then return false; end if;
  select count(*) into n from guest_tastes where guest_id = gid and at > now() - interval '1 day';
  if n >= 300 then return false; end if;
  if coalesce(tok, '') <> '' then
    select count(*) into n from guest_tastes where guest_tastes.tok = taste_guest.tok and guest_id = gid;
    if n >= 1 then return false; end if;
  end if;
  insert into guest_tastes (guest_id, notes, hits, tok) values (gid, clean, greatest(0, least(coalesce(hits, 0), 5)), nullif(left(coalesce(tok, ''), 64), ''));
  return true;
end $$;
revoke all on function public.taste_guest(text, text[], int, text) from public;
grant execute on function public.taste_guest(text, text[], int, text) to anon, authenticated;

-- Crowd tasting summary for the QR page: counts only, no tokens or times.
create or replace function public.guest_taste_summary(gid text) returns jsonb
language sql security definer stable set search_path = public as $$
  select jsonb_build_object('n', (select count(*) from guest_tastes where guest_id = gid),
    'c', coalesce((select jsonb_object_agg(k, v) from (select x as k, count(*) as v from guest_tastes, unnest(notes) x where guest_id = gid group by x order by v desc limit 12) t), '{}'::jsonb));
$$;
revoke all on function public.guest_taste_summary(text) from public;
grant execute on function public.guest_taste_summary(text) to anon, authenticated;

-- Sloth Sprint customer leaderboard, kept apart from the team's game_scores.
create table if not exists public.guest_scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 30),
  score int not null check (score between 0 and 200000),
  tok text not null,
  at timestamptz default now()
);
create unique index if not exists guest_scores_tok on public.guest_scores (tok);
alter table public.guest_scores enable row level security;
drop policy if exists "staff delete guest scores" on public.guest_scores;
create policy "staff delete guest scores" on public.guest_scores for delete using (public.is_staff());
drop policy if exists "staff read guest scores" on public.guest_scores;
create policy "staff read guest scores" on public.guest_scores for select using (public.is_staff());

create or replace function public.submit_guest_score(nm text, sc int, tok text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n text := left(regexp_replace(btrim(coalesce(nm, '')), '[<>[:cntrl:]]', '', 'g'), 30);
begin
  if char_length(coalesce(tok, '')) < 16 or sc is null or sc < 0 or sc > 200000 then return false; end if;
  if n = '' then n := 'Mystery Sloth'; end if;
  insert into guest_scores (name, score, tok) values (n, sc, left(tok, 64))
  on conflict (tok) do update set score = greatest(guest_scores.score, excluded.score), name = excluded.name, at = now();
  return true;
end $$;
revoke all on function public.submit_guest_score(text, int, text) from public;
grant execute on function public.submit_guest_score(text, int, text) to anon, authenticated;

create or replace function public.guest_board() returns table (name text, score int)
language sql security definer set search_path = public stable as $$
  select name, score from guest_scores order by score desc, at asc limit 10
$$;
revoke all on function public.guest_board() from public;
grant execute on function public.guest_board() to anon, authenticated;
-- ===================== Pourover menu (customer QR page, ?pour) =====================
-- Lets customers vote, comment and share a tasting for coffees on the pourover menu, not just today's guests.
-- Pourover coffees are stock items marked "On the pourover menu" in HQ; they're published in public_menu.data.pour.
create or replace function public.menu_item_live(gid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public_menu m, jsonb_array_elements(coalesce(m.data -> 'guests', '[]'::jsonb)) g
    where m.id = 1 and g ->> 'id' = gid
      and g ->> 'start' <= to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD')
      and g ->> 'end' >= to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD')
  ) or exists (
    select 1 from public_menu m, jsonb_array_elements(coalesce(m.data -> 'pour', '[]'::jsonb)) p
    where m.id = 1 and p ->> 'id' = gid
  )
$$;
revoke all on function public.menu_item_live(text) from public;

create or replace function public.rate_guest(gid text, vote text, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if vote not in ('up', 'down') then return false; end if;
  if not menu_item_live(gid) then return false; end if;
  select count(*) into n from guest_votes where guest_id = gid and at > now() - interval '1 day';
  if n >= 400 then return false; end if;
  insert into guest_votes (guest_id, vote, tok) values (gid, vote, nullif(left(coalesce(tok, ''), 64), ''));
  update docs set data = jsonb_set(data, array[vote], to_jsonb(coalesce((data ->> vote)::numeric, 0) + 1)), updated_at = now()
    where collection in ('rotation', 'stock') and id = gid;
  return true;
end $$;
revoke all on function public.rate_guest(text, text, text) from public;
grant execute on function public.rate_guest(text, text, text) to anon, authenticated;

create or replace function public.unrate_guest(gid text, tok text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if coalesce(tok, '') !~ '^[A-Za-z0-9]{16,64}$' then return false; end if;
  delete from guest_votes where id = (
    select id from guest_votes where guest_id = gid and guest_votes.tok = unrate_guest.tok and at > now() - interval '15 minutes' order by at desc limit 1
  ) returning vote into v;
  if v is null then return false; end if;
  update docs set data = jsonb_set(data, array[v], to_jsonb(greatest(coalesce((data ->> v)::numeric, 0) - 1, 0))), updated_at = now()
    where collection in ('rotation', 'stock') and id = gid;
  return true;
end $$;
revoke all on function public.unrate_guest(text, text) from public;
grant execute on function public.unrate_guest(text, text) to anon, authenticated;

create or replace function public.comment_guest(gid text, body text, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(body, '')); n int; v text;
begin
  if char_length(b) < 2 or char_length(b) > 400 then return false; end if;
  if not menu_item_live(gid) then return false; end if;
  select count(*) into n from guest_comments where guest_id = gid and at > now() - interval '1 day';
  if n >= 150 then return false; end if;
  if coalesce(tok, '') <> '' then
    select count(*) into n from guest_comments where guest_comments.tok = comment_guest.tok and at > now() - interval '1 day';
    if n >= 3 then return false; end if;
    select vote into v from guest_votes where guest_votes.tok = comment_guest.tok and guest_id = gid order by at desc limit 1;
  end if;
  insert into guest_comments (guest_id, body, vote, tok) values (gid, b, v, nullif(left(coalesce(tok, ''), 64), ''));
  return true;
end $$;
revoke all on function public.comment_guest(text, text, text) from public;
grant execute on function public.comment_guest(text, text, text) to anon, authenticated;

create or replace function public.taste_guest(gid text, picks text[], hits int default 0, tok text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; clean text[];
begin
  select array_agg(left(btrim(x), 40)) into clean from unnest(coalesce(picks, '{}')) x where char_length(btrim(x)) between 1 and 40;
  if clean is null or array_length(clean, 1) > 5 then return false; end if;
  if not menu_item_live(gid) then return false; end if;
  select count(*) into n from guest_tastes where guest_id = gid and at > now() - interval '1 day';
  if n >= 300 then return false; end if;
  if coalesce(tok, '') <> '' then
    select count(*) into n from guest_tastes where guest_tastes.tok = taste_guest.tok and guest_id = gid;
    if n >= 1 then return false; end if;
  end if;
  insert into guest_tastes (guest_id, notes, hits, tok) values (gid, clean, greatest(0, least(coalesce(hits, 0), 5)), nullif(left(coalesce(tok, ''), 64), ''));
  return true;
end $$;
revoke all on function public.taste_guest(text, text[], int, text) from public;
grant execute on function public.taste_guest(text, text[], int, text) to anon, authenticated;
-- Sloth HQ: lets tills sign up for "pourover ready" push notifications. Safe to run more than once.
alter table public.push_subs add column if not exists pour boolean not null default false;

-- Newer additions (roles, sloth avatars, message board) live in supabase/migrations/.
-- They run automatically on merge via .github/workflows/db.yml; run them after this file on a fresh project.
