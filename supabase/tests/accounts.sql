-- Reset and delete an account: only the service role (the manage-user function) may call the two functions, signing
-- out ends every session, and a delete is all or nothing: an account named on any record is refused and stays whole.
-- Runs inside a transaction that is rolled back.
create temp table r (name text, ok boolean);
grant all on r to anon, authenticated, service_role;

-- ===== who may call =====
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
set local role authenticated;
do $$ begin
  perform public.delete_account('00000000-0000-4000-8000-0000000000a3');
  insert into r values ('app_cannot_delete_account', false);
exception when insufficient_privilege then insert into r values ('app_cannot_delete_account', true);
end $$;
do $$ begin
  perform public.end_user_sessions('00000000-0000-4000-8000-0000000000a3');
  insert into r values ('app_cannot_end_sessions', false);
exception when insufficient_privilege then insert into r values ('app_cannot_end_sessions', true);
end $$;
reset role;
set local role anon;
do $$ begin
  perform public.delete_account('00000000-0000-4000-8000-0000000000a3');
  insert into r values ('public_cannot_delete_account', false);
exception when insufficient_privilege then insert into r values ('public_cannot_delete_account', true);
end $$;
reset role;

-- ===== end sessions =====
insert into auth.sessions (user_id) values ('00000000-0000-4000-8000-0000000000a3'), ('00000000-0000-4000-8000-0000000000a3'),
  ('00000000-0000-4000-8000-0000000000a2');
set local role service_role;
select public.end_user_sessions('00000000-0000-4000-8000-0000000000a3');
reset role;
insert into r select 'sessions_of_that_person_end',
  (select count(*) = 0 from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000a3');
insert into r select 'sessions_of_others_stay',
  (select count(*) = 1 from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000a2');

-- ===== an account named on a record is refused and stays whole =====
insert into public.change_log (company_id, table_name, row_id, action, changes, changed_by)
  values ('00000000-0000-4000-8000-00000000c0a1', 'customers', gen_random_uuid(), 'insert', '{}',
          '00000000-0000-4000-8000-0000000000a3');
insert into public.user_permissions (user_id, module, level) values ('00000000-0000-4000-8000-0000000000a3', 'customers', 'edit')
  on conflict (user_id, module) do nothing;
set local role service_role;
do $$ begin
  perform public.delete_account('00000000-0000-4000-8000-0000000000a3');
  insert into r values ('account_with_records_refused', false);
exception when raise_exception then insert into r values ('account_with_records_refused', true);
end $$;
reset role;
insert into r select 'refused_account_stays_whole',
  (select count(*) = 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000a3')
  and (select count(*) = 1 from auth.users where id = '00000000-0000-4000-8000-0000000000a3')
  and (select count(*) >= 1 from public.user_permissions where user_id = '00000000-0000-4000-8000-0000000000a3');

-- ===== a clean account goes completely =====
insert into public.user_permissions (user_id, module, level) values ('00000000-0000-4000-8000-0000000000a2', 'customers', 'view')
  on conflict (user_id, module) do nothing;
set local role service_role;
select public.delete_account('00000000-0000-4000-8000-0000000000a2');
reset role;
insert into r select 'clean_account_is_deleted',
  (select count(*) = 0 from public.profiles where id = '00000000-0000-4000-8000-0000000000a2')
  and (select count(*) = 0 from auth.users where id = '00000000-0000-4000-8000-0000000000a2')
  and (select count(*) = 0 from public.user_permissions where user_id = '00000000-0000-4000-8000-0000000000a2')
  and (select count(*) = 0 from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000a2');
insert into r select 'other_accounts_untouched', (select count(*) = 3 from public.profiles);

select name, ok from r;
