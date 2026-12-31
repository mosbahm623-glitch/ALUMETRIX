-- Rolls back 20261231_025_delete_and_copy.sql. No data is lost: models already copied stay as they are. One transaction.
begin;
drop function public.copy_model(uuid, text);
drop policy quotes_delete on public.quotes;
drop policy customers_delete on public.customers;
commit;
