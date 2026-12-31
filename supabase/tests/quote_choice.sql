-- A choice made with each window on a quote, and components counted for one choice only. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.component_types (name) values ('Glass');
insert into public.profile_systems (family_id, name) select id, 'Sys' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Slider' from public.profile_systems s, public.product_types t, public.opening_types o
  where t.name = 'شباك' and o.name = 'سحاب';
insert into public.variable_definitions (scope, name, code, kind, source, is_required)
  values ('model', 'Glass kind', 'glass_kind', 'choice', 'input', true);
insert into r values ('choice_may_be_an_input', true);
insert into public.variable_definitions (scope, name, code, kind, source, product_type_id)
  select 'model', 'Door kind', 'door_kind', 'choice', 'input', id from public.product_types where name = 'باب';
insert into public.variable_definitions (scope, name, code, kind) values ('model', 'Fixed kind', 'fixed_kind', 'choice');
insert into public.variable_options (variable_id, name, sort)
  select d.id, x.name, x.sort from public.variable_definitions d,
    (values ('glass_kind', 'Single', 1), ('glass_kind', 'Double', 2), ('door_kind', 'D', 1), ('fixed_kind', 'F', 1)) x(code, name, sort)
  where d.code = x.code;
insert into ids select 'model', id from public.window_models;
insert into ids select 'type', id from public.component_types;
insert into ids select 'var', id from public.variable_definitions where code = 'glass_kind';
insert into ids select name, id from public.variable_options;

do $$ begin
  insert into public.variable_definitions (scope, name, code, kind, source) values ('model', 'T', 't_in', 'text', 'input');
  insert into r values ('text_input_still_refused', false);
exception when check_violation then insert into r values ('text_input_still_refused', true);
end $$;
do $$ begin
  insert into public.variable_definitions (scope, name, code, kind, source, size_role) values ('model', 'W', 'w_in', 'choice', 'input', 'width');
  insert into r values ('size_must_be_a_number', false);
exception when check_violation then insert into r values ('size_must_be_a_number', true);
end $$;

-- ===== a component of one choice =====
insert into ids select 'single_c', public.save_model_component(null, (select id from ids where name = 'model'),
  (select id from ids where name = 'type'), null, null, '[]', null, '1', (select id from ids where name = 'Single'));
insert into ids select 'always_c', public.save_model_component(null, (select id from ids where name = 'model'),
  (select id from ids where name = 'type'), null, null, '[]', null, '1');
insert into r select 'component_keeps_its_option', only_option_id = (select id from ids where name = 'Single')
  from public.model_component_list where id = (select id from ids where name = 'single_c');
insert into r select 'component_without_option_is_always', only_option_id is null
  from public.model_component_list where id = (select id from ids where name = 'always_c');
do $$ declare o text; begin
  foreach o in array array['D', 'F'] loop
    begin
      perform public.save_model_component(null, (select id from ids where name = 'model'), (select id from ids where name = 'type'),
        null, null, '[]', null, '1', (select id from ids where name = o));
      insert into r values ('refuses_option_' || lower(o), false);
    exception when check_violation then insert into r values ('refuses_option_' || lower(o), true);
    end;
  end loop;
end $$;
do $$ begin
  delete from public.variable_options where name = 'Single';
  insert into r values ('used_option_cannot_go', false);
exception when foreign_key_violation then insert into r values ('used_option_cannot_go', true);
end $$;
do $$ begin
  update public.variable_definitions set source = 'fixed' where code = 'glass_kind';
  insert into r values ('used_choice_keeps_its_source', false);
exception when raise_exception then insert into r values ('used_choice_keeps_its_source', true);
end $$;

-- ===== on a quote =====
insert into public.customers (name) values ('Cust');
insert into public.quotes (customer_id, window_name, model_id, width_cm, height_cm)
  select c.id, 'q', (select id from ids where name = 'model'), 120, 120 from public.customers c;
insert into ids select 'quote', id from public.quotes;
insert into r select 'copy_has_the_options_and_the_component_choice',
  (select jsonb_agg(o ->> 'name') from jsonb_array_elements(model_snapshot #> '{variables,0,options}') o) = '["Single", "Double"]'
  and (select count(*) from jsonb_array_elements(model_snapshot -> 'components') c
       where c #>> '{only,option_id}' = (select id::text from ids where name = 'Single')
         and c #>> '{only,variable_id}' = (select id::text from ids where name = 'var')) = 1
  and (select count(*) from jsonb_array_elements(model_snapshot -> 'components') c where c -> 'only' = 'null') = 1
  from public.quotes;
select public.save_quote_inputs((select id from ids where name = 'quote'),
  jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'var'), 'value', (select id from ids where name = 'Double'))));
insert into r select 'choice_is_kept', value = (select id::text from ids where name = 'Double') from public.quote_input_values;
do $$ begin
  perform public.save_quote_inputs((select id from ids where name = 'quote'),
    jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'var'), 'value', (select id from ids where name = 'F'))));
  insert into r values ('option_of_another_list_refused', false);
exception when check_violation then insert into r values ('option_of_another_list_refused', true);
end $$;
update public.variable_options set name = 'Renamed' where name = 'Double';
insert into r select 'renaming_leaves_the_copy', model_snapshot #>> '{variables,0,options,1,name}' = 'Double' from public.quotes;

select * from r;
