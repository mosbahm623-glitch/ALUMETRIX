-- Systems and the item library: the lists each factory starts with, systems, links (own and shared), copying links,
-- who may change what, prices for admin and owner only, and the change log. Rolled back.
create temp table r (name text, ok boolean);
create temp table ids (name text, id uuid);
grant all on r, ids to anon, authenticated;

-- ===== every factory starts with its own lists =====
insert into r select 'new_factory_gets_families', count(*) = 4 from public.material_families;
insert into r select 'new_factory_gets_categories', count(*) = 10 and count(code_prefix) = 10 from public.item_categories;
insert into r select 'new_factory_gets_units', count(*) = 10 from public.units;

-- ===== admin of A: two systems, three items, links =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into r select 'factory_sees_only_own_lists', count(*) = 2 from public.material_families;
insert into public.profile_systems (family_id, name, maker)
  select id, 'Sys One', 'Maker' from public.material_families where name = 'ألومنيوم';
insert into public.profile_systems (family_id, name)
  select id, 'Sys Two' from public.material_families where name = 'UPVC';
insert into ids select 'sys1', id from public.profile_systems where name = 'Sys One';
insert into ids select 'sys2', id from public.profile_systems where name = 'Sys Two';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id, conversion_factor, bar_length_mm)
  select 'P001', 'Frame', c.id, b.id, m.id, 6, 6000 from public.item_categories c, public.units b, public.units m
  where c.name = 'قطاع' and b.name = 'عود' and m.name = 'متر';
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id)
  select v.code, v.name, c.id, u.id, u.id from public.item_categories c, public.units u,
    (values ('A001', 'Wheel'), ('A002', 'Handle')) v(code, name)
  where c.name = 'إكسسوار' and u.name = 'قطعة';
insert into public.system_items (system_id, material_id)
  select (select id from ids where name = 'sys1'), id from public.materials where code in ('P001', 'A001', 'A002');
insert into public.system_items (system_id, material_id)
  select (select id from ids where name = 'sys2'), id from public.materials where code = 'A001';
insert into r select 'item_shared_by_two_systems', system_count = 2 from public.material_list where code = 'A001';
insert into r select 'item_own_to_one_system', system_count = 1 from public.material_list where code = 'P001';
insert into r select 'system_counts_its_items', item_count = 3 from public.system_list where name = 'Sys One';
insert into r select 'item_shows_units_and_factor',
  purchase_unit = 'عود' and usage_unit = 'متر' and conversion_factor = 6 from public.material_list where code = 'P001';
do $$ begin
  insert into public.system_items (system_id, material_id)
    select (select id from ids where name = 'sys2'), id from public.materials where code = 'A001';
  insert into r values ('item_linked_once_per_system', false);
exception when unique_violation then insert into r values ('item_linked_once_per_system', true);
end $$;
insert into r select 'copy_adds_only_missing_links', public.copy_system_items(
  (select id from ids where name = 'sys2'), (select id from ids where name = 'sys1')) = 2;
insert into r select 'copied_system_has_all_items', item_count = 3 from public.system_list where name = 'Sys Two';
delete from public.system_items where system_id = (select id from ids where name = 'sys2')
  and material_id = (select id from public.materials where code = 'A002');
insert into r select 'link_can_be_removed', item_count = 2 from public.system_list where name = 'Sys Two';
with d as (delete from public.profile_systems returning 1)
  insert into r select 'systems_are_never_deleted', count(*) = 0 from d;
with d as (delete from public.materials returning 1)
  insert into r select 'items_are_never_deleted', count(*) = 0 from d;
do $$ begin
  delete from public.units where name = 'قطعة';
  insert into r values ('used_unit_cannot_be_deleted', false);
exception when foreign_key_violation then insert into r values ('used_unit_cannot_be_deleted', true);
end $$;
insert into public.units (name) values ('كرتونة');
with d as (delete from public.units where name = 'كرتونة' returning 1)
  insert into r select 'unused_unit_can_be_deleted', count(*) = 1 from d;

-- ===== the change log: what changed, from what, to what, and who =====
update public.materials set name = 'Frame 2', conversion_factor = 6.5 where code = 'P001';
update public.materials set name = 'Frame 2' where code = 'P001';
insert into r select 'change_log_keeps_old_and_new',
  changes = '{"name": ["Frame", "Frame 2"], "conversion_factor": [6, 6.5]}'::jsonb
  and changed_by_name = 'Admin A'
  from public.change_log_list where action = 'update' and row_id = (select id from public.materials where code = 'P001');
