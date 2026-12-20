-- Sloth HQ: roles, sloth avatars and the team message board. Safe to run more than once.
-- Applied automatically by .github/workflows/db.yml when merged (or paste into Supabase > SQL Editor).

-- ROLES: each role has a list of permissions. Admin roles (with 'team') can change them from the app.
create table if not exists public.roles (
  key text primary key,
  label text not null,
  rank int not null default 50,
  perms text[] not null default '{}'
);
insert into public.roles (key,label,rank,perms) values
  ('owner','Owner',100,'{team,settings,plan,delete,announce,assign,stock_orders,moderate,shift_push}'),
  ('manager','Manager',80,'{team,settings,plan,delete,announce,assign,stock_orders,moderate,shift_push}'),
  ('lead','Shift lead',60,'{plan,delete,announce,assign,stock_orders}'),
  ('barista','Barista',40,'{plan,delete,assign}'),
  ('trainee','Trainee',20,'{}')
on conflict (key) do nothing;
update public.roles set perms = array_append(perms,'shift_push') where key in ('owner','manager') and not ('shift_push' = any(perms)) and 'team' = any(perms);
alter table public.roles enable row level security;
drop policy if exists "staff read roles" on public.roles;
create policy "staff read roles" on public.roles for select using (public.is_staff());
drop policy if exists "admin write roles" on public.roles;
create policy "admin write roles" on public.roles for all using (public.is_admin()) with check (public.is_admin());

-- Everyone gets a role. Existing admins become managers, everyone else baristas.
alter table public.staff add column if not exists role text;
update public.staff set role = case when is_admin then 'manager' else 'barista' end where role is null;
alter table public.staff alter column role set default 'barista';

-- is_admin now follows the role (a role with the 'team' permission is an admin role).
create or replace function public.staff_role_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is null or not exists (select 1 from roles where key = new.role) then new.role := 'barista'; end if;
  new.is_admin := exists (select 1 from roles where key = new.role and 'team' = any(perms));
  return new;
end $$;
drop trigger if exists staff_role_sync on public.staff;
create trigger staff_role_sync before insert or update on public.staff for each row execute function public.staff_role_sync();

-- Never leave the team without an admin.
create or replace function public.staff_keep_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from staff) and not exists (select 1 from staff where is_admin) then
    raise exception 'Someone has to stay an admin (Owner or Manager)';
  end if;
  return null;
end $$;
drop trigger if exists staff_keep_admin on public.staff;
create trigger staff_keep_admin after update or delete on public.staff for each statement execute function public.staff_keep_admin();

-- Changing a role's permissions re-syncs everyone's admin flag.
create or replace function public.roles_resync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update staff set role = role;
  return null;
end $$;
drop trigger if exists roles_resync on public.roles;
create trigger roles_resync after insert or update or delete on public.roles for each statement execute function public.roles_resync();

create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s join roles r on r.key = s.role
    where lower(s.email) = lower(auth.jwt() ->> 'email') and p = any(r.perms));
$$;

-- AVATARS + when you last opened the board
alter table public.profiles add column if not exists avatar jsonb;
alter table public.profiles add column if not exists board_seen timestamptz;
-- ON SHIFT: set by "I'm on shift" in the app, or by the Square job from open Square timecards / scheduled shifts
alter table public.profiles add column if not exists on_shift_until timestamptz;
alter table public.profiles add column if not exists shift_src text;

-- Team list for the board: id, name, avatar, role (signed-in staff only)
drop function if exists public.team_list();
create or replace function public.team_list() returns table (id uuid, name text, email text, avatar jsonb, role text, on_shift_until timestamptz, shift_src text)
language sql stable security definer set search_path = public as $$
  select u.id, coalesce(nullif(p.name,''), nullif(s.name,''), split_part(s.email,'@',1)), s.email, p.avatar, s.role, p.on_shift_until, p.shift_src
  from staff s join auth.users u on lower(u.email) = lower(s.email) left join profiles p on p.id = u.id
  where public.is_staff();
$$;

-- MESSAGE BOARD
create table if not exists public.board_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'note' check (kind in ('note','announce','job','stock','kudos','handover')),
  body text not null default '' check (length(body) <= 2000),
  author uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  pinned boolean not null default false,
  assignee uuid references auth.users on delete set null,
  due date,
  item text check (length(item) <= 200),
  qty text check (length(qty) <= 60),
  urgency text,
  status text not null default 'open',
  done_by uuid references auth.users on delete set null,
  done_at timestamptz,
  meta jsonb not null default '{}'::jsonb
);
alter table public.board_posts drop constraint if exists board_posts_kind_check;
alter table public.board_posts add constraint board_posts_kind_check check (kind in ('note','announce','job','stock','kudos','handover'));
create index if not exists board_posts_created on public.board_posts (created_at desc);
create table if not exists public.board_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.board_posts on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists board_replies_post on public.board_replies (post_id);
create table if not exists public.board_reacts (
  post_id uuid not null references public.board_posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  emoji text not null check (length(emoji) <= 16),
  primary key (post_id, user_id, emoji)
);

