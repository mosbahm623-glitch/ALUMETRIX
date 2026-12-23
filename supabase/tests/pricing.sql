-- Prices per colour and supplier, the supplier rules each factory sets, taxes, and the snapshot a quote line keeps.
-- Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
create function pg_temp.err(sql text) returns text language plpgsql as $$
begin execute sql; return 'ok'; exception when others then return sqlerrm; end $$;
grant execute on function pg_temp.err(text) to authenticated;

insert into r select 'new_factory_gets_vat_14', count(*) = 2 and bool_and(rate = 14 and auto_apply) from public.taxes;
insert into r select 'new_factory_has_settings_without_rules', count(*) = 2 and bool_and(supplier_rules = '{}') from public.company_settings;

-- ===== admin of A: colours, suppliers, items, prices =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.colors (name) values ('White'), ('Brown');
insert into public.suppliers (name) values ('Sup X'), ('Sup Y');
insert into ids select 'white', id from public.colors where name = 'White';
insert into ids select 'brown', id from public.colors where name = 'Brown';
insert into ids select 'x', id from public.suppliers where name = 'Sup X';
insert into ids select 'y', id from public.suppliers where name = 'Sup Y';
insert into public.customers (name) values ('Cust');
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id, price_varies_by_color)
  select 'P001', 'Frame', c.id, u.id, u.id, true from public.item_categories c, public.units u
  where c.name = 'قطاع' and u.name = 'عود';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'A001', 'Wheel', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'إكسسوار' and u.name = 'قطعة';
insert into ids select 'fr', id from public.materials where code = 'P001';
insert into ids select 'wh', id from public.materials where code = 'A001';

insert into r select 'colour_item_needs_colour',
  pg_temp.err('insert into public.material_prices (material_id, price) select id, 5 from ids where name = ''fr''') like '%choose a colour%';
insert into r select 'plain_item_refuses_colour',
  pg_temp.err('insert into public.material_prices (material_id, price, color_id) select a.id, 5, b.id from ids a, ids b where a.name = ''wh'' and b.name = ''white''') like '%not priced by colour%';
insert into r select 'price_with_tax_needs_a_tax',
  pg_temp.err('insert into public.material_prices (material_id, price, includes_tax) select id, 5, true from ids where name = ''wh''') like '%material_prices_tax_needed%';

-- frame: white at X 100 (incl 14% tax), white at Y 80, brown at Y 90; wheel: general 10, X 12
insert into public.material_prices (material_id, color_id, supplier_id, price, includes_tax, tax_id)
  select f.id, w.id, x.id, 114, true, (select id from public.taxes where name = 'ضريبة القيمة المضافة')
  from ids f, ids w, ids x where f.name = 'fr' and w.name = 'white' and x.name = 'x';
insert into public.material_prices (material_id, color_id, supplier_id, price)
  select f.id, w.id, y.id, 80 from ids f, ids w, ids y where f.name = 'fr' and w.name = 'white' and y.name = 'y';
insert into public.material_prices (material_id, color_id, supplier_id, price)
  select f.id, w.id, y.id, 90 from ids f, ids w, ids y where f.name = 'fr' and w.name = 'brown' and y.name = 'y';
insert into public.material_prices (material_id, price) select id, 10 from ids where name = 'wh';
insert into public.material_prices (material_id, supplier_id, price)
  select a.id, x.id, 12 from ids a, ids x where a.name = 'wh' and x.name = 'x';
insert into r select 'item_card_shows_prices_per_colour_and_supplier', count(*) = 5 from public.current_prices;
insert into r select 'net_price_strips_the_tax',
  net_price = 100 from public.current_prices where supplier_name = 'Sup X' and color_name = 'White';
insert into r select 'item_list_flags_colours_without_price',
  missing_colors = 0 from public.material_list where code = 'P001';
insert into public.colors (name) values ('Green');
insert into r select 'item_list_flags_green_missing', missing_colors = 1 from public.material_list where code = 'P001';

