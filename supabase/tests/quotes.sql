-- Quotes: typed quantities times the price list, a changed price needs a reason, an issued quote never changes,
-- each factory sees only its own. Runs inside a transaction that is rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

-- ===== admin of A: a customer, two priced materials, a quote with two lines =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.customers (name) values ('Customer of A');
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id, bar_length_mm)
  select 'P001', 'Frame', c.id, u.id, u.id, 6000 from public.item_categories c, public.units u
  where c.name = 'قطاع' and u.name = 'متر';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'G001', 'Glass', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'زجاج' and u.name = 'متر مربع';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'A001', 'No price yet', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'إكسسوار' and u.name = 'قطعة';
insert into public.material_prices (material_id, price, valid_from)
  select id, 180, current_date - 1 from public.materials where code = 'P001';
insert into public.material_prices (material_id, price, valid_from)
  select id, 450, current_date - 1 from public.materials where code = 'G001';
insert into public.quotes (customer_id, window_name, width_cm, height_cm)
  select id, 'Sliding window', 150, 120 from public.customers;
insert into ids select 'quote', id from public.quotes;
insert into ids select 'p1', id from public.materials where code = 'P001';
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 5.4 from public.materials where code = 'P001';
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 1.5 from public.materials where code = 'G001';
insert into r select 'first_quote_gets_number_1', (select number = 1 and version = 1 and status = 'draft' from public.quotes);
insert into r select 'line_takes_list_price', (select list_price = 180 and price = 180 from public.quote_lines l
  join public.materials m on m.id = l.material_id where m.code = 'P001');
insert into r select 'total_is_quantity_times_price', (select total = 5.4 * 180 + 1.5 * 450 from public.quote_list);
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity)
    select (select id from ids where name = 'quote'), id, 1 from public.materials where code = 'A001';
  insert into r values ('material_without_price_refused', false);
exception when raise_exception then insert into r values ('material_without_price_refused', true);
end $$;
do $$ begin
  update public.quote_lines set price = 170 where price = 180;
  insert into r values ('price_change_needs_reason', false);
exception when check_violation then insert into r values ('price_change_needs_reason', true);
end $$;
update public.quote_lines set price = 170, price_reason = 'Old stock' where price = 180;
insert into r select 'changed_price_keeps_original_and_who',
  (select list_price = 180 and price = 170 and price_changed_by = '00000000-0000-4000-8000-0000000000a1'
     and price_changed_at is not null from public.quote_lines where price_reason = 'Old stock');
update public.quote_lines set quantity = 5.5, price_changed_by = '00000000-0000-4000-8000-0000000000a2', price_changed_at = '2000-01-01'
  where price_reason = 'Old stock';
insert into r select 'who_changed_price_cannot_be_forged',
  (select price_changed_by = '00000000-0000-4000-8000-0000000000a1' and price_changed_at > '2001-01-01' from public.quote_lines
   where price_reason = 'Old stock');
update public.quote_lines set quantity = 5.4 where price_reason = 'Old stock';
update public.quote_lines set list_price = 1 where price_reason = 'Old stock';
insert into r select 'list_price_never_changes', (select list_price = 180 from public.quote_lines where price_reason = 'Old stock');
insert into r select 'list_total_kept_next_to_total',
  (select list_total = 5.4 * 180 + 1.5 * 450 and total = 5.4 * 170 + 1.5 * 450 from public.quote_list);

-- ===== issue: locked for good =====
update public.quotes set status = 'issued';
insert into r select 'issue_records_who_and_when',
  (select issued_at is not null and issued_by = '00000000-0000-4000-8000-0000000000a1' from public.quotes);
do $$ begin
  update public.quote_lines set quantity = 9;
  insert into r values ('issued_lines_locked', false);
exception when raise_exception then insert into r values ('issued_lines_locked', true);
end $$;
do $$ begin
  delete from public.quote_lines;
  insert into r values ('issued_lines_cannot_be_deleted', false);
