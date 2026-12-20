-- Variables & attributes: one system for everything a model or a component has.
--   * the factory defines variables from the app (name, a short code for later formulas, kind, unit); nothing is seeded;
--   * a MODEL variable is either fixed (a value kept on the model, e.g. number of sashes) or an input (typed with each
--     window on a quote; the model only holds the lowest and highest allowed). It can apply to every model or only to
--     one product type and/or one opening method, so doors, windows and any future product type fit the same way;
--   * a COMPONENT variable belongs to a component type; its value is kept on each component of a model;
--   * the window's width and height are the two input variables marked with a size role: their value is the quote's
--     own width and height (nothing is kept twice);
--   * a quote keeps a frozen copy of its model (settings, variables, components, items): later edits of the model or
--     of the variables never touch it. A new version keeps the old copy; a draft can be refreshed on request.
--   * old data is moved: component properties and their values, the model's sash count, size limits and free features
--     become variables with their values (their own data, nothing invented). Then the old columns and tables go.
-- No formula, quantity, cutting rule or price is calculated from any of this. Roll back: see the rollbacks folder.
-- The whole file is one transaction.

begin;

-- ===== definitions =====
create table public.variable_definitions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  scope text not null check (scope in ('model', 'component')),
  component_type_id uuid,
  name text not null check (btrim(name) <> ''),
  code text not null check (code ~ '^[a-z][a-z0-9_]{0,39}$'),
  kind text not null check (kind in ('number', 'text', 'choice', 'yes_no')),
  unit_id uuid,
  source text not null default 'fixed' check (source in ('fixed', 'input')),
  size_role text check (size_role in ('width', 'height')),
  product_type_id uuid,
  opening_type_id uuid,
  is_required boolean not null default false,
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, component_type_id) references public.component_types (company_id, id),
  foreign key (company_id, unit_id) references public.units (company_id, id),
  foreign key (company_id, product_type_id) references public.product_types (company_id, id),
  foreign key (company_id, opening_type_id) references public.opening_types (company_id, id),
  check ((scope = 'component') = (component_type_id is not null)),
  check (scope = 'model' or (source = 'fixed' and size_role is null and product_type_id is null and opening_type_id is null)),
  check (unit_id is null or kind = 'number'),
  check (source = 'fixed' or kind = 'number'),
  check (size_role is null or source = 'input')
);
create unique index variable_code_model_idx on public.variable_definitions (company_id, code) where scope = 'model';
create unique index variable_code_component_idx on public.variable_definitions (company_id, component_type_id, code)
  where scope = 'component';
create unique index variable_size_role_idx on public.variable_definitions (company_id, size_role) where size_role is not null;
create index variable_component_type_idx on public.variable_definitions (company_id, component_type_id);
create index variable_unit_idx on public.variable_definitions (company_id, unit_id);
create index variable_product_type_idx on public.variable_definitions (company_id, product_type_id);
create index variable_opening_type_idx on public.variable_definitions (company_id, opening_type_id);

create table public.variable_options (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  variable_id uuid not null,
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (variable_id, name),
  foreign key (company_id, variable_id) references public.variable_definitions (company_id, id) on delete cascade
);
create index variable_options_variable_idx on public.variable_options (company_id, variable_id);

-- ===== values =====
create table public.model_variables (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  model_id uuid not null,
  variable_id uuid not null,
  value text check (btrim(value) <> ''),
  min_value numeric,
  max_value numeric,
  created_at timestamptz not null default now(),
  unique (model_id, variable_id),
  check (min_value is null or max_value is null or min_value <= max_value),
  foreign key (company_id, model_id) references public.window_models (company_id, id) on delete cascade,
  foreign key (company_id, variable_id) references public.variable_definitions (company_id, id)
);
create index model_variables_variable_idx on public.model_variables (company_id, variable_id);
create index model_variables_model_idx on public.model_variables (company_id, model_id);

alter table public.model_components add column code text check (code ~ '^[a-z][a-z0-9_]{0,39}$');
create unique index model_components_code_idx on public.model_components (company_id, model_id, code) where code is not null;

