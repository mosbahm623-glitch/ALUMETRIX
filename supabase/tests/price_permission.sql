-- Materials with prices, or materials only: what each kind of user gets from every place that holds money. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
create function pg_temp.i(n text) returns uuid language sql as $$ select id from ids where name = n $$;

-- ===== admin of A: an item with a price, an issued quote and a draft, with tax on =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
update public.company_settings set taxes_enabled = true;
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'Glass', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'زجاج' and u.name = 'قطعة';
insert into public.material_prices (material_id, price) select id, 100 from public.materials;
insert into ids select 'glass', id from public.materials;
insert into public.customers (name) values ('C');
with q as (insert into public.quotes (customer_id, window_name) select id, 'issued' from public.customers returning id) insert into ids select 'issued', id from q;
with q as (insert into public.quotes (customer_id, window_name) select id, 'draft' from public.customers returning id) insert into ids select 'draft', id from q;
insert into public.quote_lines (quote_id, material_id, quantity) select id, pg_temp.i('glass'), 3 from ids where name in ('issued', 'draft');
update public.quotes set status = 'issued' where id = pg_temp.i('issued');
insert into r select 'staff_see_prices', count(*) = 2 and min(price) = 100 from public.quote_line_list;

reset role;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'edit'), ('00000000-0000-4000-8000-0000000000a3', 'systems', 'edit');

-- ===== a user as before: sees prices and changes quotes =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'user_with_prices_sees_them', count(*) = 2 from public.quote_line_list;
insert into r select 'user_with_prices_sees_totals', bool_and(net_total = 300) from public.quote_list;
with u as (update public.quotes set notes = 'x' where id = pg_temp.i('draft') returning 1)
  insert into r select 'user_with_prices_edits_quotes', count(*) = 1 from u;
with u as (update public.profiles set sees_prices = true returning 1) insert into r select 'user_can_not_set_it', count(*) = 0 from u;

-- ===== the owner takes prices away =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
with u as (update public.profiles set sees_prices = false where id = '00000000-0000-4000-8000-0000000000a3' returning 1)
  insert into r select 'owner_takes_prices_away', count(*) = 1 from u;
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'no_line_prices', count(*) = 0 from public.quote_lines;
insert into r select 'no_line_list', count(*) = 0 from public.quote_line_list;
insert into r select 'quotes_without_totals', count(*) = 2 and sum(net_total) = 0 and sum(total) = 0 and sum(tax_total) = 0 from public.quote_list;
insert into r select 'no_tax_amounts', coalesce(sum(amount), 0) = 0 and coalesce(sum(base), 0) = 0 from public.quote_tax_list;
insert into r select 'no_material_prices', count(*) = 0 from public.material_prices;
insert into r select 'no_current_prices', count(*) = 0 from public.current_prices;
insert into r select 'item_without_price', count(*) = 1 and count(current_price) = 0 from public.material_list;
insert into r select 'no_change_log', count(*) = 0 from public.change_log;
insert into r select 'parts_with_quantities', count(*) = 1 and min(name) = 'Glass' and min(quantity) = 3 from public.quote_parts(pg_temp.i('issued'));
insert into r select 'parts_hold_no_money', not (to_jsonb(p) ?| array['price', 'net_price', 'list_price', 'amount', 'net_amount'])
  from public.quote_parts(pg_temp.i('issued')) p;
with u as (update public.quotes set notes = 'y' returning 1) insert into r select 'changes_no_quote', count(*) = 0 from u;
with d as (delete from public.quotes returning 1) insert into r select 'deletes_no_quote', count(*) = 0 from d;
do $$ begin
  perform * from public.price_items(array[pg_temp.i('glass')], null);
  insert into r values ('asks_no_price', false);
exception when insufficient_privilege then insert into r values ('asks_no_price', true);
end $$;
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity) values (pg_temp.i('draft'), pg_temp.i('glass'), 1);
  insert into r values ('adds_no_line', false);
exception when insufficient_privilege then insert into r values ('adds_no_line', true);
end $$;
with u as (update public.materials set name = 'Glass 2' returning 1) insert into r select 'still_edits_items', count(*) = 1 from u;

-- ===== no right on quotes, or another factory: no parts either =====
reset role;
delete from public.user_permissions where user_id = '00000000-0000-4000-8000-0000000000a3' and module = 'quotes';
set local role authenticated;
insert into r select 'parts_need_the_page', count(*) = 0 from public.quote_parts(pg_temp.i('issued'));
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'other_factory_gets_no_parts', count(*) = 0 from public.quote_parts(pg_temp.i('issued'));

-- ===== an owner always sees prices =====
reset role;
update public.profiles set sees_prices = false where id = '00000000-0000-4000-8000-0000000000a2';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
insert into r select 'owner_always_sees_prices', count(*) = 2 from public.quote_line_list;
reset role;
select name, ok from r;
