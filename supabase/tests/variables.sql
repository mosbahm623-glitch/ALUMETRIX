-- Variables: defined from the app (nothing seeded), fixed vs input model variables, applicability by product type and
-- opening method, kind checks, identity locked once used, the frozen copy of a model in each quote (later edits do
-- not reach it; new versions keep it; a draft refreshes on request), size limits taken from the frozen copy,
-- typed inputs, who may change what, each factory sees only its own. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

insert into r select 'no_variables_seeded', count(*) = 0 from public.variable_definitions;

-- ===== admin of A =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.profile_systems (family_id, name) select id, 'Sys V' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Slider'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys V' and t.name = 'شباك' and o.name = 'سحاب';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Door'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys V' and t.name = 'باب' and o.name = 'مفصلي';
insert into ids select 'slider', id from public.window_models where name = 'Slider';
insert into ids select 'door', id from public.window_models where name = 'Door';

insert into public.variable_definitions (scope, name, code, kind, source, sort) values
  ('model', 'Sashes', 'sash_count', 'number', 'fixed', 1);
insert into public.variable_definitions (scope, name, code, kind, source, size_role, unit_id, is_required, sort)
  select 'model', 'Width', 'width', 'number', 'input', 'width', id, true, 2 from public.units where name = 'متر';
insert into public.variable_definitions (scope, name, code, kind, source, size_role, sort)
  values ('model', 'Height', 'height', 'number', 'input', 'height', 3);
insert into public.variable_definitions (scope, name, code, kind, source, sort)
  values ('model', 'Glass kind', 'glass_kind', 'choice', 'fixed', 4);
insert into public.variable_definitions (scope, name, code, kind, source, product_type_id, sort)
  select 'model', 'Lock points', 'lock_points', 'number', 'fixed', id, 5 from public.product_types where name = 'باب';
insert into public.variable_definitions (scope, name, code, kind, source, sort)
  values ('model', 'Mesh', 'mesh', 'yes_no', 'fixed', 6);
insert into public.variable_definitions (scope, name, code, kind, source, sort)
  values ('model', 'Handles', 'handles', 'number', 'input', 7);
insert into ids select code, id from public.variable_definitions;
insert into public.variable_options (variable_id, name)
  select id, x from public.variable_definitions, (values ('single'), ('double')) o(x) where code = 'glass_kind';
insert into ids select 'opt_' || name, id from public.variable_options;

-- identity rules at definition time
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind) values ('model', 'Dup', 'width', 'number');
  insert into r values ('same_code_refused_in_model_scope', false);
exception when unique_violation then insert into r values ('same_code_refused_in_model_scope', true);
end $$;
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind) values ('model', 'Bad', 'Bad Code', 'number');
  insert into r values ('bad_code_refused', false);
exception when check_violation then insert into r values ('bad_code_refused', true);
end $$;
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind, source) values ('model', 'Txt', 'txt_in', 'text', 'input');
  insert into r values ('text_input_refused', false);
exception when check_violation then insert into r values ('text_input_refused', true);
end $$;
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind, source, size_role)
    values ('model', 'W2', 'w2', 'number', 'input', 'width');
  insert into r values ('second_width_refused', false);
exception when unique_violation then insert into r values ('second_width_refused', true);
end $$;
do $$ begin
  insert into public.variable_options (variable_id, name) select id, 'x' from public.variable_definitions where code = 'handles';
  insert into r values ('option_on_non_choice_refused', false);
exception when check_violation then insert into r values ('option_on_non_choice_refused', true);
end $$;

-- the slider's values: fixed ones keep a value, inputs keep limits
select public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
  jsonb_build_object('variable_id', (select id from ids where name = 'sash_count'), 'value', '2'),
  jsonb_build_object('variable_id', (select id from ids where name = 'width'), 'min', 100, 'max', 300),
  jsonb_build_object('variable_id', (select id from ids where name = 'height'), 'min', 50, 'max', 200),
  jsonb_build_object('variable_id', (select id from ids where name = 'glass_kind'), 'value',
                     (select id::text from ids where name = 'opt_double')),
  jsonb_build_object('variable_id', (select id from ids where name = 'mesh'), 'value', 'true'),
  jsonb_build_object('variable_id', (select id from ids where name = 'handles'), 'min', 1, 'max', 4)));