-- ===== a quote and its lines under different rules =====
insert into public.quotes (customer_id, window_name) select id, 'Win' from public.customers;
insert into ids select 'q', id from public.quotes;
-- no rules: the plain item takes the general price; the colour item has only supplier prices, so it asks to choose
insert into public.quote_lines (quote_id, material_id, quantity) select q.id, w.id, 2 from ids q, ids w
  where q.name = 'q' and w.name = 'wh';
insert into r select 'no_rules_general_price_used',
  list_price = 10 and supplier_method = 'general' and supplier_id is null and item_code = 'A001' and unit_name = 'قطعة'
  from public.quote_lines;
insert into r select 'no_rules_needs_a_supplier_choice',
  pg_temp.err('insert into public.quote_lines (quote_id, material_id, quantity, color_id) select q.id, f.id, 1, w.id from ids q, ids f, ids w where q.name = ''q'' and f.name = ''fr'' and w.name = ''white''') like '%choose a supplier%';
insert into r select 'colour_item_without_colour_refused',
  pg_temp.err('insert into public.quote_lines (quote_id, material_id, quantity) select q.id, f.id, 1 from ids q, ids f where q.name = ''q'' and f.name = ''fr''') like '%choose a colour%';
insert into r select 'colour_without_price_refused',
  pg_temp.err('insert into public.quote_lines (quote_id, material_id, quantity, color_id, supplier_id) select q.id, f.id, 1, c.id, y.id from ids q, ids f, ids y, public.colors c where q.name = ''q'' and f.name = ''fr'' and y.name = ''y'' and c.name = ''Green''') like '%supplier has no price%';
-- manual supplier
insert into public.quote_lines (quote_id, material_id, quantity, color_id, supplier_id)
  select q.id, f.id, 3, w.id, x.id from ids q, ids f, ids w, ids x
  where q.name = 'q' and f.name = 'fr' and w.name = 'white' and x.name = 'x';
insert into r select 'manual_supplier_snapshot',
  list_price = 114 and price_includes_tax and price_tax_rate = 14 and net_price = 100 and supplier_method = 'manual'
  and supplier_name = 'Sup X' and color_name = 'White' and price_row_id is not null
  from public.quote_lines where item_code = 'P001';
-- the factory sets its rules: default supplier, then lowest
update public.company_settings set supplier_rules = '{default,lowest}';
update public.materials set default_supplier_id = (select id from ids where name = 'x') where code = 'P001';
insert into public.quote_lines (quote_id, material_id, quantity, color_id)
  select q.id, f.id, 1, w.id from ids q, ids f, ids w where q.name = 'q' and f.name = 'fr' and w.name = 'white';
insert into r select 'rule_default_supplier_first', count(*) = 1 from public.quote_lines
  where item_code = 'P001' and supplier_method = 'default' and supplier_name = 'Sup X';
update public.materials set default_supplier_id = null where code = 'P001';
insert into public.quote_lines (quote_id, material_id, quantity, color_id)
  select q.id, f.id, 1, w.id from ids q, ids f, ids w where q.name = 'q' and f.name = 'fr' and w.name = 'white';
insert into r select 'rule_lowest_compares_before_tax', count(*) = 1 from public.quote_lines
  where item_code = 'P001' and supplier_method = 'lowest' and supplier_name = 'Sup Y' and list_price = 80;
update public.company_settings set allow_manual_supplier = false;
insert into r select 'manual_supplier_can_be_denied',
  pg_temp.err('insert into public.quote_lines (quote_id, material_id, quantity, color_id, supplier_id) select q.id, f.id, 1, w.id, x.id from ids q, ids f, ids w, ids x where q.name = ''q'' and f.name = ''fr'' and w.name = ''white'' and x.name = ''x''') like '%not allowed%';
update public.company_settings set allow_manual_supplier = true;
insert into r select 'settings_change_is_logged', count(*) >= 2 from public.change_log_list where table_name = 'company_settings';

