-- The number of leaves of the quote's window or door, typed on the quote for its drawing.
--   * quotes.sash_count: optional; empty means "as the quote's own model copy says". No price or quantity reads it;
--   * a new version keeps it; an issued quote is locked, so its number never changes;
--   * the customer's link also gets what the drawing needs: product type, opening method and number of leaves.
-- No existing row is changed. Apply it BEFORE the app that reads it. Roll back: see the rollbacks folder.
-- One transaction.

begin;

alter table public.quotes add column sash_count integer check (sash_count between 1 and 12);

-- the same list as before, then the number of leaves (added at the end)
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
       q.model_id, wm.name as model_name, q.model_snapshot, q.sash_count
from public.quotes q
join public.customers c on c.id = q.customer_id
left join public.window_models wm on wm.id = q.model_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

-- the same as before, and the number of leaves goes with the version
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
  perform set_config('alumetrix.snapshot_mode', 'keep', true);
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count,
                             notes, pricing, model_id, model_snapshot, sash_count)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing, v_old.model_id, v_old.model_snapshot,
         v_old.sash_count
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  perform set_config('alumetrix.snapshot_mode', '', true);
  insert into public.quote_input_values (company_id, quote_id, variable_id, value)
  select i.company_id, v_new, i.variable_id, i.value from public.quote_input_values i where i.quote_id = p_quote;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, source_line_id, color_id, supplier_id)
  select l.company_id, v_new, l.material_id, l.quantity, l.id, l.color_id,
         case when l.supplier_method = 'manual' then l.supplier_id end
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;

-- the same as before, and the shape for the drawing
create or replace function public.shared_quote(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_share public.quote_shares;
  v_quote record;
begin
  select * into v_share from public.quote_shares where token = p_token and revoked_at is null;
  if v_share.id is null then
    return jsonb_build_object('status', 'missing');
  end if;
  if v_share.expires_at is not null and v_share.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  select * into v_quote from public.quote_list where id = v_share.quote_id;
  return jsonb_build_object(
    'status', 'ok',
    'company', (select c.name from public.companies c where c.id = v_share.company_id),
    'info', (select jsonb_build_object('company_phone', s.company_phone, 'company_address', s.company_address,
                                       'tax_number', s.tax_number, 'quote_terms', s.quote_terms)
             from public.company_settings s where s.company_id = v_share.company_id),
    'customer', (select jsonb_build_object('name', c.name, 'phone', c.phone, 'address', c.address)
                 from public.customers c where c.id = v_quote.customer_id),
    'quote', jsonb_build_object(
      'number', v_quote.number, 'version', v_quote.version, 'customer_name', v_quote.customer_name,
      'window_name', v_quote.window_name, 'width_cm', v_quote.width_cm, 'height_cm', v_quote.height_cm,
      'window_count', v_quote.window_count, 'notes', v_quote.notes, 'status', v_quote.status,
      'issued_at', v_quote.issued_at, 'created_at', v_quote.created_at, 'net_total', v_quote.net_total,
      'tax_total', v_quote.tax_total, 'price_display', v_quote.price_display),
    'taxes', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'rate', x.rate, 'base', x.base,
                                                           'amount', x.amount) order by x.name)
                       from public.quote_tax_list x where x.quote_id = v_share.quote_id), '[]'::jsonb),
    'shape', jsonb_build_object(
      'product', v_quote.model_snapshot #>> '{model,product_type,name}',
      'opening', v_quote.model_snapshot #>> '{model,opening_type,name}',
      'sashes', coalesce(v_quote.sash_count::text,
                         (select v ->> 'value' from jsonb_array_elements(v_quote.model_snapshot -> 'variables') v
                          where v ->> 'code' = 'sash_count'))));
end;
$$;

commit;
