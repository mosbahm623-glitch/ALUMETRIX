-- Who sees money. A user either sees the materials with their prices or the materials only:
--   * profiles.sees_prices, set by the admin or owner (who always see prices themselves). Everybody keeps what they had;
--   * without it the database gives no price, line value, total, tax amount or change log, however it is asked;
--   * a quote's materials and quantities then come from quote_parts, which has no money in it;
--   * without it a person can look at quotes but not change them.
-- The whole file is one transaction.

begin;

alter table public.profiles add column sees_prices boolean not null default true;

create function private.sees_prices() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff()
    or coalesce((select p.sees_prices from public.profiles p where p.id = (select auth.uid())), false);
$$;
revoke execute on function private.sees_prices() from public, anon;
grant execute on function private.sees_prices() to authenticated;

-- the same as before, and changing a quote needs its prices
create or replace function private.can_edit(p_module text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff()
    or (private.my_role() = 'user'
        and (p_module <> 'quotes' or private.sees_prices())
        and exists (select 1 from public.user_permissions u
                    where u.user_id = (select auth.uid()) and u.module = p_module and u.level = 'edit'));
$$;

alter policy quote_lines_read on public.quote_lines
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')) and (select private.sees_prices()));
alter policy quote_taxes_read on public.quote_taxes
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')) and (select private.sees_prices()));
alter policy material_prices_read on public.material_prices
  using (company_id = (select private.my_company()) and (select private.can_view('systems')) and (select private.sees_prices()));
alter policy change_log_read on public.change_log
  using (company_id = (select private.my_company()) and (select private.can_view('systems')) and (select private.sees_prices()));

create function public.quote_parts(p_quote uuid)
returns table (id uuid, code text, name text, unit text, color_name text, quantity numeric)
language sql stable security definer set search_path = '' as $$
  select l.id, l.item_code, l.item_name, l.unit_name, l.color_name, l.quantity
  from public.quote_lines l
  where l.quote_id = p_quote and l.company_id = (select private.my_company()) and (select private.can_view('quotes'))
  order by l.created_at, l.item_code;
$$;
revoke execute on function public.quote_parts(uuid) from public, anon;
grant execute on function public.quote_parts(uuid) to authenticated;

commit;
