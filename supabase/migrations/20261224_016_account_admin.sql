-- Admin and owner manage other people's accounts from the app: reset a password and delete an account. Both are done
-- by the manage-user function (which checks who may do what); these two functions are the database side, and ONLY
-- that function (the service role) can call them, never the app, never the public.
--   * end_user_sessions: signs the person out everywhere, so they must come in again with the temporary password;
--   * delete_account: removes the account and its sign-in for good. An account that is named on any record (who made a
--     quote or a customer, who changed a price, the change log) is refused and nothing is touched: it can only be
--     stopped, so the record of who did what stays whole. Either everything goes or nothing does.
-- Roll back: see the rollbacks folder. The whole file is one transaction.

begin;

create function public.end_user_sessions(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user;
$$;

create function public.delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.profiles where id = p_user;
  delete from auth.users where id = p_user;
exception when foreign_key_violation then
  raise exception 'account has records' using errcode = 'P0001';
end;
$$;

revoke execute on function public.end_user_sessions(uuid), public.delete_account(uuid)
  from public, anon, authenticated;
grant execute on function public.end_user_sessions(uuid), public.delete_account(uuid) to service_role;

commit;
