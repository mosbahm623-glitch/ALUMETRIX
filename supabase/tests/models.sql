-- Models: seeded type/opening lists, who may change them, size checks, a quote naming its model (kept by new versions,
-- no delete of a used model), each factory sees only its own. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

insert into r select 'factory_gets_product_types', count(*) = 4 from public.product_types;
insert into r select 'factory_gets_opening_types', count(*) = 8 from public.opening_types;

-- ===== admin of A =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.profile_systems (family_id, name) select id, 'Sys M' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name, sash_count, min_width_cm, max_width_cm,
                                  features)
  select s.id, t.id, o.id, 'Slider 2', 2, 100, 300, '[{"name":"glass","value":"double"}]'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys M' and t.name = 'شباك' and o.name = 'سحاب';
insert into ids select 'model', id from public.window_models;
insert into r select 'model_listed_with_names',
  system_name = 'Sys M' and product_type_name = 'شباك' and opening_type_name = 'سحاب' and sash_count = 2
  and features -> 0 ->> 'value' = 'double' from public.model_list;
do $$ begin
  insert into public.window_models (system_id, product_type_id, opening_type_id, name, min_width_cm, max_width_cm)
    select s.id, t.id, o.id, 'Bad size', 300, 100
    from public.profile_systems s, public.product_types t, public.opening_types o
    where s.name = 'Sys M' and t.name = 'شباك' and o.name = 'سحاب';
  insert into r values ('min_over_max_refused', false);
exception when check_violation then insert into r values ('min_over_max_refused', true);
end $$;
do $$ begin
  insert into public.window_models (system_id, product_type_id, opening_type_id, name, sash_count)
    select s.id, t.id, o.id, 'Zero sashes', 0
    from public.profile_systems s, public.product_types t, public.opening_types o
    where s.name = 'Sys M' and t.name = 'شباك' and o.name = 'سحاب';
  insert into r values ('zero_sashes_refused', false);
exception when check_violation then insert into r values ('zero_sashes_refused', true);
end $$;
insert into public.product_types (name) values ('بوابة');
insert into r select 'new_type_added_without_code', count(*) = 3 from public.product_types;
insert into r select 'model_change_logged', count(*) = 1 from public.change_log
  where table_name = 'window_models' and action = 'insert';

-- a quote naming the model; a new version keeps it
insert into public.customers (name) values ('Customer M');
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'MP', 'Item', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'قطاع' and u.name = 'متر';
insert into public.material_prices (material_id, price, valid_from)
  select id, 100, current_date - 1 from public.materials where code = 'MP';
insert into public.quotes (customer_id, window_name, model_id)
  select c.id, 'w', (select id from ids where name = 'model') from public.customers c;
insert into ids select 'quote', id from public.quotes;
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 2 from public.materials where code = 'MP';
insert into r select 'quote_shows_model', model_name = 'Slider 2' from public.quote_list;
do $$ begin
  delete from public.window_models;
  insert into r values ('used_model_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_model_cannot_be_deleted', true);
end $$;
update public.quotes set status = 'issued' where id = (select id from ids where name = 'quote');
insert into ids select 'v2', public.new_quote_version((select id from ids where name = 'quote'), 'current');
insert into r select 'new_version_keeps_model',
  (select model_id from public.quotes where id = (select id from ids where name = 'v2'))
  = (select id from ids where name = 'model');
do $$ begin
  update public.quotes set model_id = null where id = (select id from ids where name = 'quote');
  insert into r values ('issued_quote_model_locked', false);
exception when raise_exception then insert into r values ('issued_quote_model_locked', true);
end $$;
-- an unused model can be deleted
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Unused'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys M' and t.name = 'باب' and o.name = 'مفصلي';
delete from public.window_models where name = 'Unused';
insert into r select 'unused_model_deleted', count(*) = 0 from public.window_models where name = 'Unused';

-- ===== user A: quotes page only: reads models, cannot change them or the lists =====
reset role;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'edit');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'quotes_user_reads_models', count(*) = 1 from public.model_list;
update public.window_models set name = 'Hacked';
insert into r select 'quotes_user_model_unchanged', count(*) = 0 from public.window_models where name = 'Hacked';
do $$ declare n int; begin
  insert into public.product_types (name) values ('x');
  insert into r values ('user_cannot_add_type', false);
exception when others then insert into r values ('user_cannot_add_type', true);
end $$;

-- ===== factory B sees none of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'factory_b_sees_no_models', count(*) = 0 from public.model_list;
insert into r select 'factory_b_sees_only_own_types', count(*) = 2 from public.product_types;

reset role;
select name, ok from r;
