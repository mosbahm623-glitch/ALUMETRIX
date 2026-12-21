-- Rolls back 20261225_017_window_count_total.sql: totals and tax lines go back to the one-window figures (the count
-- changes no figure again). Quotes issued in the meantime keep the tax lines they stored (times their count); check
-- them by hand if any had more than one window. One transaction.
begin;

create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) as net_total,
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
select q.id, t.name, t.rate, n.net, round(n.net * t.rate / 100, 2)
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
    insert into public.quote_taxes (company_id, quote_id, tax_id, name, rate, base, amount)
    select old.company_id, old.id, t.id, t.name, t.rate, n.net, round(n.net * t.rate / 100, 2)
    from public.taxes t
    join public.company_settings s on s.company_id = t.company_id and s.taxes_enabled,
    lateral (select coalesce(sum(l.quantity * l.net_price), 0) as net from public.quote_lines l where l.quote_id = old.id) n
    where t.company_id = old.company_id and t.is_active and t.auto_apply;
  end if;
  return new;
end;
$$;


delete from supabase_migrations.schema_migrations where name in ('20261225_017_window_count_total', 'window_count_total');

commit;
