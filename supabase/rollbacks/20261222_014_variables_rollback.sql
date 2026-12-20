-- Rolls back 20261222_014_variables.sql: puts the model columns (sash count, size limits, features) and the component
-- properties tables back and moves the data back into them, then removes everything the migration created.
-- What is NOT kept (it has no place in the old shape): variables of kind choice / yes-no on a model (kept only as
-- "features" text), model variables that are inputs other than width / height, the quote input values, the frozen
-- model copies on quotes, component codes, and variables / options created after the update. Take a copy of
-- variable_definitions, variable_options, model_variables, component_variable_values, quote_input_values and
-- quotes.model_snapshot first if you want them. One transaction.
begin;

-- ===== the old shape comes back =====
alter table public.window_models
  add column sash_count integer not null default 1 check (sash_count > 0),
  add column min_width_cm numeric(8, 1) check (min_width_cm > 0),
  add column max_width_cm numeric(8, 1) check (max_width_cm > 0),
  add column min_height_cm numeric(8, 1) check (min_height_cm > 0),
  add column max_height_cm numeric(8, 1) check (max_height_cm > 0),
  add column features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  add check (min_width_cm is null or max_width_cm is null or min_width_cm <= max_width_cm),
  add check (min_height_cm is null or max_height_cm is null or min_height_cm <= max_height_cm);

create table public.component_properties (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  component_type_id uuid not null,
  name text not null check (btrim(name) <> ''),
  kind text not null default 'text' check (kind in ('text', 'number')),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, component_type_id, name),
  unique (company_id, id),
  foreign key (company_id, component_type_id) references public.component_types (company_id, id)
);
create table public.model_component_values (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  component_id uuid not null,
  property_id uuid not null,
  value text not null check (btrim(value) <> ''),
  created_at timestamptz not null default now(),
  unique (component_id, property_id),
  foreign key (company_id, component_id) references public.model_components (company_id, id) on delete cascade,
  foreign key (company_id, property_id) references public.component_properties (company_id, id)
);
create index model_component_values_property_idx on public.model_component_values (company_id, property_id);

-- ===== moving the data back =====
update public.window_models m set sash_count = v.value::integer
from public.model_variables v join public.variable_definitions d on d.id = v.variable_id
where v.model_id = m.id and d.code = 'sash_count' and d.kind = 'number' and v.value ~ '^\s*[0-9]+\s*$' and v.value::numeric >= 1;
update public.window_models m set min_width_cm = v.min_value, max_width_cm = v.max_value
from public.model_variables v join public.variable_definitions d on d.id = v.variable_id
where v.model_id = m.id and d.size_role = 'width';
update public.window_models m set min_height_cm = v.min_value, max_height_cm = v.max_value
from public.model_variables v join public.variable_definitions d on d.id = v.variable_id
where v.model_id = m.id and d.size_role = 'height';
update public.window_models m set features = coalesce((
  select jsonb_agg(jsonb_build_object('name', d.name, 'value', case when d.kind = 'choice' then o.name else v.value end)
                   order by d.sort, d.name)
  from public.model_variables v
  join public.variable_definitions d on d.id = v.variable_id
  left join public.variable_options o on d.kind = 'choice' and o.id::text = v.value
  where v.model_id = m.id and d.source = 'fixed' and d.code <> 'sash_count' and v.value is not null), '[]'::jsonb);

insert into public.component_properties (id, company_id, component_type_id, name, kind, sort, is_active, created_at)
select d.id, d.company_id, d.component_type_id, d.name, case when d.kind = 'number' then 'number' else 'text' end,
       d.sort, d.is_active, d.created_at
from public.variable_definitions d where d.scope = 'component'
on conflict do nothing;
insert into public.model_component_values (id, company_id, component_id, property_id, value, created_at)
select v.id, v.company_id, v.component_id, v.variable_id,
       case when d.kind = 'choice' then coalesce(o.name, v.value) else v.value end, v.created_at
from public.component_variable_values v
join public.variable_definitions d on d.id = v.variable_id
left join public.variable_options o on d.kind = 'choice' and o.id::text = v.value
where exists (select 1 from public.component_properties p where p.id = v.variable_id);

-- ===== the old functions and views =====
create function private.check_component_value() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_kind text;
begin
  select p.kind into v_kind
  from public.component_properties p
  join public.model_components c on c.component_type_id = p.component_type_id and c.company_id = p.company_id
  where p.id = new.property_id and c.id = new.component_id;
  if v_kind is null then
    raise exception 'property does not belong to the component type' using errcode = 'check_violation';
  end if;
  if v_kind = 'number' and new.value !~ '^\s*-?[0-9]+([.][0-9]+)?\s*$' then
    raise exception 'value must be a number' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger check_value before insert or update on public.model_component_values
  for each row execute function private.check_component_value();

