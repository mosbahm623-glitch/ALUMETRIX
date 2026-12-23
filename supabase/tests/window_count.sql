-- The quantities on a quote are for one window; the total, list total, net total and tax lines are those figures times
-- the count of identical windows. An issued quote keeps its tax lines. Runs inside a transaction that is rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.customers (name) values ('Customer of A');
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'P001', 'Frame', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'قطاع' and u.name = 'متر';
insert into public.material_prices (material_id, price, valid_from)
  select id, 100, current_date - 1 from public.materials where code = 'P001';
insert into public.quotes (customer_id, window_name, width_cm, height_cm, window_count)
  select id, 'Windows', 150, 120, 1 from public.customers;
insert into ids select 'quote', id from public.quotes;
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 10 from public.materials where code = 'P001';

-- one window: 10 x 100 = 1000, VAT 14% = 140
insert into r select 'one_window_is_the_line_total',
  (select total = 1000 and net_total = 1000 and list_total = 1000 and tax_total = 140 from public.quote_list);

-- three identical windows: everything times three, the lines stay one-window figures
update public.quotes set window_count = 3;
insert into r select 'three_windows_triple_the_totals',
  (select total = 3000 and net_total = 3000 and list_total = 3000 and tax_total = 420 from public.quote_list);
insert into r select 'tax_base_is_the_whole_quote',
  (select count(*) = 1 and bool_and(base = 3000 and amount = 420) from public.quote_tax_list where name like '%القيمة%');
insert into r select 'line_stays_one_window',
  (select amount = 1000 and quantity = 10 from public.quote_line_list);

-- issuing keeps the tax lines for the whole quote, and they stay as they are
update public.quotes set status = 'issued';
insert into r select 'issued_keeps_tax_for_all_windows',
  (select count(*) = 1 and bool_and(base = 3000 and amount = 420) from public.quote_taxes);
insert into r select 'issued_totals_match',
  (select net_total = 3000 and tax_total = 420 from public.quote_list);

select name, ok from r;
