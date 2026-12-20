-- Sloth HQ: a fixed Admin role (everything on, can't be edited) and a Till role. Safe to run more than once.
alter table public.roles add column if not exists locked boolean not null default false;

drop trigger if exists roles_lock on public.roles;
insert into public.roles (key,label,rank,perms,locked) values
  ('admin','Admin',110,'{team,settings,plan,delete,announce,assign,stock_orders,moderate,shift_push}',true)
on conflict (key) do update set label='Admin', rank=110, perms=excluded.perms, locked=true;
insert into public.roles (key,label,rank,perms) values ('till','Till',10,'{}') on conflict (key) do nothing;

-- Locked roles can't be edited or deleted
create or replace function public.roles_lock() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  if old.locked then raise exception 'The % role is fixed and can’t be changed', old.label; end if;
  if tg_op = 'UPDATE' and new.locked then raise exception 'Only the Admin role is fixed'; end if;
  return coalesce(new, old);
end $$;
create trigger roles_lock before update or delete on public.roles for each row execute function public.roles_lock();

-- Whoever holds Admin keeps it: nobody can change or remove them. Only an Admin can make someone else Admin
-- (or, while nobody is Admin yet, anyone who can manage the team can claim it).
create or replace function public.staff_role_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := lower(auth.jwt() ->> 'email');
begin
  if new.role is null or not exists (select 1 from roles where key = new.role) then new.role := 'barista'; end if;
  if auth.uid() is not null then
    if tg_op = 'UPDATE' and old.role = 'admin' and new.role is distinct from 'admin' then raise exception 'Admins can’t be changed'; end if;
    if new.role = 'admin' and (tg_op = 'INSERT' or old.role is distinct from 'admin') then
      if exists (select 1 from staff where role = 'admin') then
        if not exists (select 1 from staff where lower(email) = me and role = 'admin') then raise exception 'Only an Admin can make someone Admin'; end if;
      elsif not public.has_perm('team') then raise exception 'Only people who manage the team can claim Admin'; end if;
    end if;
  end if;
  new.is_admin := exists (select 1 from roles where key = new.role and 'team' = any(perms));
  return new;
end $$;

create or replace function public.staff_admin_keep() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and old.role = 'admin' then raise exception 'Admins can’t be removed'; end if;
  return old;
end $$;
drop trigger if exists staff_admin_keep on public.staff;
create trigger staff_admin_keep before delete on public.staff for each row execute function public.staff_admin_keep();
