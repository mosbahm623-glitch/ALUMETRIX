-- An issued quote can't be changed by any road, and quantities worked out for another window can't be issued. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'edit'), ('00000000-0000-4000-8000-0000000000a3', 'systems', 'view');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.component_types (name) values ('Part');
insert into public.profile_systems (family_id, name) select id, 'Sys' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Slider' from public.profile_systems s, public.product_types t, public.opening_types o
  where t.name = 'شباك' and o.name = 'سحاب';
insert into public.variable_definitions (scope, name, code, kind, source) values ('model', 'Kind', 'kind', 'choice', 'input');
insert into public.variable_options (variable_id, name) select id, x from public.variable_definitions, (values ('One'), ('Two')) v(x);
insert into public.materials (name, category_id, purchase_unit_id, usage_unit_id)
  select v.n, c.id, u.id, u.id from (values ('Glass'), ('Lock'), ('Extra')) v(n), public.item_categories c, public.units u
  where c.name = 'زجاج' and u.name = 'قطعة';
insert into public.material_prices (material_id, price) select id, 100 from public.materials;
insert into ids select name, id from public.materials;
insert into ids select 'model', id from public.window_models;
insert into ids select 'type', id from public.component_types;
insert into ids select 'var', id from public.variable_definitions;
insert into ids select name, id from public.variable_options;
create function pg_temp.i(n text) returns uuid language sql as $$ select id from ids where name = n $$;
insert into ids select 'c_glass', public.save_model_component(null, pg_temp.i('model'), pg_temp.i('type'), pg_temp.i('Glass'), null, '[]', null, 'المساحة');
insert into ids select 'c_lock', public.save_model_component(null, pg_temp.i('model'), pg_temp.i('type'), pg_temp.i('Lock'), null, '[]', null, '1');
insert into public.customers (name, phone) values ('Old name', '1');
update public.company_settings set quote_terms = 'old terms';
insert into public.quotes (customer_id, window_name, model_id, width_cm, height_cm)
  select id, 'main', pg_temp.i('model'), 100, 100 from public.customers;
insert into ids select 'q', id from public.quotes;
select public.save_quote_inputs(pg_temp.i('q'), jsonb_build_array(jsonb_build_object('variable_id', pg_temp.i('var'), 'value', pg_temp.i('One'))));
create function pg_temp.fill(q uuid, qty numeric) returns void language sql as $$
  select public.fill_quote(q, jsonb_build_array(
    jsonb_build_object('component_id', pg_temp.i('c_glass'), 'material_id', pg_temp.i('Glass'), 'quantity', qty),
    jsonb_build_object('component_id', pg_temp.i('c_lock'), 'material_id', pg_temp.i('Lock'), 'quantity', 1))) $$;
