-- Rolls back 20261223_015_quote_shares.sql: every customer link stops working and the links table and the
-- "days a link lives" setting are removed. Nothing else is touched. Take a copy of quote_shares first if you want
-- to keep who shared what and when. One transaction.
begin;

drop function public.shared_quote(text);
drop function public.revoke_quote_share(uuid);
drop function public.create_quote_share(uuid);
drop table public.quote_shares;
alter table public.company_settings drop column share_days;

-- the migration record, so the file can be applied again later
delete from supabase_migrations.schema_migrations where name in ('20261223_015_quote_shares', 'quote_shares');

commit;
