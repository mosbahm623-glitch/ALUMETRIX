-- Quantities on a model's components, their frozen copy on a quote, the waste setting and the price of a list of items.
-- Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.component_types (name) values ('Frame');
insert into public.colors (name) values ('White'), ('Black');
insert into public.profile_systems (family_id, name) select id, 'Sys' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Slider' from public.profile_systems s, public.product_types t, public.opening_types o
  where t.name = 'شباك' and o.name = 'سحاب';
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id, conversion_factor, price_varies_by_color)
  select v.name, c.id, bu.id, uu.id, v.factor, v.colour
  from (values ('Bar', 'قطاع', 'عود', 'متر', 6, true), ('Glass', 'زجاج', 'متر مربع', 'متر مربع', 1, false),
               ('Free', 'إكسسوار', 'قطعة', 'قطعة', 1, false), ('Stopped', 'إكسسوار', 'قطعة', 'قطعة', 1, false)) v(name, cat, buy, used, factor, colour)
  join public.item_categories c on c.name = v.cat join public.units bu on bu.name = v.buy join public.units uu on uu.name = v.used;
insert into ids select name, id from public.materials;
insert into ids select 'model', id from public.window_models;
insert into ids select 'type', id from public.component_types;
insert into ids select 'white', id from public.colors where name = 'White';
insert into ids select 'black', id from public.colors where name = 'Black';
insert into public.material_prices (material_id, color_id, price)
  select (select id from ids where name = 'Bar'), (select id from ids where name = 'white'), 600;
insert into public.material_prices (material_id, price, includes_tax, tax_id)
  select (select id from ids where name = 'Glass'), 114, true, (select id from public.taxes);
update public.materials set is_active = false where name = 'Stopped';

-- ===== the quantity of a component =====
insert into public.customers (name) values ('Cust');
insert into public.quotes (customer_id, window_name, model_id, width_cm, height_cm)
  select c.id, 'before', (select id from ids where name = 'model'), 120, 120 from public.customers c;
insert into ids select 'comp', public.save_model_component(null, (select id from ids where name = 'model'),
  (select id from ids where name = 'type'), (select id from ids where name = 'Bar'), null, '[]', null, ' المحيط × 1.1 ');
insert into r select 'quantity_kept_as_typed', quantity = 'المحيط × 1.1' from public.model_component_list;
insert into public.quotes (customer_id, window_name, model_id, width_cm, height_cm)
  select c.id, 'after', (select id from ids where name = 'model'), 120, 120 from public.customers c;
insert into r select 'quote_copy_has_the_quantity', model_snapshot -> 'components' -> 0 ->> 'quantity' = 'المحيط × 1.1'
  from public.quotes where window_name = 'after';
select public.save_model_component((select id from ids where name = 'comp'), (select id from ids where name = 'model'),
  (select id from ids where name = 'type'), (select id from ids where name = 'Bar'), null, '[]', null, '3');
insert into r select 'later_change_leaves_quotes', bool_and(case window_name when 'before' then model_snapshot -> 'components' = '[]'
    else model_snapshot -> 'components' -> 0 ->> 'quantity' = 'المحيط × 1.1' end) from public.quotes;
insert into r select 'nothing_filled_by_itself', count(*) = 0 from public.quote_lines;
select public.save_model_component((select id from ids where name = 'comp'), (select id from ids where name = 'model'),
  (select id from ids where name = 'type'), (select id from ids where name = 'Bar'), null, '[]', null, '  ');
insert into r select 'quantity_can_be_empty', quantity is null from public.model_component_list;

-- ===== waste =====
insert into r select 'waste_starts_at_five', waste_percent = 5 from public.company_settings;
update public.company_settings set waste_percent = 7.5;
insert into r select 'waste_can_change', waste_percent = 7.5 from public.company_settings;
do $$ begin
  update public.company_settings set waste_percent = 101;
  insert into r values ('waste_over_100_refused', false);
exception when check_violation then insert into r values ('waste_over_100_refused', true);
end $$;

-- ===== prices of a list of items =====
create temp table priced as select m.name, p.* from public.price_items(
  (select array_agg(id) from public.materials), (select id from ids where name = 'white')) p join public.materials m on m.id = p.material_id;
insert into r select 'every_item_answered', count(*) = 4 from priced;
insert into r select 'bar_price_unit_and_factor', net_price = 600 and unit = 'عود' and conversion_factor = 6 and has_bar and needs_color
  and problem is null from priced where name = 'Bar';
insert into r select 'price_before_tax', net_price = 100 and not has_bar from priced where name = 'Glass';
insert into r select 'no_price_says_why', net_price is null and problem = 'material has no price' from priced where name = 'Free';
insert into r select 'stopped_says_why', net_price is null and problem = 'material is stopped' from priced where name = 'Stopped';
insert into r select 'colour_with_no_price', problem = 'colour has no price' from public.price_items(
  array[(select id from ids where name = 'Bar')], (select id from ids where name = 'black'));
insert into r select 'colour_not_chosen', problem = 'choose a colour' from public.price_items(array[(select id from ids where name = 'Bar')], null);
-- the same price the line itself gets
insert into public.quote_lines (quote_id, material_id, quantity, color_id)
  select q.id, m.id, 1.05, case when m.name = 'Bar' then (select id from ids where name = 'white') end
  from public.quotes q, public.materials m where q.window_name = 'after' and m.name in ('Bar', 'Glass');
insert into r select 'same_as_the_line', count(*) = 2 and bool_and(l.net_price = p.net_price)
  from public.quote_lines l join priced p on p.material_id = l.material_id;

-- ===== who may ask =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
insert into r select 'other_factory_gets_nothing', count(*) = 0 from public.price_items((select array_agg(id) from ids), null);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
reset role;
delete from public.user_permissions where user_id = '00000000-0000-4000-8000-0000000000a3';
set local role authenticated;
do $$ begin
  perform public.price_items('{}', null);
  insert into r values ('user_without_quotes_refused', false);
exception when insufficient_privilege then insert into r values ('user_without_quotes_refused', true);
end $$;
reset role;
set local role anon;
do $$ begin
  perform public.price_items('{}', null);
  insert into r values ('visitor_refused', false);
exception when insufficient_privilege then insert into r values ('visitor_refused', true);
end $$;
reset role;
select * from r;
