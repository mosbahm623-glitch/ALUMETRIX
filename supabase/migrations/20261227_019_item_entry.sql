-- Entering an item in one go.
--   * create_item saves an item, its prices (one, or one for each colour) and its link to a system together: all of it or
--     none of it. An admin or owner must give at least one price; other people may not price (as before), so theirs waits
--     for one and stays out of quotes until then;
--   * each item category says whether its items are bars (bar length and weight per metre are asked for those only). The
--     factory changes it from the settings; it starts on for the profiles category.
-- No item, price or quote is touched. Roll back: see the rollbacks folder. One transaction.

begin;

alter table public.item_categories add column has_bar boolean not null default false;
update public.item_categories set has_bar = true where name = 'قطاع';

-- a new factory's profiles category is one of bars too (the list itself is made by seed_company)
create or replace function private.company_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_company(new.id);
  update public.item_categories set has_bar = true where company_id = new.id and code_prefix = 'P';
  return null;
end;
$$;

-- runs with the rights of the person saving: the tables' own rules decide what they may add
create function public.create_item(p_item jsonb, p_prices jsonb, p_system uuid default null) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_code text;
begin
  if (select private.is_staff()) and coalesce(jsonb_array_length(p_prices), 0) = 0 then
    raise exception 'item needs a price' using errcode = 'P0001';
  end if;
  insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id, conversion_factor, bar_length_mm,
                                weight_kg_per_m, is_active, price_varies_by_color, default_supplier_id)
  select x.name, x.category_id, x.purchase_unit_id, x.usage_unit_id, x.conversion_factor, x.bar_length_mm,
         x.weight_kg_per_m, x.is_active, x.price_varies_by_color, x.default_supplier_id
  from jsonb_to_record(p_item) x(name text, category_id uuid, purchase_unit_id uuid, usage_unit_id uuid,
    conversion_factor numeric, bar_length_mm integer, weight_kg_per_m numeric, is_active boolean,
    price_varies_by_color boolean, default_supplier_id uuid)
  returning id, code into v_id, v_code;
  insert into public.material_prices (material_id, price, valid_from, note, color_id, supplier_id, includes_tax, tax_id)
  select v_id, x.price, x.valid_from, x.note, x.color_id, x.supplier_id, x.includes_tax, x.tax_id
  from jsonb_to_recordset(coalesce(p_prices, '[]')) x(price numeric, valid_from date, note text, color_id uuid,
    supplier_id uuid, includes_tax boolean, tax_id uuid);
  if p_system is not null then
    insert into public.system_items (system_id, material_id) values (p_system, v_id);
  end if;
  return v_code;
end;
$$;
revoke execute on function public.create_item(jsonb, jsonb, uuid) from public, anon;
grant execute on function public.create_item(jsonb, jsonb, uuid) to authenticated;

commit;
