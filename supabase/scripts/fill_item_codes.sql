-- Gives a code to every item that has none: its category's prefix and the next numbers after the largest one there,
-- the oldest item first. Items that have a code are not touched, and running it again changes nothing.
-- It is one statement, so it is all or nothing. Fails if a category of such an item has no prefix.
do $$
begin
  lock table public.materials in share row exclusive mode; -- nobody adds an item while the numbers are given
  if exists (select 1 from public.materials m join public.item_categories c on c.id = m.category_id
             where btrim(coalesce(m.code, '')) = '' and c.code_prefix is null) then
    raise exception 'category has no code prefix';
  end if;
  update public.materials m set code = n.prefix || lpad(n.num::text, greatest(3, length(n.num::text)), '0')
  from (
    select i.id, c.code_prefix as prefix,
           coalesce((select max(substr(o.code, length(c.code_prefix) + 1)::integer) from public.materials o
                     where o.company_id = i.company_id and o.code ~ ('^' || c.code_prefix || '[0-9]{1,9}$')), 0)
           + row_number() over (partition by i.company_id, c.code_prefix order by i.created_at, i.name, i.id) as num
    from public.materials i join public.item_categories c on c.id = i.category_id
    where btrim(coalesce(i.code, '')) = ''
  ) n
  where n.id = m.id;
end $$;
