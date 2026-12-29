-- Takes back sliding_window_items.sql: removes its items that nobody has used since (no price, system, model or quote
-- line). One that is used stays. The units and the category stay too: they are ordinary lists, edited from the settings.
do $$
declare
  v_company uuid := private.my_company();
begin
  if v_company is null then
    select id into strict v_company from public.companies;
  end if;
  delete from public.materials m
  where m.company_id = v_company
    and m.name in ('حلق جرار', 'ضلفة جرار', 'ضلفة سلك', 'باكتة دب', 'سكينة', 'ترام ألومنيوم', 'مقبض غاطس', 'مقبض بارز',
                   'طقم عجل', 'سبلونة', 'مانع أتربة', 'فرش', 'سلك ناموس', 'مسامير', 'كاوتش مكرونة')
    and not exists (select 1 from public.material_prices x where x.material_id = m.id)
    and not exists (select 1 from public.system_items x where x.material_id = m.id)
    and not exists (select 1 from public.model_components x where x.material_id = m.id)
    and not exists (select 1 from public.quote_lines x where x.material_id = m.id);
end $$;