create function pg_temp.refused(n text, sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
    insert into r values (n, false);
  exception when others then insert into r values (n, sqlerrm like '%' || msg || '%');
  end;
end $$;

-- ===== filling =====
select pg_temp.fill(pg_temp.i('q'), 1);
insert into public.quote_lines (quote_id, material_id, quantity) select pg_temp.i('q'), pg_temp.i('Extra'), 2;
insert into r select 'fill_adds_the_lines', count(*) = 3 and sum(amount) = 400 and not bool_or(out_of_date) from public.quote_line_list;
select pg_temp.fill(pg_temp.i('q'), 1);
insert into r select 'filling_again_replaces_and_keeps_typed_lines', count(*) = 3 and sum(amount) = 400 from public.quote_line_list;
select pg_temp.refused('component_must_be_of_the_model', format('insert into public.quote_lines (quote_id, material_id, quantity, component_id) values (%L, %L, 1, %L)',
  pg_temp.i('q'), pg_temp.i('Extra'), pg_temp.i('c_glass')), 'not a component');
select pg_temp.refused('fill_needs_components', format('select public.fill_quote(%L, ''[]'')', pg_temp.i('q')), 'needs its component');
insert into r select 'refused_fill_removed_nothing', count(*) = 3 from public.quote_lines;

-- ===== out of date =====
update public.quotes set width_cm = 300 where id = pg_temp.i('q');
insert into r select 'new_size_marks_only_filled_lines', count(*) filter (where out_of_date) = 2 and not bool_or(out_of_date and component_id is null) from public.quote_line_list;
select pg_temp.refused('old_size_cannot_be_issued', format('update public.quotes set status = ''issued'' where id = %L', pg_temp.i('q')), 'out of date');
update public.quote_lines set filled_for = '{}', quantity = 5 where component_id = pg_temp.i('c_glass');
insert into r select 'typing_a_quantity_does_not_hide_it', bool_or(out_of_date) from public.quote_line_list where component_id = pg_temp.i('c_glass');
update public.quotes set width_cm = 100 where id = pg_temp.i('q');
insert into r select 'same_size_again_is_fine', not bool_or(out_of_date) from public.quote_line_list;
select public.save_quote_inputs(pg_temp.i('q'), jsonb_build_array(jsonb_build_object('variable_id', pg_temp.i('var'), 'value', pg_temp.i('Two'))));
insert into r select 'new_choice_marks_them', bool_or(out_of_date) from public.quote_line_list;
select pg_temp.fill(pg_temp.i('q'), 1);
update public.quotes set notes = 'n', window_count = 2 where id = pg_temp.i('q');
insert into r select 'notes_and_count_do_not', not bool_or(out_of_date) from public.quote_line_list;
select pg_temp.refused('size_cannot_change_while_issuing', format('update public.quotes set status = ''issued'', width_cm = 300 where id = %L', pg_temp.i('q')), 'save the changes');
update public.quotes set status = 'issued', issued_details = '{"customer":{"name":"forged"}}' where id = pg_temp.i('q');
insert into r select 'issued', status = 'issued' and net_total = 800 from public.quote_list where id = pg_temp.i('q');

-- ===== frozen details =====
insert into ids select 'draft', null;
update public.customers set name = 'New name', phone = '2';
update public.company_settings set quote_terms = 'new terms';
insert into r select 'issued_quote_keeps_the_customer', customer_name = 'Old name' and issued_details #>> '{customer,phone}' = '1'
  and issued_details #>> '{info,quote_terms}' = 'old terms' and issued_details ->> 'company' = 'Factory A' from public.quote_list where id = pg_temp.i('q');
insert into r select 'link_shows_the_kept_details', s #>> '{customer,name}' = 'Old name' and s #>> '{info,quote_terms}' = 'old terms' and s ->> 'company' = 'Factory A'
  from (select public.shared_quote(public.create_quote_share(pg_temp.i('q'))) s) x;
insert into ids select 'v2', public.new_quote_version(pg_temp.i('q'), 'kept');
insert into r select 'new_version_has_todays_customer', customer_name = 'New name' and issued_details is null from public.quote_list where id = pg_temp.i('v2');
insert into r select 'new_version_keeps_components', count(component_id) = 2 and not bool_or(out_of_date) from public.quote_line_list where quote_id = pg_temp.i('v2');

-- ===== a plain user with the quotes right, straight to the tables =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
select pg_temp.refused('issued_line_cannot_be_moved', format('update public.quote_lines set quote_id = %L, price = 1, price_reason = ''x'' where quote_id = %L',
  pg_temp.i('v2'), pg_temp.i('q')), 'quote is issued');
select pg_temp.refused('draft_line_cannot_be_moved', format('update public.quote_lines set quote_id = %L where quote_id = %L',
  pg_temp.i('q'), pg_temp.i('v2')), 'cannot move');
select pg_temp.refused('issued_input_cannot_be_moved', format('update public.quote_input_values set quote_id = %L where quote_id = %L',
  pg_temp.i('v2'), pg_temp.i('q')), 'quote is issued');
select pg_temp.refused('issued_quote_cannot_be_filled', format('select pg_temp.fill(%L, 1)', pg_temp.i('q')), 'already issued');
insert into r select 'issued_total_is_the_same', net_total = 800 from public.quote_list where id = pg_temp.i('q');
select pg_temp.fill(pg_temp.i('v2'), 1);
insert into r select 'plain_user_may_fill_a_draft', count(*) = 3 from public.quote_lines where quote_id = pg_temp.i('v2');

select * from r;
