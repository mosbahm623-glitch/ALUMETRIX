-- Rolls back 20261227_019_item_entry.sql (the items and prices made with it stay). One transaction.
begin;
drop function public.create_item(jsonb, jsonb, uuid);
create or replace function private.company_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_company(new.id);
  return null;
end;
$$;
alter table public.item_categories drop column has_bar;
commit;
