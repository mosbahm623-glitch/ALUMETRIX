-- The sliding window items: right category, units and factor, nothing made up, nothing doubled; and an item with no
-- factor stays out of quotes until an admin sets it. Rolled back.
create temp table r (name text, ok boolean);
create temp table before_items as select null::uuid id, null::jsonb was where false;
grant all on r, before_items to anon, authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- one of them is already in the library, entered another way: it must stay as it is
insert into public.materials (company_id, name, category_id, purchase_unit_id, usage_unit_id)
  select c.company_id, 'سكينة', c.id, u.id, u.id from public.item_categories c join public.units u using (company_id)
  where c.company_id = '00000000-0000-4000-8000-00000000c0a1' and c.name = 'قطاع' and u.name = 'متر';
insert into before_items select id, to_jsonb(m) from public.materials m;
insert into r select 'one_unit_is_one_for_one', conversion_factor = 1 from public.materials where name = 'سكينة';
\i supabase/scripts/sliding_window_items.sql
insert into r select 'all_fifteen_once', count(*) = 15 and count(distinct name) = 15 from public.materials;
insert into r select 'only_this_factory', count(distinct company_id) = 1 from public.materials;
insert into r select 'existing_item_untouched', to_jsonb(m) = b.was from public.materials m join before_items b using (id);
insert into r select 'bars_are_six_metres', count(*) = 5 and bool_and(conversion_factor = 6 and bar_length_mm = 6000
    and purchase_unit = 'عود' and usage_unit = 'متر' and price_varies_by_color)
  from public.material_list where category_name = 'قطاع' and name <> 'سكينة';
insert into r select 'one_for_one_items', string_agg(name || purchase_unit || usage_unit, ',' order by code)
    = 'مقبض غاطسقطعةقطعة,مقبض بارزقطعةقطعة,طقم عجلطقمطقم'
  from public.material_list where category_name = 'إكسسوار' and conversion_factor = 1;
insert into r select 'unknown_factors_left_empty', string_agg(name || '/' || category_name || '/' || purchase_unit || '/' || usage_unit, ',' order by code)
    = 'سبلونة/إكسسوار/لفة/متر,مانع أتربة/مستهلك/لفة/متر,فرش/مستهلك/لفة/متر,سلك ناموس/مستهلك/رول/متر مربع,مسامير/مستهلك/علبة/قطعة,كاوتش مكرونة/مستهلك/لفة/متر'
  from public.material_list where conversion_factor is null;
insert into r select 'no_weight_or_price_made_up', count(*) = 0 from public.material_list
  where weight_kg_per_m is not null or current_price is not null;
create temp table first_run as select * from public.materials;
\i supabase/scripts/sliding_window_items.sql
insert into r select 'second_run_changes_nothing', count(*) = 0
  from (select * from public.materials except select * from first_run) x;
insert into r select 'second_run_adds_nothing', count(*) = 15 from public.materials;

-- ===== an item with no factor, as the admin =====
set local role authenticated;
insert into public.material_prices (material_id, price, valid_from) select id, 90, current_date from public.materials where name = 'فرش';
insert into public.customers (name) values ('C');
insert into public.quotes (customer_id, window_name) select id, 'W' from public.customers where name = 'C';
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity) select q.id, m.id, 1 from public.quotes q, public.materials m where m.name = 'فرش';
  insert into r values ('no_factor_no_quote_line', false);
exception when raise_exception then insert into r values ('no_factor_no_quote_line', sqlerrm = 'item has no conversion factor');
end $$;
insert into r select 'no_factor_said_when_filling', x.problem = 'item has no conversion factor' and x.net_price is null
  from public.materials m, public.price_items(array[m.id], null) x where m.name = 'فرش';
do $$ begin
  update public.materials set conversion_factor = 0 where name = 'فرش';
  insert into r values ('zero_factor_refused', false);
exception when check_violation then insert into r values ('zero_factor_refused', true);
end $$;
-- set after the item has a price, and changed again
update public.materials set conversion_factor = 40 where name = 'فرش';
update public.materials set conversion_factor = 50 where name = 'فرش';
insert into public.quote_lines (quote_id, material_id, quantity) select q.id, m.id, 1 from public.quotes q, public.materials m where m.name = 'فرش';
insert into r select 'admin_sets_factor_then_it_is_usable', count(*) = 1 from public.quote_lines;
reset role;

\i supabase/scripts/sliding_window_items_remove.sql
insert into r select 'removing_keeps_what_is_used', string_agg(name, ',') = 'فرش' from public.materials;
select * from r;
