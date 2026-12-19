-- Managing accounts: admin and owner of a factory manage its people, within the limits below.
create temp table r (name text, ok boolean);
grant all on r to anon, authenticated, service_role;

-- ===== admin of A =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
with u as (update public.profiles set full_name = 'Renamed' where id = '00000000-0000-4000-8000-0000000000a3' returning 1)
  insert into r select 'admin_edits_own_factory_account', count(*) = 1 from u;
insert into public.user_permissions (user_id, module, level)
  values ('00000000-0000-4000-8000-0000000000a3', 'materials', 'edit');
insert into r select 'admin_gives_page_rights', count(*) = 2 from public.user_permissions
  where user_id = '00000000-0000-4000-8000-0000000000a3';
with u as (update public.profiles set full_name = 'x' where id = '00000000-0000-4000-8000-0000000000b1' returning 1)
  insert into r select 'admin_cannot_touch_other_factory', count(*) = 0 from u;
do $$ begin
  insert into public.user_permissions (user_id, module, level) values ('00000000-0000-4000-8000-0000000000b1', 'customers', 'edit');
  insert into r values ('admin_cannot_give_rights_in_other_factory', false);
exception when insufficient_privilege then insert into r values ('admin_cannot_give_rights_in_other_factory', true);
end $$;
do $$ begin
  update public.profiles set is_active = false where id = '00000000-0000-4000-8000-0000000000a1';
  insert into r values ('cannot_stop_yourself', false);
exception when raise_exception then insert into r values ('cannot_stop_yourself', true);
end $$;
do $$ begin
  update public.profiles set company_id = '00000000-0000-4000-8000-00000000c0b1' where id = '00000000-0000-4000-8000-0000000000a3';
  insert into r values ('cannot_move_account_to_other_factory', false);
exception when raise_exception or insufficient_privilege then insert into r values ('cannot_move_account_to_other_factory', true);
end $$;
do $$ begin
  perform public.allow_email('new@test.local', '00000000-0000-4000-8000-00000000c0a1', 'admin');
  insert into r values ('only_the_create_function_lists_emails', false);
exception when insufficient_privilege then insert into r values ('only_the_create_function_lists_emails', true);
end $$;

-- ===== owner of A =====
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
set local role authenticated;
with u as (update public.profiles set is_active = false where id = '00000000-0000-4000-8000-0000000000a3' returning 1)
  insert into r select 'owner_stops_a_user', count(*) = 1 from u;
do $$ begin
  update public.profiles set role = 'user' where id = '00000000-0000-4000-8000-0000000000a1';
  insert into r values ('owner_cannot_demote_admin', false);
exception when raise_exception then insert into r values ('owner_cannot_demote_admin', true);
end $$;
do $$ begin
  update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a3';
  insert into r values ('owner_cannot_make_admin', false);
exception when raise_exception then insert into r values ('owner_cannot_make_admin', true);
end $$;

-- ===== an ordinary user =====
reset role;
select set_config('request.jwt.claims', '', true);
update public.profiles set is_active = true where id = '00000000-0000-4000-8000-0000000000a3';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
with u as (update public.profiles set role = 'admin' returning 1)
  insert into r select 'user_cannot_change_accounts', count(*) = 0 from u;
do $$ begin
  insert into public.user_permissions (user_id, module, level) values ('00000000-0000-4000-8000-0000000000a3', 'customers', 'edit')
  on conflict (user_id, module) do update set level = 'edit';
  insert into r values ('user_cannot_raise_own_rights', false);
exception when insufficient_privilege then insert into r values ('user_cannot_raise_own_rights', true);
end $$;

-- ===== temporary password: no rights until the password really changes =====
insert into r select 'user_has_rights_before', private.can_view('customers');
reset role;
select set_config('request.jwt.claims', '', true);
update public.profiles set must_change_password = true where id = '00000000-0000-4000-8000-0000000000a3';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a3"}', true);
set local role authenticated;
insert into r select 'temporary_password_has_no_rights', not private.can_view('customers');
insert into r select 'temporary_password_still_sees_own_profile', must_change_password
  from public.profiles where id = '00000000-0000-4000-8000-0000000000a3';
do $$ begin
  perform public.password_changed();
  insert into r values ('app_cannot_clear_password_flag', false);
exception when undefined_function then insert into r values ('app_cannot_clear_password_flag', true);
end $$;
reset role;
select set_config('request.jwt.claims', '', true);
update auth.users set encrypted_password = 'new hash' where id = '00000000-0000-4000-8000-0000000000a3';
insert into r select 'new_password_clears_flag', not must_change_password
  from public.profiles where id = '00000000-0000-4000-8000-0000000000a3';

-- ===== the create-user function (service key) =====
set local role service_role;
select public.allow_email('New@Test.local', '00000000-0000-4000-8000-00000000c0a1', 'user');
do $$ begin
  perform public.allow_email('admin.b@test.local', '00000000-0000-4000-8000-00000000c0a1', 'user');
  insert into r values ('email_of_other_factory_refused', false);
exception when raise_exception then insert into r values ('email_of_other_factory_refused', true);
end $$;

reset role;
insert into r select 'function_lists_email_for_its_factory', exists (
  select 1 from private.allowed_emails where email = 'new@test.local' and company_id = '00000000-0000-4000-8000-00000000c0a1');
select name, ok from r;