exception when raise_exception then insert into r values ('issued_lines_cannot_be_deleted', true);
end $$;
do $$ begin
  update public.quotes set notes = 'x';
  insert into r values ('issued_quote_locked', false);
exception when raise_exception then insert into r values ('issued_quote_locked', true);
end $$;
do $$ begin
  update public.quotes set status = 'draft';
  insert into r values ('issued_quote_cannot_go_back', false);
exception when raise_exception then insert into r values ('issued_quote_cannot_go_back', true);
end $$;

-- ===== new version, kept prices: every line exactly as on the issued version, even after the list changed =====
reset role;
insert into public.material_prices (company_id, material_id, price)
  select company_id, id, 500 from public.materials where code = 'G001';
insert into public.material_prices (company_id, material_id, price, valid_from)
  select company_id, id, 170, current_date from public.materials where code = 'P001';
-- the owner makes the new version: the changed price still shows the admin who changed it, and when
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
do $$ begin
  perform public.new_quote_version((select id from ids where name = 'quote'), null);
  insert into r values ('new_version_needs_a_pricing_choice', false);
exception when raise_exception then insert into r values ('new_version_needs_a_pricing_choice', true);
end $$;
insert into ids select 'v2', public.new_quote_version((select id from ids where name = 'quote'), 'kept');
insert into r select 'new_version_same_number',
  (select number = 1 and version = 2 and status = 'draft' and pricing = 'kept' from public.quotes
   where id = (select id from ids where name = 'v2'));
insert into r select 'kept_version_copies_every_line_exactly', (
  select count(*) = 2 and bool_and(n.list_price = o.list_price and n.price = o.price and n.quantity = o.quantity
    and n.price_reason is not distinct from o.price_reason and n.price_changed_by is not distinct from o.price_changed_by
    and n.price_changed_at is not distinct from o.price_changed_at)
  from public.quote_lines n join public.quote_lines o on o.id = n.source_line_id
  where n.quote_id = (select id from ids where name = 'v2'));
-- today's list price of P1 is now 170, the same as the changed price: the reason and who changed it still stay
insert into r select 'kept_version_keeps_reason_even_when_list_matches',
  (select price = 170 and list_price = 180 and price_reason = 'Old stock'
     and price_changed_by = '00000000-0000-4000-8000-0000000000a1'
   from public.quote_lines where quote_id = (select id from ids where name = 'v2') and price_reason is not null);
update public.quote_lines set quantity = 6 where quote_id = (select id from ids where name = 'v2') and price_reason is not null;
insert into r select 'quantity_change_keeps_price_record',
  (select price = 170 and price_reason = 'Old stock' and price_changed_by = '00000000-0000-4000-8000-0000000000a1'
   from public.quote_lines where quote_id = (select id from ids where name = 'v2') and quantity = 6);
insert into r select 'new_version_made_by_owner', (select created_by = '00000000-0000-4000-8000-0000000000a2' from public.quotes
  where id = (select id from ids where name = 'v2'));
update public.quotes set pricing = 'current' where id = (select id from ids where name = 'v2');
insert into r select 'pricing_choice_cannot_change', (select pricing = 'kept' from public.quotes
  where id = (select id from ids where name = 'v2'));
insert into r select 'old_version_untouched', (select total = 5.4 * 170 + 1.5 * 450 and list_total = 5.4 * 180 + 1.5 * 450
  from public.quote_list where id = (select id from ids where name = 'quote'));
update public.quotes set status = 'issued' where id = (select id from ids where name = 'v2');

-- ===== new version, current prices: every line at today's list, no changed price carried over =====
insert into ids select 'v3', public.new_quote_version((select id from ids where name = 'v2'), 'current');
insert into r select 'current_version_uses_todays_prices', (
  select count(*) = 2 and bool_and(n.price = n.list_price and n.price_reason is null and n.price_changed_by is null
    and n.list_price = case m.code when 'G001' then 500 else 170 end)
  from public.quote_lines n join public.materials m on m.id = n.material_id
  where n.quote_id = (select id from ids where name = 'v3'));