create table public.component_variable_values (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  component_id uuid not null,
  variable_id uuid not null,
  value text not null check (btrim(value) <> ''),
  created_at timestamptz not null default now(),
  unique (component_id, variable_id),
  foreign key (company_id, component_id) references public.model_components (company_id, id) on delete cascade,
  foreign key (company_id, variable_id) references public.variable_definitions (company_id, id)
);
create index component_variable_values_variable_idx on public.component_variable_values (company_id, variable_id);
create index component_variable_values_component_idx on public.component_variable_values (company_id, component_id);

-- a quote keeps a frozen copy of its model, and the values of the input variables typed with its window
alter table public.quotes add column model_snapshot jsonb check (model_snapshot is null or jsonb_typeof(model_snapshot) = 'object');
create table public.quote_input_values (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  variable_id uuid not null,
  value text not null check (btrim(value) <> ''),
  created_at timestamptz not null default now(),
  unique (quote_id, variable_id),
  foreign key (company_id, variable_id) references public.variable_definitions (company_id, id)
);
create index quote_input_values_variable_idx on public.quote_input_values (company_id, variable_id);

-- ===== checks =====
-- one value against its variable's kind (number, yes/no, one of the variable's own options, or text)
create function private.assert_variable_value(p_variable uuid, p_value text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  d public.variable_definitions;
begin
  select * into d from public.variable_definitions where id = p_variable;
  if p_value is null or btrim(p_value) = '' then
    raise exception 'value is empty' using errcode = 'check_violation';
  end if;
  if d.kind = 'number' and p_value !~ '^\s*-?[0-9]+([.][0-9]+)?\s*$' then
    raise exception 'value must be a number' using errcode = 'check_violation';
  elsif d.kind = 'yes_no' and p_value not in ('true', 'false') then
    raise exception 'value must be yes or no' using errcode = 'check_violation';
  elsif d.kind = 'choice' and not exists (
      select 1 from public.variable_options o where o.variable_id = d.id and o.id::text = p_value) then
    raise exception 'value is not one of the options' using errcode = 'check_violation';
  end if;
end;
$$;

create function private.check_model_variable() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  d public.variable_definitions;
  m public.window_models;
begin
  select * into d from public.variable_definitions where id = new.variable_id;
  select * into m from public.window_models where id = new.model_id;
  if d.scope <> 'model' then
    raise exception 'not a model variable' using errcode = 'check_violation';
  end if;
  if (d.product_type_id is not null and d.product_type_id <> m.product_type_id)
     or (d.opening_type_id is not null and d.opening_type_id <> m.opening_type_id) then
    raise exception 'variable does not apply to this model' using errcode = 'check_violation';
  end if;
  if d.source = 'input' then
    if new.value is not null then
      raise exception 'an input variable keeps limits, not a value' using errcode = 'check_violation';
    end if;
  else
    if new.min_value is not null or new.max_value is not null then
      raise exception 'a fixed variable keeps a value, not limits' using errcode = 'check_violation';
    end if;
    perform private.assert_variable_value(d.id, new.value);
  end if;
  return new;
end;
$$;
create trigger check_model_variable before insert or update on public.model_variables
  for each row execute function private.check_model_variable();

create function private.check_component_variable() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  d public.variable_definitions;
  c public.model_components;
begin
  select * into d from public.variable_definitions where id = new.variable_id;
  select * into c from public.model_components where id = new.component_id;
  if d.scope <> 'component' or d.component_type_id is distinct from c.component_type_id then
    raise exception 'variable does not belong to the component type' using errcode = 'check_violation';
  end if;
  perform private.assert_variable_value(d.id, new.value);
  return new;
end;
$$;
create trigger check_component_variable before insert or update on public.component_variable_values
  for each row execute function private.check_component_variable();

-- a variable's identity (code, kind, unit, where it lives) is fixed once anything uses it; its name can change
create function private.variable_lock() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (new.code, new.kind, new.scope, new.source, new.size_role) is distinct from
       (old.code, old.kind, old.scope, old.source, old.size_role)
     or new.component_type_id is distinct from old.component_type_id
     or new.unit_id is distinct from old.unit_id
     or new.company_id <> old.company_id then
    if exists (select 1 from public.model_variables v where v.variable_id = old.id)
       or exists (select 1 from public.component_variable_values v where v.variable_id = old.id)
       or exists (select 1 from public.quote_input_values v where v.variable_id = old.id) then
      raise exception 'variable is used: stop it instead of changing it' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
create trigger variable_lock before update on public.variable_definitions
  for each row execute function private.variable_lock();

-- options belong to a choice variable, and an option that a value points to cannot be deleted (stop it instead)
create function private.option_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.model_variables v where v.variable_id = old.variable_id and v.value = old.id::text)
       or exists (select 1 from public.component_variable_values v
                  where v.variable_id = old.variable_id and v.value = old.id::text)
       or exists (select 1 from public.quote_input_values v
                  where v.variable_id = old.variable_id and v.value = old.id::text) then
      raise exception 'option is used' using errcode = 'foreign_key_violation';
    end if;
    return old;
  end if;
  if (select d.kind from public.variable_definitions d where d.id = new.variable_id) <> 'choice' then
    raise exception 'only a choice variable has options' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger option_guard before insert or update or delete on public.variable_options
  for each row execute function private.option_guard();

