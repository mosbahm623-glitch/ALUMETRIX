-- Rolls back 20261224_016_account_admin.sql: the two functions go. Accounts already deleted stay deleted (nothing
-- can bring them back; take a copy of profiles and auth.users first if that matters). One transaction.
begin;

drop function public.delete_account(uuid);
drop function public.end_user_sessions(uuid);

-- the migration record, so the file can be applied again later
delete from supabase_migrations.schema_migrations where name in ('20261224_016_account_admin', 'account_admin');

commit;
