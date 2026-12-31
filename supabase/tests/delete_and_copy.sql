-- Deleting drafts and unused customers, and copying a model: who may, what is refused, what the copy holds. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
create function pg_temp.i(n text) returns uuid language sql as $$ select id from ids where name = n $$;

-- ===== admin of A =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.component_types (name) values ('Part');
insert into public.profile_systems (family_id, name) select id, 'Sys' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name, description)
  select s.id, t.id, o.id, 'Slider', 'about it' from public.profile_systems s, public.product_types t, public.opening_types o
  where t.name = 'شباك' and o.name = 'سحاب';
insert into public.variable_definitions (scope, name, code, kind, source) values
  ('model', 'Kind', 'kind', 'choice', 'input'), ('model', 'Sashes', 'sashes', 'number', 'fixed');
insert into public.variable_definitions (scope, component_type_id, name, code, kind, source)
  select 'component', id, 'Thick', 'thick', 'number', 'fixed' from public.component_types;
insert into public.variable_options (variable_id, name) select id, 'One' from public.variable_definitions where code = 'kind';
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select 'Glass', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'زجاج' and u.name = 'قطعة';
insert into public.material_prices (material_id, price) select id, 100 from public.materials;
insert into ids select 'model', id from public.window_models;
insert into ids select code, id from public.variable_definitions;
insert into ids select 'one', id from public.variable_options;
insert into ids select 'glass', id from public.materials;
select public.save_model_variables(pg_temp.i('model'), jsonb_build_array(jsonb_build_object('variable_id', pg_temp.i('sashes'), 'value', '2')));
insert into ids select 'part', public.save_model_component(null, pg_temp.i('model'), (select id from public.component_types), pg_temp.i('glass'), 'note',
  jsonb_build_array(jsonb_build_object('variable_id', pg_temp.i('thick'), 'value', '6')), 'g1', 'المساحة', pg_temp.i('one'));
insert into ids select 'part2', public.save_model_component(null, pg_temp.i('model'), (select id from public.component_types), pg_temp.i('glass'), null, '[]', 'g2', '1');

insert into ids select 'copy', public.copy_model(pg_temp.i('model'), ' Slider B ');
insert into r select 'copy_has_its_name_and_details', name = 'Slider B' and description = 'about it' and is_active
  from public.window_models where id = pg_temp.i('copy');
insert into r select 'copy_has_the_variables', count(*) = 1 and min(value) = '2' from public.model_variables where model_id = pg_temp.i('copy');
insert into r select 'copy_has_the_components',
  jsonb_agg(jsonb_build_array(code, quantity, notes, material_id, only_option_id, values) order by code)
  = (select jsonb_agg(jsonb_build_array(code, quantity, notes, material_id, only_option_id, values) order by code)
     from public.model_component_list where model_id = pg_temp.i('model'))
  and count(*) = 2
  from public.model_component_list where model_id = pg_temp.i('copy');
update public.model_components set quantity = '9' where model_id = pg_temp.i('copy');
insert into r select 'changing_the_copy_leaves_the_first', count(*) = 0 from public.model_components
  where model_id = pg_temp.i('model') and quantity = '9';
do $$ begin
  perform public.copy_model(pg_temp.i('model'), 'Slider');
  insert into r values ('copy_needs_a_free_name', false);
exception when unique_violation then insert into r values ('copy_needs_a_free_name', true);
end $$;

insert into public.customers (name) values ('Busy'), ('Free');
insert into public.quotes (customer_id, window_name, model_id) select id, 'draft', pg_temp.i('model') from public.customers where name = 'Busy';
insert into ids select 'draft', id from public.quotes;
select public.save_quote_inputs(pg_temp.i('draft'), jsonb_build_array(jsonb_build_object('variable_id', pg_temp.i('kind'), 'value', pg_temp.i('one'))));
insert into public.quote_lines (quote_id, material_id, quantity) values (pg_temp.i('draft'), pg_temp.i('glass'), 1);
with q as (insert into public.quotes (customer_id, window_name) select id, 'issued' from public.customers where name = 'Busy' returning id)
  insert into ids select 'issued', id from q;
insert into public.quote_lines (quote_id, material_id, quantity) values (pg_temp.i('issued'), pg_temp.i('glass'), 1);
update public.quotes set status = 'issued' where id = pg_temp.i('issued');
do $$ begin
  delete from public.customers where name = 'Busy';
  insert into r values ('customer_with_quotes_stays', false);
exception when foreign_key_violation then insert into r values ('customer_with_quotes_stays', true);
end $$;

-- ===== a user who only looks deletes and copies nothing =====
reset role;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'view'), ('00000000-0000-4000-8000-0000000000a3', 'systems', 'view');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
with d as (delete from public.quotes returning 1) insert into r select 'viewer_deletes_no_quote', count(*) = 0 from d;
with d as (delete from public.customers returning 1) insert into r select 'viewer_deletes_no_customer', count(*) = 0 from d;
do $$ begin
  perform public.copy_model(pg_temp.i('model'), 'Mine');
  insert into r values ('viewer_copies_no_model', false);
exception when insufficient_privilege then insert into r values ('viewer_copies_no_model', true);
end $$;

-- ===== another factory reaches none of it =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
with d as (delete from public.quotes returning 1) insert into r select 'other_factory_deletes_no_quote', count(*) = 0 from d;
with d as (delete from public.customers returning 1) insert into r select 'other_factory_deletes_no_customer', count(*) = 0 from d;
do $$ begin
  perform public.copy_model(pg_temp.i('model'), 'Stolen');
  insert into r values ('other_factory_copies_no_model', false);
exception when others then insert into r values ('other_factory_copies_no_model', sqlerrm = 'model not found');
end $$;

-- ===== back to the admin =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
with d as (delete from public.quotes returning id)
  insert into r select 'only_the_draft_is_deleted', count(*) = 1 and bool_and(id = pg_temp.i('draft')) from d;
insert into r select 'its_lines_and_values_go_with_it',
  (select count(*) from public.quote_lines where quote_id = pg_temp.i('draft')) = 0
  and (select count(*) from public.quote_input_values where quote_id = pg_temp.i('draft')) = 0;
insert into r select 'issued_quote_keeps_its_line', count(*) = 1 from public.quote_lines where quote_id = pg_temp.i('issued');
with d as (delete from public.customers where name = 'Free' returning 1) insert into r select 'free_customer_deleted', count(*) = 1 from d;
reset role;
select name, ok from r;
