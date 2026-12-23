-- Item codes made by the database, and the library's price column.
--   * each item category has a code prefix the factory edits from the settings (P, G, A, S, L to start with);
--   * a new item's code is the prefix and the next number (P001, P002...), taken while the row is being saved: people
--     saving at the same moment wait for each other, so no number is given twice (materials_company_id_code_key is the
--     last guard). A code sent by the app is ignored on a new item and refused on a change;
--   * changing the category later, or the prefix, leaves the codes already given as they are;
--   * a quote's first version always takes the next quote number the same way, whatever number is sent with it;
--   * the item list shows the price of the factory's base colour for an item priced by colour, or its lowest price when
--     that colour has none (it showed whichever colour was saved last), and says which colour that is.
-- Existing items and quotes are not touched. Roll back: see the rollbacks folder. One transaction.

begin;

-- ===== the prefix of each category =====
alter table public.item_categories
  add column code_prefix text check (code_prefix ~ '^[A-Z]{1,4}$'),
  add constraint item_categories_company_id_code_prefix_key unique (company_id, code_prefix);

update public.item_categories c set code_prefix = v.prefix
from (values ('قطاع', 'P'), ('زجاج', 'G'), ('إكسسوار', 'A'), ('سيليكون', 'S'), ('مصنعية', 'L')) v(name, prefix)
where c.name = v.name;

