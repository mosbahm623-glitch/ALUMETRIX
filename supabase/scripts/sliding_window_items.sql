-- The items of an aluminium sliding window, added to the library with no price, weight or profile number.
-- A bar is 6 metres; a roll's length and a box's count are not known yet, so those items wait for their factor.
-- An item, unit or category already there (same name) is left exactly as it is, so running it again changes nothing.
-- Runs for the signed-in person's factory; with nobody signed in, for the only factory there is (stops if there are more).
-- It is one statement, so it is all or nothing. Take it back with sliding_window_items_remove.sql.
do $$
declare
  v_company uuid := private.my_company();
begin
  if v_company is null then
    select id into strict v_company from public.companies;
  end if;
  insert into public.units (company_id, name, sort)
  select v_company, v.name, v.sort from (values ('لفة', 6), ('رول', 7), ('علبة', 8), ('طقم', 9)) v(name, sort)
  on conflict (company_id, name) do nothing;
  insert into public.item_categories (company_id, name, sort, code_prefix)
  values (v_company, 'مستهلك', 6, 'C')
  on conflict (company_id, name) do nothing;
  insert into public.materials (company_id, name, category_id, purchase_unit_id, usage_unit_id, conversion_factor,
                                bar_length_mm, price_varies_by_color)
  select v_company, v.name, c.id, pu.id, uu.id, v.factor, case when c.has_bar then v.factor * 1000 end, c.has_bar
  from (values
    (1, 'حلق جرار', 'قطاع', 'عود', 'متر', 6),
    (2, 'ضلفة جرار', 'قطاع', 'عود', 'متر', 6),
    (3, 'ضلفة سلك', 'قطاع', 'عود', 'متر', 6),
    (4, 'باكتة دب', 'قطاع', 'عود', 'متر', 6),
    (5, 'سكينة', 'قطاع', 'عود', 'متر', 6),
    (6, 'ترام ألومنيوم', 'قطاع', 'عود', 'متر', 6),
    (7, 'مقبض غاطس', 'إكسسوار', 'قطعة', 'قطعة', 1),
    (8, 'مقبض بارز', 'إكسسوار', 'قطعة', 'قطعة', 1),
    (9, 'طقم عجل', 'إكسسوار', 'طقم', 'طقم', 1),
    (10, 'سبلونة', 'إكسسوار', 'لفة', 'متر', null),
    (11, 'مانع أتربة', 'مستهلك', 'لفة', 'متر', null),
    (12, 'فرش', 'مستهلك', 'لفة', 'متر', null),
    (13, 'سلك ناموس', 'مستهلك', 'رول', 'متر مربع', null),
    (14, 'مسامير', 'مستهلك', 'علبة', 'قطعة', null),
    (15, 'كاوتش مكرونة', 'مستهلك', 'لفة', 'متر', null)
  ) v(place, name, category, bought_in, used_in, factor)
  left join public.item_categories c on c.company_id = v_company and c.name = v.category
  left join public.units pu on pu.company_id = v_company and pu.name = v.bought_in
  left join public.units uu on uu.company_id = v_company and uu.name = v.used_in
  where not exists (select 1 from public.materials m where m.company_id = v_company and btrim(m.name) = v.name)
  order by v.place;
end $$;
