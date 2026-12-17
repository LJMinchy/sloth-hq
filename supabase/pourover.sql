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