-- the input values typed with a quote's window: only inputs of the quote's frozen model, within its limits
create function private.check_quote_input() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
  q public.quotes;
  e jsonb;
  n numeric;
begin
  select * into q from public.quotes where id = v_quote;
  if q.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  select x into e from jsonb_array_elements(coalesce(q.model_snapshot -> 'variables', '[]'::jsonb)) x
  where x ->> 'variable_id' = new.variable_id::text and x ->> 'source' = 'input' and x ->> 'size_role' is null;
  if e is null then
    raise exception 'not an input of this quote''s model' using errcode = 'check_violation';
  end if;
  perform private.assert_variable_value(new.variable_id, new.value);
  n := new.value::numeric;
  if (e ->> 'min' is not null and n < (e ->> 'min')::numeric) or (e ->> 'max' is not null and n > (e ->> 'max')::numeric) then
    raise exception 'value is outside the model limits' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_quote_input() from public, anon, authenticated;
create trigger check_quote_input before insert or update or delete on public.quote_input_values
  for each row execute function private.check_quote_input();

-- ===== the frozen copy of a model =====
create function private.model_snapshot(p_model uuid, p_company uuid) returns jsonb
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
revoke execute on function private.model_snapshot(uuid, uuid) from public, anon, authenticated;

-- ===== moving the old data into variables (the factory's own data; nothing is invented) =====
-- 1. component properties and their values keep their ids
insert into public.variable_definitions (id, company_id, scope, component_type_id, name, code, kind, sort, is_active, created_at)
select p.id, p.company_id, 'component', p.component_type_id, p.name, 'p_' || substr(replace(p.id::text, '-', ''), 1, 8),
       p.kind, p.sort, p.is_active, p.created_at
from public.component_properties p;
insert into public.component_variable_values (id, company_id, component_id, variable_id, value, created_at)
select v.id, v.company_id, v.component_id, v.property_id, v.value, v.created_at from public.model_component_values v;

-- 2. a model's sash count, size limits and free features
insert into public.variable_definitions (company_id, scope, name, code, kind, source, sort)
select distinct company_id, 'model', 'عدد الضلف', 'sash_count', 'number', 'fixed', 1 from public.window_models;
insert into public.variable_definitions (company_id, scope, name, code, kind, source, size_role, unit_id, sort)
select c.company_id, 'model', 'العرض', 'width', 'number', 'input', 'width',
       (select u.id from public.units u where u.company_id = c.company_id and u.name = 'سم'), 2
from (select distinct company_id from public.window_models where min_width_cm is not null or max_width_cm is not null) c;
insert into public.variable_definitions (company_id, scope, name, code, kind, source, size_role, unit_id, sort)
select c.company_id, 'model', 'الارتفاع', 'height', 'number', 'input', 'height',
       (select u.id from public.units u where u.company_id = c.company_id and u.name = 'سم'), 3
from (select distinct company_id from public.window_models where min_height_cm is not null or max_height_cm is not null) c;
insert into public.variable_definitions (company_id, scope, name, code, kind, source, sort)
select f.company_id, 'model', f.name, 'f_' || substr(md5(f.name), 1, 8), 'text', 'fixed', 10
from (select distinct m.company_id, btrim(e ->> 'name') as name
      from public.window_models m, jsonb_array_elements(m.features) e
      where btrim(coalesce(e ->> 'name', '')) <> '' and btrim(coalesce(e ->> 'value', '')) <> '') f;

insert into public.model_variables (company_id, model_id, variable_id, value)
select m.company_id, m.id, d.id, m.sash_count::text
from public.window_models m
join public.variable_definitions d on d.company_id = m.company_id and d.scope = 'model' and d.code = 'sash_count';
insert into public.model_variables (company_id, model_id, variable_id, min_value, max_value)
select m.company_id, m.id, d.id, m.min_width_cm, m.max_width_cm
from public.window_models m
join public.variable_definitions d on d.company_id = m.company_id and d.size_role = 'width'
where m.min_width_cm is not null or m.max_width_cm is not null;
insert into public.model_variables (company_id, model_id, variable_id, min_value, max_value)
select m.company_id, m.id, d.id, m.min_height_cm, m.max_height_cm
from public.window_models m
join public.variable_definitions d on d.company_id = m.company_id and d.size_role = 'height'
where m.min_height_cm is not null or m.max_height_cm is not null;
insert into public.model_variables (company_id, model_id, variable_id, value)
select distinct on (m.id, d.id) m.company_id, m.id, d.id, btrim(e ->> 'value')
from public.window_models m, jsonb_array_elements(m.features) e
join public.variable_definitions d on d.scope = 'model' and d.code = 'f_' || substr(md5(btrim(e ->> 'name')), 1, 8)
where d.company_id = m.company_id and btrim(coalesce(e ->> 'name', '')) <> '' and btrim(coalesce(e ->> 'value', '')) <> '';

-- 3. the old columns, tables and functions go
drop view public.model_list;
alter table public.window_models
  drop column sash_count, drop column min_width_cm, drop column max_width_cm, drop column min_height_cm,
  drop column max_height_cm, drop column features;
drop function public.save_model_component(uuid, uuid, uuid, uuid, text, jsonb);
drop view public.model_component_list;
drop table public.model_component_values;
drop table public.component_properties;
drop function private.check_component_value();

create view public.model_list with (security_invoker = true) as
select m.id, m.system_id, s.name as system_name, s.family_id, f.name as family_name, m.product_type_id,
       pt.name as product_type_name, m.opening_type_id, ot.name as opening_type_name, m.name,
       m.description, m.is_active,
       (select count(*) from public.quotes q where q.model_id = m.id)::integer as quote_count
from public.window_models m
join public.profile_systems s on s.id = m.system_id
join public.material_families f on f.id = s.family_id
join public.product_types pt on pt.id = m.product_type_id
join public.opening_types ot on ot.id = m.opening_type_id;

-- ===== quotes: the frozen copy, the size limits, the input values =====
create function private.quote_model_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_mode text := coalesce(current_setting('alumetrix.snapshot_mode', true), '');
  e jsonb;
  v_text text;
begin
  if tg_op = 'INSERT' then
    if new.model_id is null then
      new.model_snapshot := null;
    elsif not (v_mode = 'keep' and new.model_snapshot is not null) then
      new.model_snapshot := private.model_snapshot(new.model_id, new.company_id);
    end if;
  else
    if new.model_id is distinct from old.model_id or v_mode = 'refresh' then
      new.model_snapshot := case when new.model_id is null then null
                                 else private.model_snapshot(new.model_id, new.company_id) end;
    else
      new.model_snapshot := old.model_snapshot;
    end if;
    if new.model_id is not null and new.model_snapshot is null then
      new.model_snapshot := private.model_snapshot(new.model_id, new.company_id);
    end if;
  end if;
  if new.model_snapshot is null then
    return new;
  end if;
  -- the window's own size against the limits the frozen model holds
  for e in select x from jsonb_array_elements(new.model_snapshot -> 'variables') x where x ->> 'size_role' is not null loop
    if (e ->> 'size_role') = 'width' then
      v_text := new.width_cm::text;
    else
      v_text := new.height_cm::text;
    end if;
    if v_text is not null and ((e ->> 'min' is not null and v_text::numeric < (e ->> 'min')::numeric)
                                or (e ->> 'max' is not null and v_text::numeric > (e ->> 'max')::numeric)) then
      raise exception '% is outside the model limits', e ->> 'size_role' using errcode = 'P0001';
    end if;
    if tg_op = 'UPDATE' and new.status = 'issued' and (e ->> 'required')::boolean and v_text is null then
      raise exception 'a required size is missing' using errcode = 'P0001';
    end if;
  end loop;
  -- issuing needs every required input variable
  if tg_op = 'UPDATE' and new.status = 'issued' and exists (
       select 1 from jsonb_array_elements(new.model_snapshot -> 'variables') x
       where x ->> 'source' = 'input' and x ->> 'size_role' is null and (x ->> 'required')::boolean
         and not exists (select 1 from public.quote_input_values i
                         where i.quote_id = new.id and i.variable_id::text = x ->> 'variable_id')) then
    raise exception 'a required input is missing' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.quote_model_guard() from public, anon, authenticated;

-- quotes that already name a model get their frozen copy now (the lock on issued quotes is lifted for this one step)
alter table public.quotes disable trigger user;
update public.quotes q set model_snapshot = private.model_snapshot(q.model_id, q.company_id) where q.model_id is not null;
alter table public.quotes enable trigger user;
create trigger quote_model_guard before insert or update on public.quotes
  for each row execute function private.quote_model_guard();

-- a new version keeps the model, its frozen copy and the typed inputs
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
  perform set_config('alumetrix.snapshot_mode', 'keep', true);
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count,
                             notes, pricing, model_id, model_snapshot)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing, v_old.model_id, v_old.model_snapshot
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  perform set_config('alumetrix.snapshot_mode', '', true);
  insert into public.quote_input_values (company_id, quote_id, variable_id, value)
  select i.company_id, v_new, i.variable_id, i.value from public.quote_input_values i where i.quote_id = p_quote;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, source_line_id, color_id, supplier_id)
  select l.company_id, v_new, l.material_id, l.quantity, l.id, l.color_id,
         case when l.supplier_method = 'manual' then l.supplier_id end
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;

