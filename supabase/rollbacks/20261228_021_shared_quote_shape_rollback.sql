-- Rolls back 20261228_021_shared_quote_shape.sql: the customer's link stops getting the shape (the app then shows a
-- general drawing). No data is touched. One transaction.
begin;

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
                       from public.quote_tax_list x where x.quote_id = v_share.quote_id), '[]'::jsonb));
end;
$$;

delete from supabase_migrations.schema_migrations where name in ('20261228_021_shared_quote_shape', 'shared_quote_shape');

commit;
