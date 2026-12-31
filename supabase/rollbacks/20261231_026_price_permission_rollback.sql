-- Rolls back 20261231_026_price_permission.sql. Everybody who may open a page sees its prices again. One transaction.
begin;
drop function public.quote_parts(uuid);
alter policy quote_lines_read on public.quote_lines
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));
alter policy quote_taxes_read on public.quote_taxes
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));
alter policy material_prices_read on public.material_prices
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
alter policy change_log_read on public.change_log
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
create or replace function private.can_edit(p_module text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff()
    or (private.my_role() = 'user'
        and exists (select 1 from public.user_permissions u
                    where u.user_id = (select auth.uid()) and u.module = p_module and u.level = 'edit'));
$$;
drop function private.sees_prices();
alter table public.profiles drop column sees_prices;
commit;