-- the draft takes a fresh copy of its model, on request
create function public.refresh_quote_model(p_quote uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_rows integer;
begin
  perform set_config('alumetrix.snapshot_mode', 'refresh', true);
  update public.quotes set model_id = model_id where id = p_quote and status = 'draft';
  get diagnostics v_rows = row_count;
  perform set_config('alumetrix.snapshot_mode', '', true);
  if v_rows = 0 then
    raise exception 'quote not found or already issued' using errcode = 'P0002';
  end if;
end;
$$;

-- the typed inputs of a draft quote, all at once: [{"variable_id": "...", "value": "..."}]; blank ones are skipped
create function public.save_quote_inputs(p_quote uuid, p_values jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_values is null or jsonb_typeof(p_values) <> 'array' then
    raise exception 'values must be a list' using errcode = 'P0001';
  end if;
  delete from public.quote_input_values where quote_id = p_quote;
  insert into public.quote_input_values (quote_id, variable_id, value)
  select p_quote, (e ->> 'variable_id')::uuid, btrim(e ->> 'value')
  from jsonb_array_elements(p_values) e where btrim(coalesce(e ->> 'value', '')) <> '';
end;
$$;

create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) as net_total,
       coalesce((select sum(x.amount) from public.quote_tax_list x where x.quote_id = q.id), 0) as tax_total,
       coalesce(q.price_display, (select s.price_display from public.company_settings s where s.company_id = q.company_id),
                'net_plus_tax') as price_display,
       q.model_id, wm.name as model_name, q.model_snapshot
from public.quotes q
join public.customers c on c.id = q.customer_id
left join public.window_models wm on wm.id = q.model_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

-- ===== saving a model's variables and a component, all or nothing =====
-- p_values: [{"variable_id": "...", "value": "..."} or {"variable_id": "...", "min": 1, "max": 2}]; blank ones are skipped
create function public.save_model_variables(p_model uuid, p_values jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  m public.window_models;
begin
  if p_values is null or jsonb_typeof(p_values) <> 'array' then
    raise exception 'values must be a list' using errcode = 'P0001';
  end if;
  select * into m from public.window_models where id = p_model;
  if m.id is null then
    raise exception 'model not found' using errcode = 'P0002';
  end if;
  if not (select private.can_edit('systems')) then
    raise exception 'not allowed to change models' using errcode = '42501';
  end if;
  delete from public.model_variables where model_id = p_model;
  insert into public.model_variables (model_id, variable_id, value, min_value, max_value)
  select p_model, (e ->> 'variable_id')::uuid, nullif(btrim(e ->> 'value'), ''), (e ->> 'min')::numeric, (e ->> 'max')::numeric
  from jsonb_array_elements(p_values) e
  where btrim(coalesce(e ->> 'value', '')) <> '' or e ->> 'min' is not null or e ->> 'max' is not null;
  if exists (
    select 1 from public.variable_definitions d
    where d.scope = 'model' and d.is_required and d.is_active and d.source = 'fixed'
      and (d.product_type_id is null or d.product_type_id = m.product_type_id)
      and (d.opening_type_id is null or d.opening_type_id = m.opening_type_id)
      and not exists (select 1 from public.model_variables v where v.model_id = p_model and v.variable_id = d.id)) then
    raise exception 'a required variable has no value' using errcode = 'P0001';
  end if;
end;
$$;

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

create view public.model_component_list with (security_invoker = true) as
select c.id, c.model_id, c.code, c.component_type_id, t.name as component_type_name, c.material_id,
       m.code as material_code, m.name as material_name, c.notes,
       coalesce((select jsonb_agg(jsonb_build_object('variable_id', v.variable_id, 'value', v.value))
                 from public.component_variable_values v where v.component_id = c.id), '[]'::jsonb) as values
from public.model_components c
join public.component_types t on t.id = c.component_type_id
left join public.materials m on m.id = c.material_id;

-- ===== change log and rules =====
create trigger log_change after insert or update or delete on public.variable_definitions
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.variable_options
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.model_variables
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.component_variable_values
  for each row execute function private.log_change();

alter table public.variable_definitions enable row level security;
alter table public.variable_options enable row level security;
alter table public.model_variables enable row level security;
alter table public.component_variable_values enable row level security;
alter table public.quote_input_values enable row level security;

-- definitions and options: everybody in the factory reads, admin and owner change (like the other lists)
create policy variable_definitions_read on public.variable_definitions for select to authenticated
  using (company_id = (select private.my_company()));
create policy variable_definitions_write on public.variable_definitions for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy variable_options_read on public.variable_options for select to authenticated
  using (company_id = (select private.my_company()));
create policy variable_options_write on public.variable_options for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));

-- values on models and components: read like models, changed with the systems page right
create policy model_variables_read on public.model_variables for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy model_variables_write on public.model_variables for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy component_variable_values_read on public.component_variable_values for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy component_variable_values_write on public.component_variable_values for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));

-- the typed inputs of a quote: with the quotes page right
create policy quote_input_values_read on public.quote_input_values for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));
create policy quote_input_values_write on public.quote_input_values for all to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('quotes')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('quotes')));

commit;
