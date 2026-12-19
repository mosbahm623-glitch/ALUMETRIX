-- Security fixes (phase 0). The record of who did what is written only by the database, never taken from the app:
-- who added a customer, a price or a quote; who changed a line's price and when, also when a new version copies it.
-- A stopped material can't be put on a quote. Someone who must change their password sees nothing until they do,
-- and the flag clears only when the password really changes.
-- Safe to run again: every statement replaces or skips what is already there, and the whole file is one transaction.

begin;

-- ===== who added the row: always the signed-in person, and it never changes afterwards =====
create or replace function private.stamp_created_by() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;
revoke execute on function private.stamp_created_by() from public, anon, authenticated;
create or replace trigger stamp_created_by before insert or update on public.customers
  for each row execute function private.stamp_created_by();
create or replace trigger stamp_created_by before insert or update on public.material_prices
  for each row execute function private.stamp_created_by();
create or replace trigger stamp_created_by before insert or update on public.quotes
  for each row execute function private.stamp_created_by();

-- ===== lines: who changed the price comes only from the database =====
-- A line copied into a new version points at the line it came from, so the database (not the app) carries over the
-- changed price with its reason, who changed it and when.
alter table public.quote_lines add column if not exists source_line_id uuid references public.quote_lines (id);
create index if not exists quote_lines_source_idx on public.quote_lines (source_line_id);

create or replace function private.quote_line_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
  v_src record;
begin
  if (select q.status from public.quotes q where q.id = v_quote) = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' then
    if not coalesce((select m.is_active from public.materials m where m.id = new.material_id), false) then
      raise exception 'material is stopped' using errcode = 'P0001';
    end if;
    select cp.price into new.list_price
    from public.material_prices cp
    where cp.material_id = new.material_id and cp.valid_from <= current_date
    order by cp.valid_from desc, cp.created_at desc
    limit 1;
    if new.list_price is null then
      raise exception 'material has no price' using errcode = 'P0001';
    end if;
    if new.source_line_id is null then
      new.price := coalesce(new.price, new.list_price);
    else
      -- only a line of an issued earlier version of the same quote, for the same material
      select s.price, s.price_reason, s.price_changed_by, s.price_changed_at into v_src
      from public.quote_lines s
      join public.quotes sq on sq.id = s.quote_id
      join public.quotes nq on nq.id = new.quote_id
      where s.id = new.source_line_id and s.material_id = new.material_id and sq.status = 'issued'
        and sq.company_id = nq.company_id and sq.number = nq.number;
      if not found then
        raise exception 'source line is not from this quote' using errcode = 'P0001';
      end if;
      new.price := case when v_src.price_reason is null then new.list_price else v_src.price end;
      new.price_reason := v_src.price_reason;
    end if;
  else
    new.list_price := old.list_price;
    new.material_id := old.material_id;
    new.quote_id := old.quote_id;
    new.company_id := old.company_id;
    new.source_line_id := old.source_line_id;
  end if;
  if new.price = new.list_price then
    new.price_reason := null;
    new.price_changed_by := null;
    new.price_changed_at := null;
  elsif tg_op = 'INSERT' and new.source_line_id is not null then
    new.price_changed_by := v_src.price_changed_by;
    new.price_changed_at := v_src.price_changed_at;
  elsif tg_op = 'INSERT' or new.price is distinct from old.price or new.price_reason is distinct from old.price_reason then
    new.price_changed_by := auth.uid();
    new.price_changed_at := now();
  else
    new.price_changed_by := old.price_changed_by;
    new.price_changed_at := old.price_changed_at;
  end if;
  return new;
end;
$$;

create or replace function public.new_quote_version(p_quote uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.quotes;
  v_new uuid;
begin
  select * into v_old from public.quotes where id = p_quote;
  if v_old.id is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count, notes)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, source_line_id)
  select l.company_id, v_new, l.material_id, l.quantity, l.id
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;

-- ===== must change password: no rights until the password really changes =====
-- Every page right goes through my_role, so a person who still has the temporary password gets none.
create or replace function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role
  from public.profiles p join public.companies c on c.id = p.company_id
  where p.id = (select auth.uid()) and p.is_active and c.is_active and not p.must_change_password;
$$;

-- The flag clears when the sign-in service saves a new password, not when the app says so.
create or replace function private.password_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set must_change_password = false where id = new.id and must_change_password;
  return null;
end;
$$;
revoke execute on function private.password_saved() from public, anon, authenticated;
create or replace trigger password_saved after update of encrypted_password on auth.users
  for each row when (new.encrypted_password is distinct from old.encrypted_password)
  execute function private.password_saved();

drop function if exists public.password_changed();

commit;