insert into r select 'values_saved', count(*) = 6 from public.model_variables;

-- bad values
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'sash_count'), 'value', 'two')));
  insert into r values ('number_refuses_text', false);
exception when check_violation then insert into r values ('number_refuses_text', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'width'), 'min', 300, 'max', 100)));
  insert into r values ('min_over_max_refused', false);
exception when check_violation then insert into r values ('min_over_max_refused', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'width'), 'value', '100')));
  insert into r values ('input_refuses_value', false);
exception when check_violation then insert into r values ('input_refuses_value', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'sash_count'), 'min', 1, 'max', 2)));
  insert into r values ('fixed_refuses_limits', false);
exception when check_violation then insert into r values ('fixed_refuses_limits', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'mesh'), 'value', 'maybe')));
  insert into r values ('yes_no_refuses_other', false);
exception when check_violation then insert into r values ('yes_no_refuses_other', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'glass_kind'), 'value', 'double')));
  insert into r values ('choice_refuses_non_option', false);
exception when check_violation then insert into r values ('choice_refuses_non_option', true);
end $$;
-- a door-only variable does not apply to a window
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'lock_points'), 'value', '3')));
  insert into r values ('variable_of_other_product_refused', false);
exception when check_violation then insert into r values ('variable_of_other_product_refused', true);
end $$;
select public.save_model_variables((select id from ids where name = 'door'), jsonb_build_array(
  jsonb_build_object('variable_id', (select id from ids where name = 'lock_points'), 'value', '3')));
insert into r select 'variable_of_own_product_accepted', count(*) = 1 from public.model_variables
  where model_id = (select id from ids where name = 'door');
insert into r select 'failed_saves_left_slider_intact', count(*) = 6 from public.model_variables
  where model_id = (select id from ids where name = 'slider');

-- identity locked once used; the name stays editable; unused ones change freely
do $$ begin
  update public.variable_definitions set code = 'sashes' where code = 'sash_count';
  insert into r values ('used_code_locked', false);
exception when raise_exception then insert into r values ('used_code_locked', true);
end $$;
do $$ begin
  update public.variable_definitions set kind = 'text' where code = 'mesh';
  insert into r values ('used_kind_locked', false);
exception when raise_exception then insert into r values ('used_kind_locked', true);
end $$;
update public.variable_definitions set name = 'Number of sashes' where code = 'sash_count';
insert into r select 'used_name_editable', count(*) = 1 from public.variable_definitions where name = 'Number of sashes';
do $$ begin
  delete from public.variable_definitions where code = 'sash_count';
  insert into r values ('used_variable_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_variable_cannot_be_deleted', true);
end $$;
do $$ begin
  delete from public.variable_options where name = 'double';
  insert into r values ('used_option_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_option_cannot_be_deleted', true);
end $$;
insert into public.variable_definitions (scope, name, code, kind) values ('model', 'Spare', 'spare', 'text');
update public.variable_definitions set code = 'spare2', kind = 'number' where code = 'spare';
insert into r select 'unused_identity_editable', count(*) = 1 from public.variable_definitions where code = 'spare2';
insert into r select 'variable_change_logged', count(*) >= 1 from public.change_log where table_name = 'variable_definitions';

-- ===== a quote freezes its model =====
insert into public.customers (name) values ('Customer V');
insert into public.quotes (customer_id, window_name, model_id, width_cm, height_cm)
  select c.id, 'w', (select id from ids where name = 'slider'), 150, 100 from public.customers c;
insert into ids select 'quote', id from public.quotes;
insert into r select 'quote_has_frozen_copy',
  model_snapshot -> 'model' ->> 'name' = 'Slider' and model_snapshot -> 'model' -> 'product_type' ->> 'name' = 'شباك'
  and model_snapshot -> 'model' ->> 'captured_at' is null and model_snapshot ->> 'captured_at' is not null
  from public.quotes;