insert into r select 'current_version_keeps_quantities', (select sum(quantity) = 6 + 1.5 from public.quote_lines
  where quote_id = (select id from ids where name = 'v3'));
insert into r select 'each_version_keeps_its_own_prices', (
  select array_agg(total order by version) = array[5.4 * 170 + 1.5 * 450, 6 * 170 + 1.5 * 450, 6 * 170 + 1.5 * 500]::numeric[]
  from public.quote_list where number = 1);
do $$ begin
  perform public.new_quote_version((select id from ids where name = 'quote'), 'current');
  insert into r values ('one_draft_per_number', false);
exception when unique_violation then insert into r values ('one_draft_per_number', true);
end $$;
do $$ begin
  delete from public.quote_lines where quote_id = (select id from ids where name = 'v2');
  insert into r values ('cannot_empty_issued', false);
exception when raise_exception then insert into r values ('cannot_empty_issued', true);
end $$;
insert into public.quotes (customer_id, window_name, created_by) select id, 'Second', '00000000-0000-4000-8000-0000000000a1' from public.customers;
insert into r select 'quote_added_by_is_who_signed_in', (select created_by = '00000000-0000-4000-8000-0000000000a2' from public.quotes where window_name = 'Second');
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity, source_line_id)
    select q.id, l.material_id, 1, l.id from public.quotes q, public.quote_lines l
    where q.window_name = 'Second' and l.quote_id = (select id from ids where name = 'quote') limit 1;
  insert into r values ('copy_only_from_same_quote', false);
exception when raise_exception then insert into r values ('copy_only_from_same_quote', true);
end $$;
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'A002', 'Stopped', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'إكسسوار' and u.name = 'قطعة';
insert into public.material_prices (material_id, price) select id, 10 from public.materials where code = 'A002';
update public.materials set is_active = false where code = 'A002';
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity)
    select q.id, m.id, 1 from public.quotes q, public.materials m where q.window_name = 'Second' and m.code = 'A002';
  insert into r values ('stopped_material_refused', false);
exception when raise_exception then insert into r values ('stopped_material_refused', true);
end $$;
insert into r select 'next_quote_gets_next_number', (select max(number) = 2 from public.quotes);
do $$ begin
  update public.quotes set status = 'issued' where window_name = 'Second';
  insert into r values ('empty_quote_cannot_be_issued', false);
exception when raise_exception then insert into r values ('empty_quote_cannot_be_issued', true);
end $$;

-- ===== user of A with customers view only: no quotes =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'user_without_right_sees_no_quotes', count(*) = 0 from public.quote_list;
do $$ begin
  insert into public.quotes (customer_id, window_name) select id, 'x' from public.customers;
  insert into r values ('user_without_right_cannot_add', false);
exception when insufficient_privilege then insert into r values ('user_without_right_cannot_add', true);
end $$;

-- ===== admin of B sees and changes nothing of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'other_factory_sees_no_quotes', count(*) = 0 from public.quote_list;
insert into r select 'other_factory_sees_no_lines', count(*) = 0 from public.quote_line_list;
with u as (update public.quotes set notes = 'x' returning 1)
  insert into r select 'other_factory_cannot_edit_quote', count(*) = 0 from u;
with d as (delete from public.quote_lines returning 1)
  insert into r select 'other_factory_cannot_delete_lines', count(*) = 0 from d;
do $$ begin
  insert into public.quote_lines (quote_id, material_id, quantity)
    select (select id from ids where name = 'v3'), (select id from ids where name = 'p1'), 1;
  insert into r values ('other_factory_cannot_add_lines', false);
exception when insufficient_privilege or foreign_key_violation or raise_exception then
  insert into r values ('other_factory_cannot_add_lines', true);
end $$;
do $$ begin
  perform public.new_quote_version((select id from ids where name = 'quote'), 'kept');
  insert into r values ('other_factory_cannot_copy_quote', false);
exception when no_data_found then insert into r values ('other_factory_cannot_copy_quote', true);
end $$;

reset role;
select name, ok from r;
