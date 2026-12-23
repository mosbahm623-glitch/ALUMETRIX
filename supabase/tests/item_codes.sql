-- Item codes, quote numbers and the price the item list shows. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;

-- ===== the code comes from the category =====
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select c.name, c.id, u.id, u.id from public.item_categories c, public.units u where u.name = 'قطعة';
insert into r select 'first_code_of_each_prefix', string_agg(code, ',' order by code) = 'A001,G001,L001,P001,S001'
  from public.materials;
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'MINE', 'n' || g, c.id, u.id, u.id from public.item_categories c, public.units u, generate_series(1, 3) g
  where c.name = 'قطاع' and u.name = 'قطعة';
insert into r select 'typed_code_ignored_and_many_rows_numbered', string_agg(code, ',' order by code) = 'P002,P003,P004'
  from public.materials where name like 'n_';
do $$ begin
  update public.materials set code = 'X1' where code = 'P002';
  insert into r values ('code_cannot_change', false);
exception when raise_exception then insert into r values ('code_cannot_change', true);
end $$;
update public.materials set category_id = (select id from public.item_categories where name = 'زجاج'), name = 'moved'
  where code = 'P004';
insert into r select 'code_stays_when_category_changes', count(*) = 1 from public.materials where name = 'moved' and code = 'P004';
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'after move', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'قطعة';
insert into r select 'number_after_the_largest_code', count(*) = 1 from public.materials where name = 'after move' and code = 'P005';

insert into public.item_categories (name) values ('No prefix');
do $$ begin
  insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
    select 'x', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'No prefix' and u.name = 'قطعة';
  insert into r values ('category_without_prefix_refused', false);
exception when raise_exception then insert into r values ('category_without_prefix_refused', true);
end $$;
do $$ begin
  update public.item_categories set code_prefix = 'P' where name = 'No prefix';
  insert into r values ('same_prefix_twice_refused', false);
exception when unique_violation then insert into r values ('same_prefix_twice_refused', true);
end $$;
update public.item_categories set code_prefix = 'PX' where name = 'No prefix';
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'new prefix', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'No prefix' and u.name = 'قطعة';
insert into r select 'new_category_starts_at_one', count(*) = 1 from public.materials where name = 'new prefix' and code = 'PX001';

-- ===== after 999, and the other factory =====
reset role;
alter table public.materials disable trigger item_code;
update public.materials set code = 'P999' where name = 'after move';
alter table public.materials enable trigger item_code;
set local role authenticated;
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'thousand', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'قطعة';
insert into r select 'after_999_comes_1000', count(*) = 1 from public.materials where name = 'thousand' and code = 'P1000';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'B item', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'قطعة';
insert into r select 'each_factory_counts_alone', count(*) = 1 from public.materials where code = 'P001';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- ===== the script for old items with no code (such rows are made here by lifting the rules) =====
reset role;
alter table public.materials disable trigger item_code;
alter table public.materials drop constraint materials_code_check, alter column code drop not null;
insert into public.materials (company_id, code, name, category_id, purchase_unit_id, usage_unit_id, created_at)
  select c.company_id, v.code, v.name, c.id, u.id, u.id, now() - v.age from public.item_categories c
  join public.units u on u.company_id = c.company_id and u.name = 'قطعة',
  (values (null, 'old newer', interval '1 day'), (' ', 'old older', interval '2 days')) v(code, name, age)
  where c.name = 'زجاج' and c.company_id = '00000000-0000-4000-8000-00000000c0a1';
alter table public.materials enable trigger item_code;
create temp table before_fill as select id, code from public.materials where btrim(coalesce(code, '')) <> '';
\i supabase/scripts/fill_item_codes.sql
\i supabase/scripts/fill_item_codes.sql
insert into r select 'script_numbers_oldest_first', string_agg(name || '=' || code, ',' order by code) = 'old older=G002,old newer=G003'
  from public.materials where name like 'old %';
insert into r select 'script_leaves_other_codes', count(*) = 0 from before_fill b join public.materials m using (id) where m.code <> b.code;
alter table public.materials alter column code set not null, add constraint materials_code_check check (btrim(code) <> '');

-- ===== quote numbers =====
set local role authenticated;
insert into public.customers (name) values ('Cust');
insert into public.quotes (customer_id, window_name, number) select id, 'q1', 50 from public.customers;
insert into public.quotes (customer_id, window_name) select id, 'q2' from public.customers;
insert into r select 'quote_number_cannot_be_chosen', string_agg(number::text, ',' order by number) = '1,2' from public.quotes;

-- ===== the price in the item list =====
insert into public.colors (name) values ('أبيض'), ('خشبي'), ('أسود');
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id, price_varies_by_color)
  select 'coloured', c.id, u.id, u.id, true from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'قطعة';
insert into ids select 'm', id from public.materials where name = 'coloured';
insert into public.material_prices (material_id, color_id, price)
  select ids.id, k.id, v.price from ids, public.colors k join (values ('خشبي', 300), ('أسود', 280)) v(name, price) on v.name = k.name
  where ids.name = 'm';
insert into r select 'lowest_when_no_base_colour_set', current_price = 280 and price_color = 'أسود' and not price_is_base
  from public.material_list where name = 'coloured';
update public.company_settings set base_color_id = (select id from public.colors where name = 'أبيض');
insert into r select 'lowest_when_base_colour_has_no_price', current_price = 280 and price_color = 'أسود' and not price_is_base
  from public.material_list where name = 'coloured';
insert into public.material_prices (material_id, color_id, price)
  select ids.id, k.id, 290 from ids, public.colors k where ids.name = 'm' and k.name = 'أبيض';
insert into public.material_prices (material_id, color_id, price, valid_from)
  select ids.id, k.id, 310, current_date from ids, public.colors k where ids.name = 'm' and k.name = 'خشبي';
insert into r select 'base_colour_price_whatever_was_saved_last', current_price = 290 and price_color = 'أبيض' and price_is_base
  from public.material_list where name = 'coloured';
insert into public.material_prices (material_id, price) select id, 77 from public.materials where code = 'S001';
insert into r select 'one_price_item_unchanged', current_price = 77 and price_color is null from public.material_list where code = 'S001';
insert into r select 'no_price_stays_empty', current_price is null from public.material_list where code = 'L001';
select * from r;
