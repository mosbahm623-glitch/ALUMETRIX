-- An item bought in one unit and used in another may wait for its conversion factor (how many usage units are in one it
-- is bought in): empty means "not set yet". Until it is set the item can't go on a quote, so nothing is ever counted
-- with a guessed 1.
--   * materials.conversion_factor may be empty, only when the two units differ, and no longer starts at 1 by itself;
--   * the price of an item with no factor is refused, for a line added by hand and for one filled from a model.
-- No item, price or quote is changed. Roll back: see the rollbacks folder. One transaction.

begin;

alter table public.materials
  alter column conversion_factor drop default,
  alter column conversion_factor drop not null,
  add constraint materials_factor_or_two_units check (conversion_factor is not null or purchase_unit_id <> usage_unit_id);

-- an item saved in one unit only, with no factor sent, is one for one
create function private.one_unit_factor() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.purchase_unit_id = new.usage_unit_id then
    new.conversion_factor := coalesce(new.conversion_factor, 1);
  end if;
  return new;
end;
$$;
revoke execute on function private.one_unit_factor() from public, anon, authenticated;
create trigger one_unit_factor before insert or update on public.materials
  for each row execute function private.one_unit_factor();

-- the same as before, and an item with no factor is refused first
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
  if it.conversion_factor is null then
    raise exception 'item has no conversion factor' using errcode = 'P0001';
  end if;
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

commit;
