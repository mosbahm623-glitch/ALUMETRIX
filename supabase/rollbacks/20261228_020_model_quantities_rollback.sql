-- Rolls back 20261228_020_model_quantities.sql. The quantities typed on the components and the waste percent are lost; the
-- quotes and the lines already filled stay as they are. One transaction.
begin;
drop function public.price_items(uuid[], uuid);
drop function public.save_model_component(uuid, uuid, uuid, uuid, text, jsonb, text, text);
create function public.save_model_component(p_id uuid, p_model uuid, p_type uuid, p_material uuid, p_notes text,
                                            p_values jsonb, p_code text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  if p_values is null or jsonb_typeof(p_values) <> 'array' then
    raise exception 'values must be a list' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.model_components (model_id, component_type_id, material_id, notes, code)
    values (p_model, p_type, p_material, nullif(btrim(p_notes), ''), nullif(btrim(p_code), ''))
    returning id into v_id;
  else
    update public.model_components
    set component_type_id = p_type, material_id = p_material, notes = nullif(btrim(p_notes), ''),
        code = nullif(btrim(p_code), '')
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

drop view public.model_component_list;
create view public.model_component_list with (security_invoker = true) as
select c.id, c.model_id, c.code, c.component_type_id, t.name as component_type_name, c.material_id,
       m.code as material_code, m.name as material_name, c.notes,
       coalesce((select jsonb_agg(jsonb_build_object('variable_id', v.variable_id, 'value', v.value))
                 from public.component_variable_values v where v.component_id = c.id), '[]'::jsonb) as values
from public.model_components c
join public.component_types t on t.id = c.component_type_id
left join public.materials m on m.id = c.material_id;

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
    select jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'notes', c.notes,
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

alter table public.model_components drop column quantity;
alter table public.company_settings drop column waste_percent;
commit;
