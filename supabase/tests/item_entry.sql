-- Saving an item with its prices and its system in one go. Rolled back.
create temp table r (name text, ok boolean);
create temp table arg (item jsonb, plain jsonb);
grant all on r, arg to anon, authenticated;
insert into r select 'only_profiles_have_bars', string_agg(distinct name, ',') = 'قطاع' from public.item_categories where has_bar;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into arg select jsonb_build_object('name', 'Frame', 'category_id', c.id, 'purchase_unit_id', u.id, 'usage_unit_id', u.id,
    'conversion_factor', 1, 'bar_length_mm', 6000, 'is_active', true, 'price_varies_by_color', true),
  '[{"price": 45, "valid_from": "2026-01-01", "note": "n", "includes_tax": false}]'
  from public.item_categories c, public.units u where c.name = 'قطاع' and u.name = 'متر';
insert into public.colors (name) values ('White'), ('Black');
insert into public.profile_systems (family_id, name) select id, 'Sys' from public.material_families where name = 'ألومنيوم';

insert into r select 'returns_the_new_code', public.create_item(item, (select jsonb_agg(jsonb_build_object('price', 100,
    'valid_from', '2026-01-01', 'note', 'first', 'color_id', k.id, 'includes_tax', false)) from public.colors k),
  (select id from public.profile_systems)) = 'P001' from arg;
insert into r select 'price_of_every_colour_with_its_note', count(*) = 2 and bool_and(p.note = 'first' and m.bar_length_mm = 6000)
  from public.material_prices p join public.materials m on m.id = p.material_id where m.code = 'P001';
insert into r select 'linked_to_its_system', system_count = 1 from public.material_list where code = 'P001';

do $$ begin
  perform public.create_item(item, '[]') from arg;
  insert into r values ('staff_must_give_a_price', false);
exception when raise_exception then insert into r values ('staff_must_give_a_price', true);
end $$;
-- a price with no colour is refused for an item priced by colour: the item must not stay behind
do $$ begin
  perform public.create_item(item, plain) from arg;
  insert into r values ('bad_price_refused', false);
exception when raise_exception then insert into r values ('bad_price_refused', true);
end $$;
insert into r select 'nothing_left_of_a_failed_save', count(*) = 1 from public.materials;

-- a user who may edit items but not price them
reset role;
insert into public.user_permissions (user_id, module, level) values ('00000000-0000-4000-8000-0000000000a3', 'systems', 'edit');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'user_saves_without_a_price', public.create_item(item || '{"price_varies_by_color": false}', '[]') = 'P002' from arg;
do $$ begin
  perform public.create_item(item || '{"price_varies_by_color": false}', plain) from arg;
  insert into r values ('user_cannot_price', false);
exception when insufficient_privilege then insert into r values ('user_cannot_price', true);
end $$;
reset role;
delete from public.user_permissions where user_id = '00000000-0000-4000-8000-0000000000a3' and module = 'systems';
set local role authenticated;
do $$ begin
  perform public.create_item(item, '[]') from arg;
  insert into r values ('user_without_the_right_refused', false);
exception when insufficient_privilege then insert into r values ('user_without_the_right_refused', true);
end $$;
reset role;
set local role anon;
do $$ begin
  perform public.create_item('{}', '[]');
  insert into r values ('visitor_refused', false);
exception when insufficient_privilege then insert into r values ('visitor_refused', true);
end $$;
reset role;
select * from r;