insert into r select 'unchanged_save_not_logged', count(*) = 1 from public.change_log_list
  where action = 'update' and row_id = (select id from public.materials where code = 'P001');
insert into r select 'link_removal_logged', count(*) = 1 from public.change_log_list
  where table_name = 'system_items' and action = 'delete';
do $$ begin
  insert into public.change_log (company_id, table_name, row_id, action, changes)
    values ('00000000-0000-4000-8000-00000000c0a1', 'x', gen_random_uuid(), 'insert', '{}');
  insert into r values ('change_log_not_writable', false);
exception when insufficient_privilege then insert into r values ('change_log_not_writable', true);
end $$;
with u as (update public.change_log set changes = '{}' returning 1)
  insert into r select 'change_log_cannot_be_rewritten', count(*) = 0 from u;
insert into public.material_prices (material_id, price) select id, 900 from public.materials where code = 'P001';
insert into r select 'admin_adds_price', current_price = 900 from public.material_list where code = 'P001';

-- ===== factory B can't use A's lists or systems =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'other_factory_sees_no_systems', count(*) = 0 from public.system_list;
do $$ begin
  insert into public.profile_systems (family_id, name)
    select id, 'Sneaky' from public.material_families where company_id = '00000000-0000-4000-8000-00000000c0a1';
  insert into public.profile_systems (family_id, name) values ((select id from ids where name = 'sys1'), 'Sneaky');
  insert into r values ('other_factory_cannot_use_a_family', false);
exception when foreign_key_violation then insert into r values ('other_factory_cannot_use_a_family', true);
end $$;
do $$ begin
  insert into public.system_items (system_id, material_id)
    select (select id from ids where name = 'sys1'), id from public.materials limit 1;
  insert into public.system_items (system_id, material_id)
    values ((select id from ids where name = 'sys1'), (select id from ids where name = 'sys1'));
  insert into r values ('other_factory_cannot_link_into_a', false);
exception when foreign_key_violation then insert into r values ('other_factory_cannot_link_into_a', true);
end $$;
insert into r select 'other_factory_sees_no_a_changes', count(*) = 0 from public.change_log_list where table_name in ('materials', 'system_items', 'profile_systems');

-- ===== owner of A adds prices too =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
insert into public.material_prices (material_id, price) select id, 40 from public.materials where code = 'A001';
insert into r select 'owner_adds_price', current_price = 40 from public.material_list where code = 'A001';

-- ===== user of A with the systems page to edit: systems and items yes, prices and lists no =====
reset role;
insert into public.user_permissions (user_id, module, level)
  values ('00000000-0000-4000-8000-0000000000a3', 'systems', 'edit');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into public.profile_systems (family_id, name)
  select id, 'By user' from public.material_families where name = 'UPVC';
insert into r select 'editor_adds_system', count(*) = 1 from public.system_list where name = 'By user';
insert into r select 'editor_sees_prices', count(*) = 2 from public.material_prices;
do $$ begin
  insert into public.material_prices (material_id, price) select id, 1 from public.materials where code = 'A002';
  insert into r values ('editor_cannot_add_price', false);
exception when insufficient_privilege then insert into r values ('editor_cannot_add_price', true);
end $$;
do $$ begin
  insert into public.units (name) values ('by user');
  insert into r values ('user_cannot_change_lists', false);
exception when insufficient_privilege then insert into r values ('user_cannot_change_lists', true);
end $$;

-- ===== user of A with view only: sees, changes nothing =====
reset role;
update public.user_permissions set level = 'view'
  where user_id = '00000000-0000-4000-8000-0000000000a3' and module = 'systems';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'viewer_sees_systems', count(*) = 3 from public.system_list;
do $$ begin
  insert into public.profile_systems (family_id, name) select id, 'Nope' from public.material_families limit 1;
  insert into r values ('viewer_cannot_add_system', false);
exception when insufficient_privilege then insert into r values ('viewer_cannot_add_system', true);
end $$;
with d as (delete from public.system_items returning 1)
  insert into r select 'viewer_cannot_unlink', count(*) = 0 from d;

reset role;
select name, ok from r order by name;
