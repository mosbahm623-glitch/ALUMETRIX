-- Quantities worked out from a model.
--   * each component of a model may have a quantity for ONE window: a number, or a formula over the window's own size
--     (width, height, perimeter, area, count). It is kept as typed; the app reads it (src/lib/core/formula.ts);
--   * the factory's waste percent, added to the components whose item is in a category of bars (profiles);
--   * a quote's frozen copy of its model carries the quantities too, so a later change to the model doesn't reach it;
--   * price_items tells what each item would cost on a quote line now, by the very rules the line itself is priced with.
-- Nothing is filled by itself: the lines are added when a person asks, and are ordinary lines after that. No quote, line,
-- model or price already here is changed. Roll back: see the rollbacks folder. One transaction.

begin;

alter table public.model_components
  add column quantity text check (btrim(quantity) <> '' and length(quantity) <= 200);
alter table public.company_settings
  add column waste_percent numeric(5, 2) not null default 5 check (waste_percent between 0 and 100);

create or replace function private.model_snapshot(p_model uuid, p_company uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
select jsonb_build_object(
  'captured_at', now(),
  'model', jsonb_build_object('id', m.id, 'name', m.name, 'description', m.description,
    'system', jsonb_build_object('id', s.id, 'name', s.name, 'family', f.name),
    'product_type', jsonb_build_object('id', pt.id, 'name', pt.name),
    'opening_type', jsonb_build_object('id', ot.id, 'name', ot.name)),
  'variables', coalesce((
    select jsonb_agg(jsonb_build_object(
      'variable_id', d.id, 'code', d.code, 'name', d.name, 'kind', d.kind, 'unit', u.name, 'source', d.source,
      'size_role', d.size_role, 'required', d.is_required,
      'value', case when d.kind = 'choice' then o.name else mv.value end,
      'min', mv.min_value, 'max', mv.max_value) order by d.sort, d.name)
    from public.variable_definitions d
    left join public.model_variables mv on mv.variable_id = d.id and mv.model_id = m.id
    left join public.units u on u.id = d.unit_id
    left join public.variable_options o on d.kind = 'choice' and o.id::text = mv.value
    where d.scope = 'model' and d.company_id = m.company_id
      and (d.product_type_id is null or d.product_type_id = m.product_type_id)
      and (d.opening_type_id is null or d.opening_type_id = m.opening_type_id)
      and (mv.id is not null or (d.source = 'input' and d.is_active))), '[]'::jsonb),
  'components', coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'notes', c.notes, 'quantity', c.quantity,
      'type', jsonb_build_object('id', t.id, 'name', t.name),
      'item', case when mat.id is null then null
                   else jsonb_build_object('id', mat.id, 'code', mat.code, 'name', mat.name) end,
      'values', coalesce((
        select jsonb_agg(jsonb_build_object('variable_id', d.id, 'code', d.code, 'name', d.name, 'kind', d.kind,
          'unit', u.name, 'value', case when d.kind = 'choice' then o.name else cv.value end) order by d.sort, d.name)
        from public.component_variable_values cv
        join public.variable_definitions d on d.id = cv.variable_id
        left join public.units u on u.id = d.unit_id
        left join public.variable_options o on d.kind = 'choice' and o.id::text = cv.value
        where cv.component_id = c.id), '[]'::jsonb)) order by t.name, c.code, c.created_at)
    from public.model_components c
    join public.component_types t on t.id = c.component_type_id
    left join public.materials mat on mat.id = c.material_id
    where c.model_id = m.id), '[]'::jsonb))
from public.window_models m
join public.profile_systems s on s.id = m.system_id
join public.material_families f on f.id = s.family_id
join public.product_types pt on pt.id = m.product_type_id
join public.opening_types ot on ot.id = m.opening_type_id
where m.id = p_model and m.company_id = p_company;
$$;

create or replace view public.model_component_list with (security_invoker = true) as
select c.id, c.model_id, c.code, c.component_type_id, t.name as component_type_name, c.material_id,
       m.code as material_code, m.name as material_name, c.notes,
       coalesce((select jsonb_agg(jsonb_build_object('variable_id', v.variable_id, 'value', v.value))
                 from public.component_variable_values v where v.component_id = c.id), '[]'::jsonb) as values, c.quantity
from public.model_components c
join public.component_types t on t.id = c.component_type_id
left join public.materials m on m.id = c.material_id;

drop function public.save_model_component(uuid, uuid, uuid, uuid, text, jsonb, text);
create function public.save_model_component(p_id uuid, p_model uuid, p_type uuid, p_material uuid, p_notes text,
                                            p_values jsonb, p_code text, p_quantity text default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  if p_values is null or jsonb_typeof(p_values) <> 'array' then
    raise exception 'values must be a list' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.model_components (model_id, component_type_id, material_id, notes, code, quantity)
    values (p_model, p_type, p_material, nullif(btrim(p_notes), ''), nullif(btrim(p_code), ''),
            nullif(btrim(p_quantity), ''))
    returning id into v_id;
  else
    update public.model_components
    set component_type_id = p_type, material_id = p_material, notes = nullif(btrim(p_notes), ''),
        code = nullif(btrim(p_code), ''), quantity = nullif(btrim(p_quantity), '')
    where id = v_id and model_id = p_model;
    if not found then
      raise exception 'component not found' using errcode = 'P0002';
    end if;
    delete from public.component_variable_values where component_id = v_id;
  end if;
  insert into public.component_variable_values (component_id, variable_id, value)
  select v_id, (e ->> 'variable_id')::uuid, btrim(e ->> 'value')
  from jsonb_array_elements(p_values) e
  where btrim(coalesce(e ->> 'value', '')) <> '';
  if exists (
    select 1 from public.variable_definitions d
    where d.scope = 'component' and d.component_type_id = p_type and d.is_required and d.is_active
      and not exists (select 1 from public.component_variable_values v where v.component_id = v_id and v.variable_id = d.id)) then
    raise exception 'a required variable has no value' using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

-- ===== what the items cost now, before any line is added =====
-- one row for each item asked about: its price before tax, or the reason it can't be on a quote (the same message the
-- line would be refused with). Same company only, for people who may edit quotes.
create function public.price_items(p_items uuid[], p_color uuid)
returns table (material_id uuid, unit text, conversion_factor numeric, has_bar boolean, needs_color boolean,
               net_price numeric, problem text)
language plpgsql stable security definer set search_path = '' as $$
declare
  p record;
begin
  if not private.can_edit('quotes') then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  for material_id, unit, conversion_factor, has_bar, needs_color, problem in
    select m.id, u.name, m.conversion_factor, c.has_bar, m.price_varies_by_color,
           case when not m.is_active then 'material is stopped' end
    from public.materials m
    join public.units u on u.id = m.purchase_unit_id
    join public.item_categories c on c.id = m.category_id
    where m.id = any (p_items) and m.company_id = private.my_company()
  loop
    net_price := null;
    if problem is null then
      begin
        select * into p from private.resolve_price(material_id, p_color, null);
        net_price := case when p.rp_includes_tax then round(p.rp_price / (1 + p.rp_rate / 100), 4) else p.rp_price end;
      exception when raise_exception then
        problem := sqlerrm;
      end;
    end if;
    return next;
  end loop;
end;
$$;
revoke execute on function public.price_items(uuid[], uuid) from public, anon;
grant execute on function public.price_items(uuid[], uuid) to authenticated;

commit;