-- ===== a draft sees that the price list moved =====
insert into r select 'draft_line_not_stale_yet', not bool_or(price_changed) from public.quote_line_list;
insert into public.material_prices (material_id, price, note, created_at)
  select id, 11, 'rise', now() + interval '1 second' from ids where name = 'wh';
insert into r select 'draft_line_flags_new_price', price_changed from public.quote_line_list where code = 'A001';
insert into r select 'draft_line_keeps_its_price', list_price = 10 from public.quote_line_list where code = 'A001';
insert into r select 'draft_shows_live_vat',
  (select tax_total from public.quote_list) = round((select net_total from public.quote_list) * 0.14, 2);

-- ===== issue: tax lines and display mode are kept =====
update public.quotes set status = 'issued' where id = (select id from ids where name = 'q');
insert into r select 'issued_keeps_tax_line', count(*) = 1 and sum(rate) = 14 from public.quote_taxes;
insert into r select 'issued_keeps_display_mode', price_display = 'net_plus_tax' from public.quotes where status = 'issued';
update public.taxes set rate = 15;
update public.company_settings set price_display = 'gross';
insert into r select 'later_tax_change_leaves_issued_quote',
  (select rate from public.quote_taxes) = 14
  and (select price_display from public.quote_list) = 'net_plus_tax'
  and (select tax_total from public.quote_list) = (select amount from public.quote_taxes);
with u as (update public.quote_taxes set amount = 0 returning 1)
  insert into r select 'issued_tax_lines_not_editable', count(*) = 0 from u;
do $$ begin
  delete from public.taxes where name = 'ضريبة القيمة المضافة';
  insert into r values ('used_tax_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_tax_cannot_be_deleted', true);
end $$;
insert into public.taxes (name, rate) values ('Stamp', 1);
with d as (delete from public.taxes where name = 'Stamp' returning 1)
  insert into r select 'unused_tax_can_be_deleted', count(*) = 1 from d;
insert into public.taxes (name, rate, auto_apply) values ('Optional', 2, false);

-- ===== a new version: kept keeps the snapshot, current reprices =====
insert into ids select 'v_kept', public.new_quote_version((select id from ids where name = 'q'), 'kept');
insert into r select 'kept_version_same_prices_and_snapshot',
  (select sum(price * quantity) from public.quote_lines where quote_id = (select id from ids where name = 'v_kept'))
  = (select sum(price * quantity) from public.quote_lines where quote_id = (select id from ids where name = 'q'))
  and (select count(*) from public.quote_lines where quote_id = (select id from ids where name = 'v_kept') and supplier_name is not null) = 3;
update public.quotes set status = 'issued' where id = (select id from ids where name = 'v_kept');
update public.company_settings set supplier_rules = '{lowest}';
insert into ids select 'v_cur', public.new_quote_version((select id from ids where name = 'v_kept'), 'current');
insert into r select 'current_version_uses_todays_prices',
  (select list_price from public.quote_lines where quote_id = (select id from ids where name = 'v_cur') and item_code = 'A001' and supplier_method = 'lowest') = 12;
insert into r select 'current_version_keeps_hand_picked_supplier',
  (select count(*) from public.quote_lines where quote_id = (select id from ids where name = 'v_cur')
   and item_code = 'P001' and supplier_method = 'manual' and supplier_name = 'Sup X') = 1;

-- ===== roles =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'other_factory_sees_no_colours_suppliers_taxes',
  (select count(*) from public.colors) = 0 and (select count(*) from public.suppliers) = 0
  and (select count(*) from public.taxes) = 1 and (select count(*) from public.current_prices) = 0
  and (select count(*) from public.quote_taxes) = 0;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'plain_user_reads_lists_but_cannot_change',
  (select count(*) from public.taxes) = 2
  and pg_temp.err('insert into public.colors (name) values (''Nope'')') like '%row-level security%'
  and pg_temp.err('update public.company_settings set taxes_enabled = false') = 'ok'
  and (select taxes_enabled from public.company_settings) = true;

reset role;
select name, ok from r order by name;
