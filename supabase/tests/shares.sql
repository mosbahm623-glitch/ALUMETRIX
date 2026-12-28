-- Customer links: only an issued quote gets one, only admin and owner make or stop it, a stopped or ended link opens
-- nothing, and the public gets the printed figures of one quote and nothing else. Runs inside a transaction that is
-- rolled back.
create temp table r (name text, ok boolean);
create temp table tok (name text, token text);
create temp table ids (name text, id uuid);
grant all on r, tok, ids to anon, authenticated;

-- ===== admin of A: a customer, a priced material and a quote with one line =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into public.customers (name, phone) values ('Customer of A', '0100');
insert into public.materials (code, name, category_id, purchase_unit_id, usage_unit_id, bar_length_mm)
  select 'P001', 'Frame', c.id, u.id, u.id, 6000 from public.item_categories c, public.units u
  where c.name = 'قطاع' and u.name = 'متر';
insert into public.material_prices (material_id, price, valid_from)
  select id, 180, current_date - 1 from public.materials where code = 'P001';
insert into public.profile_systems (family_id, name) select id, 'Sys S' from public.material_families where name = 'ألومنيوم';
insert into public.window_models (system_id, product_type_id, opening_type_id, name)
  select s.id, t.id, o.id, 'Slider' from public.profile_systems s, public.product_types t, public.opening_types o
  where t.name = 'شباك' and o.name = 'سحاب';
insert into public.variable_definitions (scope, name, code, kind, source) values
  ('model', 'Leaves', 'sash_count', 'number', 'fixed');
select public.save_model_variables(m.id, jsonb_build_array(jsonb_build_object('variable_id', d.id, 'value', '3')))
  from public.window_models m, public.variable_definitions d;
insert into public.quotes (customer_id, window_name, width_cm, height_cm, model_id)
  select c.id, 'Sliding window', 150, 120, m.id from public.customers c, public.window_models m;
insert into ids select 'quote', id from public.quotes;
insert into public.quote_lines (quote_id, material_id, quantity)
  select (select id from ids where name = 'quote'), id, 5 from public.materials where code = 'P001';

do $$ begin
  perform public.create_quote_share((select id from ids where name = 'quote'));
  insert into r values ('draft_cannot_be_shared', false);
exception when others then insert into r values ('draft_cannot_be_shared', true);
end $$;

do $$ begin
  update public.quotes set sash_count = 0;
  insert into r values ('zero_leaves_refused', false);
exception when check_violation then insert into r values ('zero_leaves_refused', true);
end $$;
insert into r select 'leaves_change_no_total', a.total = b.total from
  (select total from public.quote_list) a, lateral (select sum(quantity * price) total from public.quote_lines) b;
update public.quotes set status = 'issued';

-- ===== a user with no rights to quotes cannot make a link =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
do $$ begin
  perform public.create_quote_share((select id from ids where name = 'quote'));
  insert into r values ('user_cannot_make_link', false);
exception when others then insert into r values ('user_cannot_make_link', true);
end $$;
insert into r select 'user_cannot_read_links', (select count(*) = 0 from public.quote_shares);

-- ===== admin makes a link =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into tok select 'first', public.create_quote_share((select id from ids where name = 'quote'));
insert into r select 'token_is_long_and_random', (select length(token) = 64 and token ~ '^[0-9a-f]+$' from tok);
insert into r select 'no_end_without_setting', (select expires_at is null from public.quote_shares);
insert into r select 'admin_reads_own_link', (select count(*) = 1 from public.quote_shares);
insert into r select 'link_records_who_made_it',
  (select created_by = '00000000-0000-4000-8000-0000000000a1' from public.quote_shares);
do $$ begin
  insert into public.quote_shares (quote_id, token) select id, 'handmade' from ids where name = 'quote';
  insert into r values ('table_not_written_directly', false);
exception when others then insert into r values ('table_not_written_directly', true);
end $$;

-- ===== the public opens it =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'public_opens_by_token', (select public.shared_quote(token) ->> 'status' = 'ok' from tok);
insert into r select 'public_gets_company_and_customer',
  (select s ->> 'company' = 'Factory A' and s -> 'customer' ->> 'name' = 'Customer of A'
   from (select public.shared_quote(token) s from tok) x);
insert into r select 'public_gets_the_quote_totals',
  (select (s -> 'quote' ->> 'net_total')::numeric = 5 * 180 and s -> 'quote' ->> 'window_name' = 'Sliding window'
          and s -> 'quote' ->> 'status' = 'issued'
   from (select public.shared_quote(token) s from tok) x);