drop function public.save_model_component(uuid, uuid, uuid, uuid, text, jsonb, text);
drop function public.save_model_variables(uuid, jsonb);
drop function public.save_quote_inputs(uuid, jsonb);
drop function public.refresh_quote_model(uuid);
drop view public.model_component_list;
drop view public.quote_list;
drop view public.model_list;

create function public.save_model_component(p_id uuid, p_model uuid, p_type uuid, p_material uuid, p_notes text,
                                            p_values jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  if p_values is null or jsonb_typeof(p_values) <> 'array' then
    raise exception 'values must be a list' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.model_components (model_id, component_type_id, material_id, notes)
    values (p_model, p_type, p_material, nullif(btrim(p_notes), ''))
    returning id into v_id;
  else
    update public.model_components
    set component_type_id = p_type, material_id = p_material, notes = nullif(btrim(p_notes), '')
    where id = v_id and model_id = p_model;
    if not found then
      raise exception 'component not found' using errcode = 'P0002';
    end if;
    delete from public.model_component_values where component_id = v_id;
  end if;
  insert into public.model_component_values (component_id, property_id, value)
  select v_id, (e ->> 'property_id')::uuid, btrim(e ->> 'value')
  from jsonb_array_elements(p_values) e
  where btrim(coalesce(e ->> 'value', '')) <> '';
  return v_id;
end;
$$;

create view public.model_component_list with (security_invoker = true) as
select c.id, c.model_id, c.component_type_id, t.name as component_type_name, c.material_id,
       m.code as material_code, m.name as material_name, c.notes,
       coalesce((select jsonb_agg(jsonb_build_object('property_id', v.property_id, 'value', v.value))
                 from public.model_component_values v where v.component_id = c.id), '[]'::jsonb) as values
from public.model_components c
join public.component_types t on t.id = c.component_type_id
left join public.materials m on m.id = c.material_id;

create view public.model_list with (security_invoker = true) as
select m.id, m.system_id, s.name as system_name, s.family_id, f.name as family_name, m.product_type_id,
       pt.name as product_type_name, m.opening_type_id, ot.name as opening_type_name, m.name, m.sash_count,
       m.description, m.min_width_cm, m.max_width_cm, m.min_height_cm, m.max_height_cm, m.features, m.is_active,
       (select count(*) from public.quotes q where q.model_id = m.id)::integer as quote_count
from public.window_models m
join public.profile_systems s on s.id = m.system_id
join public.material_families f on f.id = s.family_id
join public.product_types pt on pt.id = m.product_type_id
join public.opening_types ot on ot.id = m.opening_type_id;

create view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) as net_total,
       coalesce((select sum(x.amount) from public.quote_tax_list x where x.quote_id = q.id), 0) as tax_total,
       coalesce(q.price_display, (select s.price_display from public.company_settings s where s.company_id = q.company_id),
                'net_plus_tax') as price_display,
       q.model_id, wm.name as model_name
from public.quotes q
join public.customers c on c.id = q.customer_id
left join public.window_models wm on wm.id = q.model_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

create or replace function public.new_quote_version(p_quote uuid, p_pricing text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.quotes;
  v_new uuid;
begin
  if p_pricing is null or p_pricing not in ('kept', 'current') then
    raise exception 'choose how to price the new version' using errcode = 'P0001';
  end if;
  select * into v_old from public.quotes where id = p_quote;
  if v_old.id is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count,
                             notes, pricing, model_id)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing, v_old.model_id
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, source_line_id, color_id, supplier_id)
  select l.company_id, v_new, l.material_id, l.quantity, l.id, l.color_id,
         case when l.supplier_method = 'manual' then l.supplier_id end
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;

-- ===== rules and the change log of the old tables =====
create trigger log_change after insert or update or delete on public.component_properties
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.model_component_values
  for each row execute function private.log_change();
alter table public.component_properties enable row level security;
alter table public.model_component_values enable row level security;
create policy component_properties_read on public.component_properties for select to authenticated
  using (company_id = (select private.my_company()));
create policy component_properties_write on public.component_properties for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy model_component_values_read on public.model_component_values for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy model_component_values_write on public.model_component_values for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));

-- ===== what the migration created goes =====
drop trigger quote_model_guard on public.quotes;
drop function private.quote_model_guard();
drop trigger check_quote_input on public.quote_input_values;
drop function private.check_quote_input();
drop table public.quote_input_values;
drop index public.model_components_code_idx;
alter table public.model_components drop column code;
alter table public.quotes disable trigger user;
alter table public.quotes drop column model_snapshot;
alter table public.quotes enable trigger user;
drop function private.model_snapshot(uuid, uuid);
drop table public.component_variable_values;
drop table public.model_variables;
drop table public.variable_options;
drop table public.variable_definitions;
drop function private.check_component_variable();
drop function private.check_model_variable();
drop function private.variable_lock();
drop function private.option_guard();
drop function private.assert_variable_value(uuid, text);

-- the migration record, so the file can be applied again later
delete from supabase_migrations.schema_migrations where name in ('20261222_014_variables', 'variables');

commit;
