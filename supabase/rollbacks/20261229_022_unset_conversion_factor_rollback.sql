-- Rolls back 20261229_022_unset_conversion_factor.sql. It stops, changing nothing, while an item still has no factor:
-- set those from the item's screen first (a made-up 1 would count one metre as a whole roll). One transaction.
begin;

create or replace function private.resolve_price(p_item uuid, p_color uuid, p_supplier uuid)
returns table (rp_id uuid, rp_price numeric, rp_supplier uuid, rp_method text, rp_includes_tax boolean, rp_rate numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  it public.materials;
  st public.company_settings;
  v_color uuid;
  rule text;
  r record;
begin
  select * into it from public.materials where id = p_item;
  select * into st from public.company_settings where company_id = it.company_id;
  if it.price_varies_by_color then
    if p_color is null then
      raise exception 'choose a colour' using errcode = 'P0001';
    end if;
    v_color := p_color;
  end if;
  if p_supplier is not null then
    if not coalesce(st.allow_manual_supplier, true) then
      raise exception 'choosing the supplier by hand is not allowed' using errcode = 'P0001';
    end if;
    select * into r from private.current_candidates(p_item, v_color) c where c.c_supplier = p_supplier;
    if not found then
      raise exception 'supplier has no price' using errcode = 'P0001';
    end if;
    return query select r.c_id, r.c_price, r.c_supplier, 'manual', r.c_includes_tax, r.c_rate;
    return;
  end if;
  foreach rule in array coalesce(st.supplier_rules, '{}') loop
    if rule = 'default' then
      select * into r from private.current_candidates(p_item, v_color) c
      where c.c_supplier = it.default_supplier_id;
    elsif rule = 'lowest' then
      select * into r from private.current_candidates(p_item, v_color) c
      where c.c_supplier is not null
      order by c.c_net, (c.c_supplier is not distinct from it.default_supplier_id) desc, c.c_supplier
      limit 1;
    else
      continue;
    end if;
    if found then
      return query select r.c_id, r.c_price, r.c_supplier, rule, r.c_includes_tax, r.c_rate;
      return;
    end if;
  end loop;
  select * into r from private.current_candidates(p_item, v_color) c where c.c_supplier is null;
  if found then
    return query select r.c_id, r.c_price, r.c_supplier, 'general', r.c_includes_tax, r.c_rate;
    return;
  end if;
  if exists (select 1 from private.current_candidates(p_item, v_color)) then
    raise exception 'choose a supplier' using errcode = 'P0001';
  end if;
  if v_color is not null then
    raise exception 'colour has no price' using errcode = 'P0001';
  end if;
  raise exception 'material has no price' using errcode = 'P0001';
end;
$$;

drop trigger one_unit_factor on public.materials;
drop function private.one_unit_factor();
alter table public.materials
  drop constraint materials_factor_or_two_units,
  alter column conversion_factor set not null,
  alter column conversion_factor set default 1;

delete from supabase_migrations.schema_migrations where name in ('20261229_022_unset_conversion_factor', '022_unset_conversion_factor');

commit;