-- what a new factory starts with (the owner changes these from the settings page)
create or replace function private.seed_company(p_company uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.material_families (company_id, name, sort)
  values (p_company, 'ألومنيوم', 1), (p_company, 'UPVC', 2)
  on conflict (company_id, name) do nothing;
  insert into public.item_categories (company_id, name, sort, code_prefix)
  values (p_company, 'قطاع', 1, 'P'), (p_company, 'زجاج', 2, 'G'), (p_company, 'إكسسوار', 3, 'A'),
         (p_company, 'سيليكون', 4, 'S'), (p_company, 'مصنعية', 5, 'L')
  on conflict do nothing;
  insert into public.units (company_id, name, sort)
  values (p_company, 'متر', 1), (p_company, 'عود', 2), (p_company, 'كيلو', 3), (p_company, 'متر مربع', 4),
         (p_company, 'قطعة', 5)
  on conflict (company_id, name) do nothing;
  insert into public.taxes (company_id, name, rate, sort)
  values (p_company, 'ضريبة القيمة المضافة', 14, 1)
  on conflict (company_id, name) do nothing;
  insert into public.company_settings (company_id) values (p_company) on conflict (company_id) do nothing;
  insert into public.product_types (company_id, name, sort)
  values (p_company, 'شباك', 1), (p_company, 'باب', 2)
  on conflict (company_id, name) do nothing;
  insert into public.opening_types (company_id, name, sort)
  values (p_company, 'سحاب', 1), (p_company, 'مفصلي', 2), (p_company, 'ثابت', 3), (p_company, 'قلاب', 4)
  on conflict (company_id, name) do nothing;
end;
$$;

-- the two categories the factories already here don't have yet
insert into public.item_categories (company_id, name, sort, code_prefix)
select c.id, v.name, v.sort, v.prefix
from public.companies c, (values ('سيليكون', 4, 'S'), ('مصنعية', 5, 'L')) v(name, sort, prefix)
on conflict do nothing;

-- ===== the code of an item =====
create function private.item_code() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prefix text;
  v_next integer;
begin
  if tg_op = 'UPDATE' then
    -- only an old item with no code at all may be given one (supabase/scripts/fill_item_codes.sql)
    if new.code is distinct from old.code and btrim(coalesce(old.code, '')) <> '' then
      raise exception 'item code cannot change' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if new.category_id is null then
    return new; -- the column's own not-null rule refuses it
  end if;
  select c.code_prefix into v_prefix from public.item_categories c
  where c.id = new.category_id and c.company_id = new.company_id;
  if v_prefix is null then
    raise exception 'category has no code prefix' using errcode = 'P0001';
  end if;
  -- one at a time per factory and prefix, until this save is committed; the next statement then sees its number
  perform pg_advisory_xact_lock(hashtext('item-code:' || new.company_id::text || ':' || v_prefix));
  select coalesce(max(substr(m.code, length(v_prefix) + 1)::integer), 0) + 1 into v_next
  from public.materials m
  where m.company_id = new.company_id and m.code ~ ('^' || v_prefix || '[0-9]{1,9}$');
  new.code := v_prefix || lpad(v_next::text, greatest(3, length(v_next::text)), '0');
  return new;
end;
$$;
revoke execute on function private.item_code() from public, anon, authenticated;
create trigger item_code before insert or update on public.materials
  for each row execute function private.item_code();

-- ===== the number of a quote =====
create function private.quote_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.version = 1 then
    new.number := null; -- quote_before gives it the next one, under its lock
  end if;
  return new;
end;
$$;
revoke execute on function private.quote_number() from public, anon, authenticated;
-- triggers run in name order: this one before quote_before
create trigger a_quote_number before insert on public.quotes
  for each row execute function private.quote_number();

-- ===== the price the item list shows =====
alter table public.company_settings
  add column base_color_id uuid,
  add constraint company_settings_base_color_fk foreign key (company_id, base_color_id)
    references public.colors (company_id, id) on delete set null (base_color_id);
create index company_settings_base_color_idx on public.company_settings (company_id, base_color_id);
update public.company_settings s set base_color_id = k.id
from public.colors k where k.company_id = s.company_id and k.name = 'أبيض';

create or replace view public.material_list with (security_invoker = true) as
select m.id, m.code, m.name, m.category_id, c.name as category_name, c.sort as category_sort,
       m.purchase_unit_id, pu.name as purchase_unit, m.usage_unit_id, uu.name as usage_unit, m.conversion_factor,
       m.bar_length_mm, m.weight_kg_per_m, m.is_active, cp.price as current_price, cp.valid_from as price_from,
       (select count(*) from public.system_items si where si.material_id = m.id)::integer as system_count,
       m.price_varies_by_color, m.default_supplier_id,
       -- colours in use that this item has no price for (priced by colour only)
       case when m.price_varies_by_color then
         (select count(*) from public.colors k where k.is_active and not exists (
            select 1 from private.current_candidates(m.id, k.id)))
       else 0 end::integer as missing_colors,
       -- the colour the price is for, and whether it is the base colour (both empty for an item not priced by colour)
       cp.color_name as price_color, cp.is_base as price_is_base
from public.materials m
join public.item_categories c on c.id = m.category_id
join public.units pu on pu.id = m.purchase_unit_id
join public.units uu on uu.id = m.usage_unit_id
left join lateral (
  (select p.price, p.valid_from, null::text as color_name, null::boolean as is_base
   from public.material_prices p
   where not m.price_varies_by_color and p.material_id = m.id and p.valid_from <= current_date
   order by p.valid_from desc, p.created_at desc
   limit 1)
  union all
  -- the base colour first, then the lowest before tax
  (select p.price, p.valid_from, k.name, k.id is not distinct from s.base_color_id
   from public.colors k
   join public.company_settings s on s.company_id = k.company_id
   cross join lateral private.current_candidates(m.id, k.id) x
   join public.material_prices p on p.id = x.c_id
   where m.price_varies_by_color and k.company_id = m.company_id and k.is_active
   order by k.id is not distinct from s.base_color_id desc, x.c_net, k.sort, k.name
   limit 1)
) cp on true;

create or replace view public.system_item_list with (security_invoker = true) as
select si.id as link_id, si.system_id, s.name as system_name, s.family_id, si.note, ml.*
from public.system_items si
join public.profile_systems s on s.id = si.system_id
join public.material_list ml on ml.id = si.material_id;

commit;
