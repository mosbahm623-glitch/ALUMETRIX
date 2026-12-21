-- The quantities typed on a quote are for ONE window; the quote is for window_count identical windows. So the quote's
-- total, list total, net total and every tax line are the one-window figures times the count. (Before this the count
-- changed no figure; the printed sheet only divided the total by it, so 5 windows showed one fifth of the price.)
-- Three places do the sum: the quote_list view, the tax lines of a draft (quote_tax_list) and the tax lines an issued
-- quote keeps at the moment it is issued (quote_before). The lines themselves stay one-window figures.
-- An issued quote's own tax lines are never touched; no issued quote with more than one window existed when this was
-- made (checked on the real database). Roll back: see the rollbacks folder. The whole file is one transaction.

begin;

create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) * q.window_count as total, coalesce(t.list_total, 0) * q.window_count as list_total,
       coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) * q.window_count as net_total,
       coalesce((select sum(x.amount) from public.quote_tax_list x where x.quote_id = q.id), 0) as tax_total,
       coalesce(q.price_display, (select s.price_display from public.company_settings s where s.company_id = q.company_id),
                'net_plus_tax') as price_display,
       q.model_id, wm.name as model_name, q.model_snapshot
from public.quotes q
join public.customers c on c.id = q.customer_id
left join public.window_models wm on wm.id = q.model_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

create or replace view public.quote_tax_list with (security_invoker = true) as
select x.quote_id, x.name, x.rate, x.base, x.amount from public.quote_taxes x
union all
select q.id, t.name, t.rate, n.net * q.window_count, round(n.net * q.window_count * t.rate / 100, 2)
from public.quotes q
join public.company_settings s on s.company_id = q.company_id and s.taxes_enabled
join public.taxes t on t.company_id = q.company_id and t.is_active and t.auto_apply,
lateral (select coalesce(sum(l.quantity * l.net_price), 0) as net from public.quote_lines l where l.quote_id = q.id) n
where q.status = 'draft';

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
    new.price_display := null;
    return new;
  end if;
  if old.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if new.company_id <> old.company_id or new.number <> old.number or new.version <> old.version then
    raise exception 'quote number cannot change' using errcode = 'P0001';
  end if;
  new.pricing := old.pricing;
  new.price_display := null;
  if new.status = 'issued' then
    if not exists (select 1 from public.quote_lines l where l.quote_id = old.id) then
      raise exception 'quote has no lines' using errcode = 'P0001';
    end if;
    new.issued_at := now();
    new.issued_by := auth.uid();
    select s.price_display into new.price_display from public.company_settings s where s.company_id = old.company_id;
    -- the tax lines are kept for the whole quote: the one-window figure times the windows as they are now
    insert into public.quote_taxes (company_id, quote_id, tax_id, name, rate, base, amount)
    select old.company_id, old.id, t.id, t.name, t.rate, n.net * new.window_count,
           round(n.net * new.window_count * t.rate / 100, 2)
    from public.taxes t
    join public.company_settings s on s.company_id = t.company_id and s.taxes_enabled,
    lateral (select coalesce(sum(l.quantity * l.net_price), 0) as net from public.quote_lines l where l.quote_id = old.id) n
    where t.company_id = old.company_id and t.is_active and t.auto_apply;
  end if;
  return new;
end;
$$;

commit;
