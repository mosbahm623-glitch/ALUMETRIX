-- Rolls back 20261226_018_item_codes.sql: codes are typed by hand again (the codes already given stay) and the item list
-- shows the last saved price. The silicone and labour categories go only if no item uses them. One transaction.
begin;

drop trigger item_code on public.materials;
drop function private.item_code();
drop trigger a_quote_number on public.quotes;
drop function private.quote_number();

drop view public.system_item_list;
drop view public.material_list;
create view public.material_list with (security_invoker = true) as
select m.id, m.code, m.name, m.category_id, c.name as category_name, c.sort as category_sort,
       m.purchase_unit_id, pu.name as purchase_unit, m.usage_unit_id, uu.name as usage_unit, m.conversion_factor,
       m.bar_length_mm, m.weight_kg_per_m, m.is_active, cp.price as current_price, cp.valid_from as price_from,
       (select count(*) from public.system_items si where si.material_id = m.id)::integer as system_count,
       m.price_varies_by_color, m.default_supplier_id,
       -- colours in use that this item has no price for (priced by colour only)
       case when m.price_varies_by_color then
         (select count(*) from public.colors k where k.is_active and not exists (
            select 1 from private.current_candidates(m.id, k.id)))
       else 0 end::integer as missing_colors
from public.materials m
join public.item_categories c on c.id = m.category_id
join public.units pu on pu.id = m.purchase_unit_id
join public.units uu on uu.id = m.usage_unit_id
left join lateral (
  select p.price, p.valid_from
  from public.material_prices p
  where p.material_id = m.id and p.valid_from <= current_date
  order by p.valid_from desc, p.created_at desc
  limit 1
) cp on true;

create view public.system_item_list with (security_invoker = true) as
select si.id as link_id, si.system_id, s.name as system_name, s.family_id, si.note, ml.*
from public.system_items si
join public.profile_systems s on s.id = si.system_id
join public.material_list ml on ml.id = si.material_id;

alter table public.company_settings drop column base_color_id;
delete from public.item_categories c where c.name in ('سيليكون', 'مصنعية')
  and not exists (select 1 from public.materials m where m.category_id = c.id);
alter table public.item_categories drop column code_prefix;

create or replace function private.seed_company(p_company uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.material_families (company_id, name, sort)
  values (p_company, 'ألومنيوم', 1), (p_company, 'UPVC', 2)
  on conflict (company_id, name) do nothing;
  insert into public.item_categories (company_id, name, sort)
  values (p_company, 'قطاع', 1), (p_company, 'زجاج', 2), (p_company, 'إكسسوار', 3)
  on conflict (company_id, name) do nothing;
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

commit;
