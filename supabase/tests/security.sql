-- Who may see and change what: each factory only its own rows, page rights per user, price history that can't be
-- rewritten, closed sign-ups. Runs inside a transaction that is rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

-- ===== admin of factory A adds a customer, a profile and three prices (past, recent, future) =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.customers (name, created_by) values ('Customer of A', '00000000-0000-4000-8000-0000000000a2');
insert into public.materials (kind, code, name, unit, bar_length_mm, weight_kg_per_m)
  values ('profile', 'A-100', 'Frame', 'kg', 6000, 1.2);
insert into ids select 'material_a', id from public.materials where code = 'A-100';
insert into public.material_prices (material_id, price, valid_from)
  select id, v.price, current_date + v.days from ids, (values (200, -10), (250, -1), (300, 5)) v(price, days);
insert into r select 'customer_added_by_is_who_signed_in', created_by = '00000000-0000-4000-8000-0000000000a1' from public.customers where name = 'Customer of A';
update public.customers set created_by = '00000000-0000-4000-8000-0000000000a2' where name = 'Customer of A';
insert into r select 'customer_added_by_never_changes', created_by = '00000000-0000-4000-8000-0000000000a1' from public.customers where name = 'Customer of A';
insert into public.material_prices (material_id, price, valid_from, created_by)
  select id, 100, current_date - 20, '00000000-0000-4000-8000-0000000000a2' from ids;
insert into r select 'price_added_by_is_who_signed_in', bool_and(created_by = '00000000-0000-4000-8000-0000000000a1') from public.material_prices;
insert into r select 'admin_sees_own_customer', count(*) = 1 from public.customers;
insert into r select 'new_row_gets_own_company',
  (select company_id from public.customers) = '00000000-0000-4000-8000-00000000c0a1';
insert into r select 'price_today_is_newest_started', (select current_price from public.material_list) = 250;
insert into r select 'sees_only_own_company', count(*) = 1 from public.companies;
with u as (update public.material_prices set price = 1 returning 1)
  insert into r select 'price_cannot_be_changed', count(*) = 0 from u;
with d as (delete from public.material_prices returning 1)
  insert into r select 'price_cannot_be_deleted', count(*) = 0 from d;
do $$ begin
  update public.materials set unit = 'm' where code = 'A-100';
  insert into r values ('priced_material_unit_locked', false);
exception when raise_exception then insert into r values ('priced_material_unit_locked', true);
end $$;
do $$ begin
  insert into public.materials (kind, code, name, unit) values ('profile', 'A-200', 'No bar length', 'm');
  insert into r values ('profile_needs_bar_length', false);
exception when check_violation then insert into r values ('profile_needs_bar_length', true);
end $$;
insert into public.materials (kind, code, name, unit) values ('accessory', 'A-300', 'Silicone', 'pack');
insert into public.materials (kind, code, name, unit) values ('accessory', 'A-301', 'Screws by weight', 'kg');
insert into r select 'any_kind_takes_pack_or_kilo', count(*) = 2 from public.materials where code in ('A-300', 'A-301');
do $$ begin
  insert into public.materials (kind, code, name, unit, bar_length_mm) values ('profile', 'A-400', 'No weight', 'kg', 6000);
  insert into r values ('profile_by_kilo_needs_weight', false);
exception when check_violation then insert into r values ('profile_by_kilo_needs_weight', true);
end $$;

-- ===== admin of factory B sees and changes nothing of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'other_factory_sees_no_customers', count(*) = 0 from public.customers;
insert into r select 'other_factory_sees_no_materials', count(*) = 0 from public.material_list;
insert into r select 'other_factory_sees_no_prices', count(*) = 0 from public.material_prices;
insert into r select 'other_factory_sees_only_own_people', count(*) = 1 from public.profiles;
do $$ begin
  insert into public.customers (company_id, name) values ('00000000-0000-4000-8000-00000000c0a1', 'sneaky');
  insert into r values ('other_factory_cannot_add_into_a', false);
exception when insufficient_privilege then insert into r values ('other_factory_cannot_add_into_a', true);
end $$;
do $$ begin
  insert into public.material_prices (material_id, price) select id, 1 from ids;
  insert into r values ('other_factory_cannot_price_a_material', false);
exception when insufficient_privilege then insert into r values ('other_factory_cannot_price_a_material', true);
end $$;
with u as (update public.customers set name = 'x' returning 1)
  insert into r select 'other_factory_cannot_edit_a', count(*) = 0 from u;

-- ===== owner of A has every page =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
insert into r select 'owner_sees_materials', count(*) = 3 from public.materials;

-- ===== user of A may only look at customers =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'viewer_sees_customers', count(*) = 1 from public.customers;
insert into r select 'viewer_without_right_sees_no_materials', count(*) = 0 from public.material_list;
do $$ begin
  insert into public.customers (name) values ('not allowed');
  insert into r values ('viewer_cannot_add_customer', false);
exception when insufficient_privilege then insert into r values ('viewer_cannot_add_customer', true);
end $$;
with u as (update public.customers set name = 'x' returning 1)
  insert into r select 'viewer_cannot_edit_customer', count(*) = 0 from u;

-- ===== a stopped account sees nothing =====
reset role;
select set_config('request.jwt.claims', '', true);
update public.profiles set is_active = false where id = '00000000-0000-4000-8000-0000000000a3';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'stopped_account_sees_nothing', count(*) = 0 from public.customers;

-- ===== a stopped factory sees nothing =====
reset role;
update public.companies set is_active = false where id = '00000000-0000-4000-8000-00000000c0a1';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into r select 'stopped_factory_sees_nothing', count(*) = 0 from public.customers;

-- ===== not signed in =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'visitor_sees_nothing', (select count(*) from public.customers) + (select count(*) from public.companies) = 0;

-- ===== sign-ups are closed =====
reset role;
do $$ begin
  insert into auth.users (email) values ('stranger@test.local');
  insert into r values ('unlisted_email_cannot_sign_up', false);
exception when raise_exception then insert into r values ('unlisted_email_cannot_sign_up', true);
end $$;
insert into r select 'listed_email_gets_company_and_role_from_list',
  (select company_id = '00000000-0000-4000-8000-00000000c0b1' and role = 'admin'
   from public.profiles where id = '00000000-0000-4000-8000-0000000000b1');

select name, ok from r;
