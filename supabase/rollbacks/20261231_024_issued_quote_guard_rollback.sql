-- Rolls back 20261231_024_issued_quote_guard.sql. The details kept on issued quotes and the lines' links to their
-- components are lost; quotes, lines and prices stay as they are. One transaction.
begin;
drop function public.fill_quote(uuid, jsonb);
drop view public.quote_list, public.quote_line_list;
create or replace function private.quote_line_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
  v_src record;
  v_res record;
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
      select s.list_price, s.price, s.price_reason, s.price_changed_by, s.price_changed_at, s.item_code, s.item_name,
             s.unit_name, s.color_id, s.supplier_id, s.color_name, s.supplier_name, s.price_row_id, s.supplier_method,
             s.price_includes_tax, s.price_tax_rate, s.net_price, nq.pricing into v_src
      from public.quote_lines s
      join public.quotes sq on sq.id = s.quote_id
      join public.quotes nq on nq.id = new.quote_id
      where s.id = new.source_line_id and s.material_id = new.material_id and sq.status = 'issued'
        and sq.company_id = nq.company_id and sq.number = nq.number;
      if not found then
        raise exception 'source line is not from this quote' using errcode = 'P0001';
      end if;
      if v_src.pricing = 'kept' then
        -- the old line exactly as it was, snapshot included
        new.list_price := v_src.list_price;
        new.price := v_src.price;
        new.price_reason := v_src.price_reason;
        new.price_changed_by := v_src.price_changed_by;
        new.price_changed_at := v_src.price_changed_at;
        new.item_code := v_src.item_code;
        new.item_name := v_src.item_name;
        new.unit_name := v_src.unit_name;
        new.color_id := v_src.color_id;
        new.supplier_id := v_src.supplier_id;
        new.color_name := v_src.color_name;
        new.supplier_name := v_src.supplier_name;
        new.price_row_id := v_src.price_row_id;
        new.supplier_method := v_src.supplier_method;
        new.price_includes_tax := v_src.price_includes_tax;
        new.price_tax_rate := v_src.price_tax_rate;
        new.net_price := v_src.net_price;
        return new;
      end if;
      -- priced at today's list: nothing of the old price is carried over
      new.price := null;
    end if;
    select * into v_res from private.resolve_price(new.material_id, new.color_id, new.supplier_id);
    new.list_price := v_res.rp_price;
    new.price_row_id := v_res.rp_id;
    new.supplier_id := v_res.rp_supplier;
    new.supplier_method := v_res.rp_method;
    new.price_includes_tax := v_res.rp_includes_tax;
    new.price_tax_rate := v_res.rp_rate;
    if not (select m.price_varies_by_color from public.materials m where m.id = new.material_id) then
      new.color_id := null;
    end if;
    select m.code, m.name, u.name into new.item_code, new.item_name, new.unit_name
    from public.materials m join public.units u on u.id = m.purchase_unit_id where m.id = new.material_id;
    new.color_name := (select c.name from public.colors c where c.id = new.color_id);
    new.supplier_name := (select s.name from public.suppliers s where s.id = new.supplier_id);
    new.price := coalesce(new.price, new.list_price);
  else
    new.list_price := old.list_price;
    new.material_id := old.material_id;
    new.quote_id := old.quote_id;
    new.company_id := old.company_id;
    new.source_line_id := old.source_line_id;
    new.color_id := old.color_id;
    new.supplier_id := old.supplier_id;
    new.item_code := old.item_code;
    new.item_name := old.item_name;
    new.unit_name := old.unit_name;
    new.color_name := old.color_name;
    new.supplier_name := old.supplier_name;
    new.price_row_id := old.price_row_id;
    new.supplier_method := old.supplier_method;
    new.price_includes_tax := old.price_includes_tax;
    new.price_tax_rate := old.price_tax_rate;
    if new.price = old.price and new.price_reason is not distinct from old.price_reason then
      -- price and reason untouched (only the quantity changed): the record of the price stays as it was
      new.price_changed_by := old.price_changed_by;
      new.price_changed_at := old.price_changed_at;
      new.net_price := old.net_price;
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
  new.net_price := case when new.price_includes_tax then round(new.price / (1 + new.price_tax_rate / 100), 4)
                        else new.price end;
  return new;
end;
$$;
create or replace function private.check_quote_input() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
  q public.quotes;
  e jsonb;
  n numeric;
begin
  select * into q from public.quotes where id = v_quote;
  if q.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  select x into e from jsonb_array_elements(coalesce(q.model_snapshot -> 'variables', '[]'::jsonb)) x
  where x ->> 'variable_id' = new.variable_id::text and x ->> 'source' = 'input' and x ->> 'size_role' is null;
  if e is null then
    raise exception 'not an input of this quote''s model' using errcode = 'check_violation';
  end if;
  perform private.assert_variable_value(new.variable_id, new.value);
  if e ->> 'kind' = 'choice' then
    return new;
  end if;
  n := new.value::numeric;
  if (e ->> 'min' is not null and n < (e ->> 'min')::numeric) or (e ->> 'max' is not null and n > (e ->> 'max')::numeric) then
    raise exception 'value is outside the model limits' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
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
drop function private.fill_basis(uuid);
drop function private.quote_details(uuid, uuid);
alter table public.quote_lines drop column component_id, drop column filled_for;
alter table public.quotes drop column issued_details;
create view public.quote_list with (security_invoker = true) as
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
create view public.quote_line_list with (security_invoker = true) as
select l.id, l.quote_id, l.material_id, l.item_code as code, l.item_name as name, l.unit_name as unit, l.quantity,
       l.list_price, l.price, l.price_reason, l.price_changed_at, p.full_name as price_changed_by_name,
       l.quantity * l.price as amount, l.created_at,
       l.color_name, l.supplier_name, l.supplier_method, l.price_includes_tax, l.quantity * l.net_price as net_amount,
       coalesce((select np.id from public.material_prices np
                 where np.material_id = l.material_id and np.color_id is not distinct from l.color_id
                   and np.supplier_id is not distinct from l.supplier_id and np.valid_from <= current_date
                 order by np.valid_from desc, np.created_at desc limit 1) is distinct from l.price_row_id
               and (select q.status from public.quotes q where q.id = l.quote_id) = 'draft', false) as price_changed
from public.quote_lines l
left join public.profiles p on p.id = l.price_changed_by;
delete from supabase_migrations.schema_migrations where name in ('20261231_024_issued_quote_guard', '024_issued_quote_guard');
commit;