insert into r select 'frozen_copy_has_variables_with_values',
  (select x ->> 'value' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'sash_count') = '2'
  and (select x ->> 'value' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'glass_kind') = 'double'
  and (select (x ->> 'max')::numeric from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'width') = 300
  and (select x ->> 'unit' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'width') = 'متر'
  from public.quotes;
insert into r select 'frozen_copy_skips_other_product_variables',
  not exists (select 1 from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'lock_points')
  from public.quotes;

-- later edits of the model, of a variable and of the limits do not reach the old copy
update public.variable_definitions set name = 'Renamed sashes' where code = 'sash_count';
select public.save_model_variables((select id from ids where name = 'slider'), jsonb_build_array(
  jsonb_build_object('variable_id', (select id from ids where name = 'sash_count'), 'value', '3'),
  jsonb_build_object('variable_id', (select id from ids where name = 'width'), 'min', 10, 'max', 400)));
update public.window_models set name = 'Slider renamed' where id = (select id from ids where name = 'slider');
insert into r select 'edits_do_not_reach_the_quote_copy',
  model_snapshot -> 'model' ->> 'name' = 'Slider'
  and (select x ->> 'value' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'sash_count') = '2'
  and (select x ->> 'name' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'sash_count') = 'Number of sashes'
  and (select (x ->> 'max')::numeric from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'width') = 300
  from public.quotes where id = (select id from ids where name = 'quote');
-- a client cannot forge the copy
update public.quotes set model_snapshot = '{"x":1}'::jsonb where id = (select id from ids where name = 'quote');
insert into r select 'copy_cannot_be_forged', model_snapshot -> 'model' ->> 'name' = 'Slider' from public.quotes;
-- the size is checked against the frozen limits (100..300), not the live ones (10..400)
update public.quotes set width_cm = 250 where id = (select id from ids where name = 'quote');
insert into r select 'size_within_frozen_limits_accepted', width_cm = 250 from public.quotes;
do $$ begin
  update public.quotes set width_cm = 400 where id = (select id from ids where name = 'quote');
  insert into r values ('size_over_frozen_max_refused', false);
exception when raise_exception then insert into r values ('size_over_frozen_max_refused', true);
end $$;
do $$ begin
  update public.quotes set height_cm = 20 where id = (select id from ids where name = 'quote');
  insert into r values ('size_under_frozen_min_refused', false);
exception when raise_exception then insert into r values ('size_under_frozen_min_refused', true);
end $$;

-- typed inputs: only the model's input variables, within the frozen limits
select public.save_quote_inputs((select id from ids where name = 'quote'),
  jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'handles'), 'value', '2')));
insert into r select 'input_saved', count(*) = 1 from public.quote_input_values;
do $$ begin
  perform public.save_quote_inputs((select id from ids where name = 'quote'),
    jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'handles'), 'value', '9')));
  insert into r values ('input_over_limit_refused', false);
exception when check_violation then insert into r values ('input_over_limit_refused', true);
end $$;
do $$ begin
  perform public.save_quote_inputs((select id from ids where name = 'quote'),
    jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'sash_count'), 'value', '2')));
  insert into r values ('fixed_variable_not_an_input', false);
exception when check_violation then insert into r values ('fixed_variable_not_an_input', true);
end $$;
insert into r select 'failed_input_save_kept_nothing_new', count(*) = 1 from public.quote_input_values;

-- the draft takes a fresh copy on request
select public.refresh_quote_model((select id from ids where name = 'quote'));
insert into r select 'refresh_takes_new_copy',
  model_snapshot -> 'model' ->> 'name' = 'Slider renamed'
  and (select x ->> 'value' from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'sash_count') = '3'
  from public.quotes where id = (select id from ids where name = 'quote');

-- issuing keeps the copy; a new version keeps copy and inputs, even after the model changes again
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'P001', 'Item', c.id, u.id, u.id from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'متر';
insert into public.material_prices (material_id, price, valid_from) select id, 100, current_date - 1 from public.materials where code = 'P001';
update public.window_models set name = 'Slider renamed' where id = (select id from ids where name = 'slider');
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 1 from public.materials where code = 'P001';
update public.quotes set width_cm = 15 where id = (select id from ids where name = 'quote');
update public.quotes set status = 'issued' where id = (select id from ids where name = 'quote');
insert into r select 'issued_keeps_copy', model_snapshot -> 'model' ->> 'name' = 'Slider renamed'
  from public.quotes where id = (select id from ids where name = 'quote');
