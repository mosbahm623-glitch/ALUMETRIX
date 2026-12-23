-- Model components: editable types and properties, a component linked to an item (nothing copied), values checked
-- against the type's properties, who may change what, nothing seeded, each factory sees only its own. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

insert into r select 'no_component_types_seeded', count(*) = 0 from public.component_types;

-- ===== admin of A =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.component_types (name) values ('Frame'), ('Glass');
insert into public.variable_definitions (scope, component_type_id, name, code, kind)
  select 'component', id, 'Thickness', 'thickness', 'number' from public.component_types where name = 'Glass';
insert into public.variable_definitions (scope, component_type_id, name, code, kind)
  select 'component', id, 'Finish', 'finish', 'text' from public.component_types where name = 'Glass';
insert into public.profile_systems (family_id, name) select id, 'Sys C' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Model C'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys C' and t.name = 'شباك' and o.name = 'سحاب';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select 'G001', 'Clear glass', c.id, u.id, u.id from public.item_categories c, public.units u
  where c.name = 'زجاج' and u.name = 'متر مربع';
insert into ids select 'model', id from public.window_models;
insert into ids select 'glass_type', id from public.component_types where name = 'Glass';
insert into ids select 'frame_type', id from public.component_types where name = 'Frame';
insert into ids select 'thickness', id from public.variable_definitions where name = 'Thickness';
insert into ids select 'finish', id from public.variable_definitions where name = 'Finish';
insert into ids select 'item', id from public.materials where code = 'G001';

-- a component with an item and two values (a blank one is skipped)
insert into ids select 'comp', public.save_model_component(null, (select id from ids where name = 'model'),
  (select id from ids where name = 'glass_type'), (select id from ids where name = 'item'), ' double ',
  jsonb_build_array(
    jsonb_build_object('variable_id', (select id from ids where name = 'thickness'), 'value', ' 6 '),
    jsonb_build_object('variable_id', (select id from ids where name = 'finish'), 'value', '')), null);
insert into r select 'component_listed_with_item_from_library',
  component_type_name = 'Glass' and material_code = 'G001' and material_name = 'Clear glass' and notes = 'double'
  and jsonb_array_length(values) = 1 and values -> 0 ->> 'value' = '6' from public.model_component_list;

-- the item's name is read from the library: renaming the item shows in the component
update public.materials set name = 'Tempered glass' where code = 'G001';
insert into r select 'item_rename_flows_through', material_name = 'Tempered glass' from public.model_component_list;

-- editing replaces the values
select public.save_model_component((select id from ids where name = 'comp'), (select id from ids where name = 'model'),
  (select id from ids where name = 'glass_type'), null,  null,
  jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'finish'), 'value', 'matt')), null);
insert into r select 'edit_replaces_values',
  material_id is null and notes is null and jsonb_array_length(values) = 1 and values -> 0 ->> 'value' = 'matt'
  from public.model_component_list;

-- a number property refuses text; a property of another type is refused
do $$ begin
  perform public.save_model_component(null, (select id from ids where name = 'model'),
    (select id from ids where name = 'glass_type'), null, null,
    jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'thickness'), 'value', 'six')), null);
  insert into r values ('number_property_refuses_text', false);
exception when check_violation then insert into r values ('number_property_refuses_text', true);
end $$;
do $$ begin
  perform public.save_model_component(null, (select id from ids where name = 'model'),
    (select id from ids where name = 'frame_type'), null, null,
    jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'thickness'), 'value', '6')), null);
  insert into r values ('foreign_property_refused', false);
exception when check_violation then insert into r values ('foreign_property_refused', true);
end $$;
insert into r select 'failed_save_left_nothing', count(*) = 1 from public.model_components;

-- used types, properties and items cannot be deleted (stop them instead)
do $$ begin
  delete from public.component_types where name = 'Glass';
  insert into r values ('used_type_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_type_cannot_be_deleted', true);
end $$;
select public.save_model_component((select id from ids where name = 'comp'), (select id from ids where name = 'model'),
  (select id from ids where name = 'glass_type'), (select id from ids where name = 'item'), null,
  jsonb_build_array(jsonb_build_object('variable_id', (select id from ids where name = 'thickness'), 'value', '8.5')), null);
do $$ begin
  delete from public.variable_definitions where name = 'Thickness';
  insert into r values ('used_property_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_property_cannot_be_deleted', true);
end $$;
do $$ begin
  delete from public.materials where code = 'G001';
exception when foreign_key_violation then null;
end $$;
insert into r select 'used_item_stays_linked',
  (select count(*) from public.materials where code = 'G001') = 1
  and (select material_code from public.model_component_list) = 'G001';
insert into r select 'component_change_logged', count(*) >= 1 from public.change_log where table_name = 'model_components';

-- deleting an unused-by-quotes model takes its components and values with it
delete from public.window_models where name = 'Model C';
insert into r select 'model_delete_removes_components',
  (select count(*) from public.model_components) = 0 and (select count(*) from public.component_variable_values) = 0;

-- ===== user A: quotes page only: reads, cannot change =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Model D'
  from public.profile_systems s, public.product_types t, public.opening_types o
  where s.name = 'Sys C' and t.name = 'شباك' and o.name = 'سحاب';
select public.save_model_component(null, (select id from public.window_models where name = 'Model D'),
  (select id from ids where name = 'frame_type'), null, null, '[]'::jsonb, null);
reset role;
insert into public.user_permissions (user_id, module, level) values
  ('00000000-0000-4000-8000-0000000000a3', 'quotes', 'edit');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'quotes_user_reads_components', count(*) = 1 from public.model_component_list;
update public.model_components set notes = 'Hacked';
insert into r select 'quotes_user_component_unchanged', count(*) = 0 from public.model_components where notes = 'Hacked';
do $$ begin
  insert into public.component_types (name) values ('x');
  insert into r values ('user_cannot_add_component_type', false);
exception when others then insert into r values ('user_cannot_add_component_type', true);
end $$;
do $$ begin
  perform public.save_model_component(null, (select id from public.window_models where name = 'Model D'),
    (select id from ids where name = 'frame_type'), null, null, '[]'::jsonb, null);
  insert into r values ('user_cannot_add_component', false);
exception when others then insert into r values ('user_cannot_add_component', true);
end $$;

-- ===== factory B sees none of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'factory_b_sees_no_components', count(*) = 0 from public.model_component_list;
insert into r select 'factory_b_sees_no_component_types', count(*) = 0 from public.component_types;
do $$ begin
  perform public.save_model_component(null, (select id from public.window_models where name = 'Model D'),
    (select id from ids where name = 'frame_type'), null, null, '[]'::jsonb, null);
  insert into r values ('factory_b_cannot_add_to_a_model', false);
exception when others then insert into r values ('factory_b_cannot_add_to_a_model', true);
end $$;

reset role;
select name, ok from r;
