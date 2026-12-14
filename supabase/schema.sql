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