insert into r select 'public_gets_no_materials_or_costs',
  (select not (s::text like '%Frame%' or s::text like '%P1%' or s::text like '%list_price%' or s::text like '%"lines"%')
   from (select public.shared_quote(token) s from tok) x);
insert into r select 'public_gets_the_shape',
  (select public.shared_quote(token) -> 'shape' = '{"product": "شباك", "opening": "سحاب", "sashes": "3"}'::jsonb from tok);
insert into r select 'wrong_token_opens_nothing', (select public.shared_quote('nope') ->> 'status' = 'missing');
insert into r select 'public_cannot_read_links', (select count(*) = 0 from public.quote_shares);
insert into r select 'public_cannot_read_quotes', (select count(*) = 0 from public.quotes);
insert into r select 'public_cannot_read_customers', (select count(*) = 0 from public.customers);
do $$ begin
  perform public.create_quote_share((select id from ids where name = 'quote'));
  insert into r values ('public_cannot_make_link', false);
exception when others then insert into r values ('public_cannot_make_link', true);
end $$;

-- ===== factory B: sees nothing of A's links and cannot touch them =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1"}', true);
set local role authenticated;
insert into r select 'factory_b_sees_no_links', (select count(*) = 0 from public.quote_shares);
do $$ begin
  perform public.create_quote_share((select id from ids where name = 'quote'));
  insert into r values ('factory_b_cannot_share_a_quote', false);
exception when others then insert into r values ('factory_b_cannot_share_a_quote', true);
end $$;
select public.revoke_quote_share((select id from ids where name = 'quote'));
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'factory_b_cannot_stop_a_link', (select public.shared_quote(token) ->> 'status' = 'ok' from tok);

-- ===== a new link stops the old one =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into tok select 'second', public.create_quote_share((select id from ids where name = 'quote'));
insert into r select 'new_link_differs', (select count(distinct token) = 2 from tok);
insert into r select 'one_live_link_per_quote', (select count(*) = 1 from public.quote_shares where revoked_at is null);
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'old_link_stops', (select public.shared_quote(token) ->> 'status' = 'missing' from tok where name = 'first');
insert into r select 'new_link_opens', (select public.shared_quote(token) ->> 'status' = 'ok' from tok where name = 'second');

-- ===== the days a link lives come from the settings =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
update public.company_settings set share_days = 30;
insert into tok select 'third', public.create_quote_share((select id from ids where name = 'quote'));
insert into r select 'link_ends_after_set_days',
  (select expires_at between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour'
   from public.quote_shares where revoked_at is null);
do $$ begin
  update public.company_settings set share_days = 0;
  insert into r values ('zero_days_refused', false);
exception when check_violation then insert into r values ('zero_days_refused', true);
end $$;
reset role;
update public.quote_shares set expires_at = now() - interval '1 minute' where revoked_at is null;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'ended_link_says_expired', (select public.shared_quote(token) ->> 'status' = 'expired' from tok where name = 'third');
insert into r select 'ended_link_gives_no_data', (select not (public.shared_quote(token) ? 'quote') from tok where name = 'third');

-- ===== admin stops the link =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into tok select 'fourth', public.create_quote_share((select id from ids where name = 'quote'));
select public.revoke_quote_share((select id from ids where name = 'quote'));
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'stopped_link_opens_nothing', (select public.shared_quote(token) ->> 'status' = 'missing' from tok where name = 'fourth');

-- ===== the quote's own number of leaves wins over the model's, and stays with a new version =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
insert into ids select 'v2', public.new_quote_version((select id from ids where name = 'quote'), 'kept');
update public.quotes set sash_count = 4 where id = (select id from ids where name = 'v2');
update public.quotes set status = 'issued' where id = (select id from ids where name = 'v2');
do $$ begin
  update public.quotes set sash_count = 2 where id = (select id from ids where name = 'v2');
  insert into r values ('issued_leaves_locked', false);
exception when others then insert into r values ('issued_leaves_locked', true);
end $$;
insert into ids select 'v3', public.new_quote_version((select id from ids where name = 'v2'), 'kept');
insert into r select 'version_keeps_leaves', sash_count = 4 from public.quote_list where id = (select id from ids where name = 'v3');
insert into tok select 'fifth', public.create_quote_share((select id from ids where name = 'v2'));
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into r select 'own_leaves_win', public.shared_quote(token) -> 'shape' ->> 'sashes' = '4' from tok where name = 'fifth';

reset role;
select name, ok from r;
