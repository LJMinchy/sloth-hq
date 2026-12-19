-- Sloth HQ: lets tills sign up for "pourover ready" push notifications. Safe to run more than once.
alter table public.push_subs add column if not exists pour boolean not null default false;
