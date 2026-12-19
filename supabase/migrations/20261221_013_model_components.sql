-- Model components.
--   * component types (frame, sash, glass... whatever the factory calls them) are a list the factory edits; nothing is seeded;
--   * each type has properties the factory defines (a name and a kind: text or number);
--   * a model has components: a type, an item from the items library (a link, nothing copied), a note and the
--     values of that type's properties;
--   * nothing is calculated from components: no quantities, formulas or cutting rules. Quotes and prices are untouched.
-- Roll back: drop the objects in reverse order (functions, views, then the four tables).
-- The whole file is one transaction.

begin;

-- ===== tables =====
create table public.component_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);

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

create table public.model_components (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  model_id uuid not null,
  component_type_id uuid not null,
  material_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, model_id) references public.window_models (company_id, id) on delete cascade,
  foreign key (company_id, component_type_id) references public.component_types (company_id, id),
  foreign key (company_id, material_id) references public.materials (company_id, id)
);
create index model_components_model_idx on public.model_components (company_id, model_id);
create index model_components_type_idx on public.model_components (company_id, component_type_id);
create index model_components_material_idx on public.model_components (company_id, material_id);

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

-- a value belongs to a property of the component's own type, and a number property takes a number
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

-- ===== read views =====
-- every component with its type and its item (code and name come from the items library)
create view public.model_component_list with (security_invoker = true) as
select c.id, c.model_id, c.component_type_id, t.name as component_type_name, c.material_id,
       m.code as material_code, m.name as material_name, c.notes,
       coalesce((select jsonb_agg(jsonb_build_object('property_id', v.property_id, 'value', v.value))
                 from public.model_component_values v where v.component_id = c.id), '[]'::jsonb) as values
from public.model_components c
join public.component_types t on t.id = c.component_type_id
left join public.materials m on m.id = c.material_id;

-- ===== saving one component with its values, all or nothing =====
-- p_values: [{"property_id": "...", "value": "..."}]; blank values are skipped; the old values are replaced.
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

-- ===== change log and rules =====
create trigger log_change after insert or update or delete on public.component_types
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.component_properties
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.model_components
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.model_component_values
  for each row execute function private.log_change();

alter table public.component_types enable row level security;
alter table public.component_properties enable row level security;
alter table public.model_components enable row level security;
alter table public.model_component_values enable row level security;

-- the lists: everybody in the factory reads, admin and owner change (same as product types)
create policy component_types_read on public.component_types for select to authenticated
  using (company_id = (select private.my_company()));
create policy component_types_write on public.component_types for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy component_properties_read on public.component_properties for select to authenticated
  using (company_id = (select private.my_company()));
create policy component_properties_write on public.component_properties for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));

-- components and their values: read like models, changed with the systems page right
create policy model_components_read on public.model_components for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy model_components_write on public.model_components for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy model_component_values_read on public.model_component_values for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy model_component_values_write on public.model_component_values for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));

commit;
