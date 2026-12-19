-- Rolls back 20261221_013_model_components.sql. Removes only what that migration created (nothing older is touched).
-- It deletes the model components and the component types and properties people entered after the update.
-- Take a copy of those four tables first if they hold anything you want to keep. One transaction.
begin;

drop function public.save_model_component(uuid, uuid, uuid, uuid, text, jsonb);
drop view public.model_component_list;
drop table public.model_component_values;
drop table public.model_components;
drop table public.component_properties;
drop table public.component_types;
drop function private.check_component_value();

-- the migration record, so the file can be applied again later
delete from supabase_migrations.schema_migrations where name in ('20261221_013_model_components', 'model_components');

commit;