-- Who may do what on the board (checked in the database, not just hidden in the app)
create or replace function public.board_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- server jobs
  if tg_op = 'INSERT' then
    new.author := auth.uid(); new.created_at := now();
    if (new.kind = 'announce' or new.pinned) and not has_perm('announce') then raise exception 'Your role can’t post announcements'; end if;
    if new.kind = 'job' and new.assignee is not null and new.assignee <> auth.uid() and not has_perm('assign') then raise exception 'Your role can’t give jobs to other people'; end if;
    if new.kind = 'job' and coalesce(new.meta ->> 'shift', '') = 'true' and not has_perm('shift_push') then raise exception 'Only Owners and Managers can send tasks to the shift'; end if;
    new.status := case new.kind when 'stock' then 'requested' else 'open' end;
    return new;
  end if;
  new.author := old.author; new.created_at := old.created_at;
  if new.pinned is distinct from old.pinned and not has_perm('announce') then raise exception 'Your role can’t pin posts'; end if;
  if (new.body is distinct from old.body or new.kind is distinct from old.kind or new.item is distinct from old.item or new.qty is distinct from old.qty)
     and old.author <> auth.uid() and not has_perm('moderate') then raise exception 'Only the person who posted it can edit it'; end if;
  if new.kind = 'announce' and old.kind <> 'announce' and not has_perm('announce') then raise exception 'Your role can’t post announcements'; end if;
  if new.assignee is distinct from old.assignee and new.assignee is distinct from auth.uid()
     and not (old.assignee = auth.uid() and new.assignee is null) and not has_perm('assign') then raise exception 'Your role can’t give jobs to other people'; end if;
  if new.status is distinct from old.status then
    if new.kind = 'stock' and not has_perm('stock_orders') and not (old.author = auth.uid() and new.status = 'cancelled') then raise exception 'Your role can’t update stock requests'; end if;
    if new.kind = 'job' and old.author <> auth.uid() and old.assignee is distinct from auth.uid() and old.assignee is not null and not has_perm('assign') then raise exception 'That job is someone else’s'; end if;
    new.done_by := case when new.status in ('done','arrived','ordered','declined','cancelled') then auth.uid() else null end;
    new.done_at := case when new.done_by is null then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists board_guard on public.board_posts;
create trigger board_guard before insert or update on public.board_posts for each row execute function public.board_guard();

alter table public.board_posts enable row level security;
alter table public.board_replies enable row level security;
alter table public.board_reacts enable row level security;
drop policy if exists "staff read posts" on public.board_posts;
create policy "staff read posts" on public.board_posts for select using (public.is_staff());
drop policy if exists "staff add posts" on public.board_posts;
create policy "staff add posts" on public.board_posts for insert with check (public.is_staff());
drop policy if exists "staff update posts" on public.board_posts;
create policy "staff update posts" on public.board_posts for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists "own or mod delete posts" on public.board_posts;
create policy "own or mod delete posts" on public.board_posts for delete using (public.is_staff() and (author = auth.uid() or public.has_perm('moderate')));

drop policy if exists "staff read replies" on public.board_replies;
create policy "staff read replies" on public.board_replies for select using (public.is_staff());
drop policy if exists "staff add replies" on public.board_replies;
create policy "staff add replies" on public.board_replies for insert with check (public.is_staff() and author = auth.uid());
drop policy if exists "own or mod delete replies" on public.board_replies;
create policy "own or mod delete replies" on public.board_replies for delete using (public.is_staff() and (author = auth.uid() or public.has_perm('moderate')));

drop policy if exists "staff read reacts" on public.board_reacts;
create policy "staff read reacts" on public.board_reacts for select using (public.is_staff());
drop policy if exists "own reacts" on public.board_reacts;
create policy "own reacts" on public.board_reacts for insert with check (public.is_staff() and user_id = auth.uid());
drop policy if exists "own reacts delete" on public.board_reacts;
create policy "own reacts delete" on public.board_reacts for delete using (user_id = auth.uid());

do $$ begin
  begin alter publication supabase_realtime add table public.board_posts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.board_replies; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.board_reacts; exception when duplicate_object then null; end;
end $$;