do $$ begin
  perform public.refresh_quote_model((select id from ids where name = 'quote'));
  insert into r values ('issued_quote_cannot_refresh', false);
exception when others then insert into r values ('issued_quote_cannot_refresh', true);
end $$;
do $$ begin
  perform public.save_quote_inputs((select id from ids where name = 'quote'), '[]'::jsonb);
  insert into r values ('issued_quote_inputs_locked', false);
exception when raise_exception then insert into r values ('issued_quote_inputs_locked', true);
end $$;
update public.window_models set name = 'Slider 3rd' where id = (select id from ids where name = 'slider');
insert into ids select 'v2', public.new_quote_version((select id from ids where name = 'quote'), 'current');
insert into r select 'new_version_keeps_copy_and_inputs',
  q.model_snapshot -> 'model' ->> 'name' = 'Slider renamed'
  and (select count(*) from public.quote_input_values i where i.quote_id = q.id) = 1
  from public.quotes q where q.id = (select id from ids where name = 'v2');
select public.refresh_quote_model((select id from ids where name = 'v2'));
insert into r select 'new_version_can_refresh', model_snapshot -> 'model' ->> 'name' = 'Slider 3rd'
  from public.quotes where id = (select id from ids where name = 'v2');
-- the quote list shows the model; the frozen copy travels with it
insert into r select 'quote_list_has_copy', count(*) = 2 and bool_and(model_snapshot is not null) from public.quote_list;

-- a quote naming a model without sizes inside no limits is fine; one without a model has no copy
insert into public.quotes (customer_id, window_name) select id, 'plain' from public.customers;
insert into r select 'quote_without_model_has_no_copy', model_snapshot is null from public.quotes where window_name = 'plain';

-- a required input (width has a size role: the quote's own width) must be present to issue
insert into public.quotes (customer_id, window_name, model_id, height_cm)
  select id, 'nowidth', (select id from ids where name = 'door'), 100 from public.customers;
insert into r select 'door_copy_has_own_variable',
  exists (select 1 from jsonb_array_elements(model_snapshot -> 'variables') x where x ->> 'code' = 'lock_points')
  from public.quotes where window_name = 'nowidth';

-- ===== user A with the quotes page only: reads, cannot define variables or set model values =====
reset role;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'edit');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'quotes_user_reads_variables', count(*) > 0 from public.variable_definitions;
insert into r select 'quotes_user_reads_model_values', count(*) > 0 from public.model_variables;
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind) values ('model', 'x', 'xx', 'text');
  insert into r values ('user_cannot_define_variable', false);
exception when others then insert into r values ('user_cannot_define_variable', true);
end $$;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'door'), '[]'::jsonb);
  insert into r values ('user_cannot_set_model_values', false);
exception when others then insert into r values ('user_cannot_set_model_values', true);
end $$;
update public.variable_definitions set name = 'Hacked';
insert into r select 'user_variable_unchanged', count(*) = 0 from public.variable_definitions where name = 'Hacked';

-- ===== factory B sees none of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'factory_b_sees_no_variables', count(*) = 0 from public.variable_definitions;
insert into r select 'factory_b_sees_no_values', count(*) = 0 from public.model_variables;
insert into r select 'factory_b_sees_no_inputs', count(*) = 0 from public.quote_input_values;
do $$ begin
  perform public.save_model_variables((select id from ids where name = 'door'), '[]'::jsonb);
  insert into r values ('factory_b_cannot_set_a_model_values', false);
exception when others then insert into r values ('factory_b_cannot_set_a_model_values', true);
end $$;
do $$ begin
  insert into public.model_variables (model_id, variable_id, value)
    values ((select id from ids where name = 'door'), (select id from ids where name = 'lock_points'), '1');
  insert into r values ('factory_b_cannot_use_a_variable', false);
exception when others then insert into r values ('factory_b_cannot_use_a_variable', true);
end $$;

reset role;
select name, ok from r;
