-- A new version of an issued quote is priced one of two ways, chosen by the person before it is made:
--   kept:    every line exactly as on the version it came from: price, list price, reason, who changed it and when;
--   current: every line at today's list price, with no changed prices.
-- The version it came from is issued, so it is never touched either way, and each version keeps its own prices.
-- Safe to run again: every statement replaces or skips what is already there, and the whole file is one transaction.

begin;

alter table public.quotes add column if not exists pricing text check (pricing in ('kept', 'current'));
alter table public.quotes drop constraint if exists quotes_pricing_only_on_versions;
alter table public.quotes add constraint quotes_pricing_only_on_versions check (pricing is null or version > 1);

-- how a version was priced never changes after it is made
create or replace function private.quote_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.number is null then
      perform pg_advisory_xact_lock(hashtext('quote-number:' || new.company_id::text));
      select coalesce(max(q.number), 0) + 1 into new.number from public.quotes q where q.company_id = new.company_id;
    end if;
    new.status := 'draft';
    new.issued_at := null;
    new.issued_by := null;
    return new;
  end if;
  if old.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if new.company_id <> old.company_id or new.number <> old.number or new.version <> old.version then
    raise exception 'quote number cannot change' using errcode = 'P0001';
  end if;
  new.pricing := old.pricing;
  if new.status = 'issued' then
    if not exists (select 1 from public.quote_lines l where l.quote_id = old.id) then
      raise exception 'quote has no lines' using errcode = 'P0001';
    end if;
    new.issued_at := now();
    new.issued_by := auth.uid();
  end if;
  return new;
end;
$$;

-- ===== lines =====
-- A line copied into a version priced 'kept' is the old line as it was. Otherwise the price comes from today's list,
-- and a changed price needs a reason; who changed it and when come only from the database.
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
    if new.source_line_id is not null then
      -- only a line of an issued earlier version of the same quote, for the same material
      select s.list_price, s.price, s.price_reason, s.price_changed_by, s.price_changed_at, nq.pricing into v_src
      from public.quote_lines s
      join public.quotes sq on sq.id = s.quote_id
      join public.quotes nq on nq.id = new.quote_id
      where s.id = new.source_line_id and s.material_id = new.material_id and sq.status = 'issued'
        and sq.company_id = nq.company_id and sq.number = nq.number;
      if not found then
        raise exception 'source line is not from this quote' using errcode = 'P0001';
      end if;
      if v_src.pricing = 'kept' then
        new.list_price := v_src.list_price;
        new.price := v_src.price;
        new.price_reason := v_src.price_reason;
        new.price_changed_by := v_src.price_changed_by;
        new.price_changed_at := v_src.price_changed_at;
        return new;
      end if;
      -- priced at today's list: nothing of the old price is carried over
      new.price := null;
    end if;
    select cp.price into new.list_price
    from public.material_prices cp
    where cp.material_id = new.material_id and cp.valid_from <= current_date
    order by cp.valid_from desc, cp.created_at desc
    limit 1;
    if new.list_price is null then
      raise exception 'material has no price' using errcode = 'P0001';
    end if;
    new.price := coalesce(new.price, new.list_price);
  else
    new.list_price := old.list_price;
    new.material_id := old.material_id;
    new.quote_id := old.quote_id;
    new.company_id := old.company_id;
    new.source_line_id := old.source_line_id;
    if new.price = old.price and new.price_reason is not distinct from old.price_reason then
      -- price and reason untouched (only the quantity changed): the record of the price stays as it was
      new.price_changed_by := old.price_changed_by;
      new.price_changed_at := old.price_changed_at;
      return new;
    end if;
  end if;
  if new.price = new.list_price then
    new.price_reason := null;
    new.price_changed_by := null;
    new.price_changed_at := null;
  else
    new.price_changed_by := auth.uid();
    new.price_changed_at := now();
  end if;
  return new;
end;
$$;

-- ===== the new version itself: the person says how to price it =====
drop function if exists public.new_quote_version(uuid);
create or replace function public.new_quote_version(p_quote uuid, p_pricing text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.quotes;
  v_new uuid;
begin
  if p_pricing is null or p_pricing not in ('kept', 'current') then
    raise exception 'choose how to price the new version' using errcode = 'P0001';
  end if;
  select * into v_old from public.quotes where id = p_quote;
  if v_old.id is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count,
                             notes, pricing)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, source_line_id)
  select l.company_id, v_new, l.material_id, l.quantity, l.id
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;
revoke execute on function public.new_quote_version(uuid, text) from public, anon;
grant execute on function public.new_quote_version(uuid, text) to authenticated;

-- the quote list shows how each version was priced
create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing
from public.quotes q
join public.customers c on c.id = q.customer_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines
  from public.quote_lines l where l.quote_id = q.id
) t on true;

commit;
