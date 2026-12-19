-- Phase 1a: profile systems and the central item library.
--   * material families (aluminium, UPVC...), categories and units are lists each factory edits, not fixed in code;
--   * profile systems without limit, each under a family;
--   * an item is written once in the library and linked to one system (its own) or to several (shared);
--   * each item has a purchase unit (the price is for one of these), a usage unit, and how many usage units are in
--     one purchase unit;
--   * every change to a family, category, unit, system, item or link is kept in the change log: who, when, old, new.
-- The existing materials stay as they are (same rows, same ids, same prices): their kind becomes a category and their
-- unit becomes both their purchase and usage unit, with a factor of 1. Quotes keep pointing at the same rows.
-- Prices may be added by the admin and the owner only. The page right "materials" becomes "systems".
-- The whole file is one transaction.

begin;

-- ===== lists each factory edits =====
create table public.material_families (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);
create table public.item_categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);
create table public.units (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);

-- ===== profile systems =====
create table public.profile_systems (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  family_id uuid not null,
  name text not null check (btrim(name) <> ''),
  maker text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id),
  foreign key (company_id, family_id) references public.material_families (company_id, id)
);
create index profile_systems_family_idx on public.profile_systems (company_id, family_id);

-- ===== the library: the existing materials table, with its kind and unit made into data =====
alter table public.materials
  add column category_id uuid,
  add column purchase_unit_id uuid,
  add column usage_unit_id uuid,
  add column conversion_factor numeric(12, 4) not null default 1 check (conversion_factor > 0);
alter table public.materials add constraint materials_company_id_key unique (company_id, id);

-- what every new factory starts with (the owner changes these from the settings page)
create function private.seed_company(p_company uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.material_families (company_id, name, sort)
  values (p_company, 'ألومنيوم', 1), (p_company, 'UPVC', 2)
  on conflict (company_id, name) do nothing;
  insert into public.item_categories (company_id, name, sort)
  values (p_company, 'قطاع', 1), (p_company, 'زجاج', 2), (p_company, 'إكسسوار', 3)
  on conflict (company_id, name) do nothing;
  insert into public.units (company_id, name, sort)
  values (p_company, 'متر', 1), (p_company, 'عود', 2), (p_company, 'كيلو', 3), (p_company, 'متر مربع', 4),
         (p_company, 'قطعة', 5)
  on conflict (company_id, name) do nothing;
end;
$$;
revoke execute on function private.seed_company(uuid) from public, anon, authenticated;

create function private.company_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_company(new.id);
  return null;
end;
$$;
revoke execute on function private.company_created() from public, anon, authenticated;
create trigger company_created after insert on public.companies
  for each row execute function private.company_created();

select private.seed_company(id) from public.companies;

-- the existing materials: kind -> category, unit -> purchase and usage unit (factor 1, so prices mean the same)
update public.materials m set
  category_id = (select c.id from public.item_categories c where c.company_id = m.company_id
                 and c.name = case m.kind when 'profile' then 'قطاع' when 'glass' then 'زجاج' else 'إكسسوار' end),
  purchase_unit_id = (select u.id from public.units u where u.company_id = m.company_id
                      and u.name = case m.unit when 'kg' then 'كيلو' when 'bar' then 'عود' when 'm' then 'متر'
                                               when 'm2' then 'متر مربع' else 'قطعة' end);
update public.materials set usage_unit_id = purchase_unit_id;

alter table public.materials
  alter column category_id set not null,
  alter column purchase_unit_id set not null,
  alter column usage_unit_id set not null,
  add constraint materials_category_fk foreign key (company_id, category_id)
    references public.item_categories (company_id, id),
  add constraint materials_purchase_unit_fk foreign key (company_id, purchase_unit_id)
    references public.units (company_id, id),
  add constraint materials_usage_unit_fk foreign key (company_id, usage_unit_id)
    references public.units (company_id, id);

-- quote lines now read the unit name from the units list (a quote line is priced per purchase unit)
create or replace view public.quote_line_list with (security_invoker = true) as
select l.id, l.quote_id, l.material_id, m.code, m.name, u.name as unit, l.quantity, l.list_price, l.price,
       l.price_reason, l.price_changed_at, p.full_name as price_changed_by_name, l.quantity * l.price as amount,
       l.created_at
from public.quote_lines l
join public.materials m on m.id = l.material_id
left join public.units u on u.id = m.purchase_unit_id
left join public.profiles p on p.id = l.price_changed_by;

drop view public.material_list;
drop index if exists public.materials_company_kind_idx;
alter table public.materials drop column kind, drop column unit;
create index materials_category_idx on public.materials (company_id, category_id);
create index materials_purchase_unit_idx on public.materials (company_id, purchase_unit_id);
create index materials_usage_unit_idx on public.materials (company_id, usage_unit_id);

-- once an item has a price, the unit that price is for is fixed
create or replace function private.lock_priced_material() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.purchase_unit_id is distinct from old.purchase_unit_id or new.company_id <> old.company_id)
     and exists (select 1 from public.material_prices p where p.material_id = old.id) then
    raise exception 'item has prices: purchase unit cannot change' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===== which items each system uses =====
create table public.system_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  system_id uuid not null,
  material_id uuid not null,
  note text,
  created_at timestamptz not null default now(),
  unique (system_id, material_id),
  foreign key (company_id, system_id) references public.profile_systems (company_id, id),
  foreign key (company_id, material_id) references public.materials (company_id, id)
);
create index system_items_material_idx on public.system_items (company_id, material_id);
create index system_items_system_idx on public.system_items (company_id, system_id);

-- ===== change log: written only by the database =====
create table public.change_log (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id),
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  -- {"column": [old, new], ...}: only the columns that changed
  changes jsonb not null,
  changed_by uuid references public.profiles (id),
  changed_at timestamptz not null default now()
);
create index change_log_row_idx on public.change_log (row_id, changed_at desc);
create index change_log_company_idx on public.change_log (company_id, changed_at desc);
create index change_log_changed_by_idx on public.change_log (changed_by);

create function private.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  r jsonb := case when tg_op = 'DELETE' then o else n end;
  d jsonb;
begin
  select coalesce(jsonb_object_agg(k, jsonb_build_array(o -> k, n -> k)), '{}'::jsonb) into d
  from (select jsonb_object_keys(o || n) as k) keys
  where k not in ('id', 'company_id', 'created_at') and (o -> k) is distinct from (n -> k);
  if tg_op = 'UPDATE' and d = '{}'::jsonb then
    return null;
  end if;
  insert into public.change_log (company_id, table_name, row_id, action, changes, changed_by)
  values ((r ->> 'company_id')::uuid, tg_table_name, (r ->> 'id')::uuid, lower(tg_op), d, auth.uid());
  return null;
end;
$$;
revoke execute on function private.log_change() from public, anon, authenticated;
create trigger log_change after insert or update or delete on public.material_families
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.item_categories
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.units
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.profile_systems
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.materials
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.system_items
  for each row execute function private.log_change();

-- ===== page right: "materials" becomes "systems" (systems, items and links) =====
alter table public.user_permissions drop constraint user_permissions_module_check;
update public.user_permissions set module = 'systems' where module = 'materials';
alter table public.user_permissions add constraint user_permissions_module_check
  check (module in ('customers', 'systems', 'quotes'));

-- ===== rules =====
alter table public.material_families enable row level security;
alter table public.item_categories enable row level security;
alter table public.units enable row level security;
alter table public.profile_systems enable row level security;
alter table public.system_items enable row level security;
alter table public.change_log enable row level security;

-- the lists: everyone in the factory reads them (quotes show unit names); admin and owner change them
create policy material_families_read on public.material_families for select to authenticated
  using (company_id = (select private.my_company()));
create policy material_families_write on public.material_families for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy item_categories_read on public.item_categories for select to authenticated
  using (company_id = (select private.my_company()));
create policy item_categories_write on public.item_categories for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy units_read on public.units for select to authenticated
  using (company_id = (select private.my_company()));
create policy units_write on public.units for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));

-- systems and items are stopped, never deleted: no delete rule
create policy profile_systems_read on public.profile_systems for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
create policy profile_systems_insert on public.profile_systems for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy profile_systems_update on public.profile_systems for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));

drop policy materials_read on public.materials;
drop policy materials_insert on public.materials;
drop policy materials_update on public.materials;
create policy materials_read on public.materials for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
create policy materials_insert on public.materials for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy materials_update on public.materials for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));

create policy system_items_read on public.system_items for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
create policy system_items_insert on public.system_items for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy system_items_update on public.system_items for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy system_items_delete on public.system_items for delete to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')));

-- prices: everyone with the systems page sees them; only the admin and the owner add them
drop policy material_prices_read on public.material_prices;
drop policy material_prices_insert on public.material_prices;
create policy material_prices_read on public.material_prices for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));
create policy material_prices_insert on public.material_prices for insert to authenticated
  with check (
    company_id = (select private.my_company())
    and (select private.is_staff())
    and exists (select 1 from public.materials m where m.id = material_id and m.company_id = (select private.my_company()))
  );

create policy change_log_read on public.change_log for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('systems')));

-- ===== lists for the screens =====
-- every item with its category, units, the price in force today and how many systems use it
create view public.material_list with (security_invoker = true) as
select m.id, m.code, m.name, m.category_id, c.name as category_name, c.sort as category_sort,
       m.purchase_unit_id, pu.name as purchase_unit, m.usage_unit_id, uu.name as usage_unit, m.conversion_factor,
       m.bar_length_mm, m.weight_kg_per_m, m.is_active, cp.price as current_price, cp.valid_from as price_from,
       (select count(*) from public.system_items si where si.material_id = m.id)::integer as system_count
from public.materials m
join public.item_categories c on c.id = m.category_id
join public.units pu on pu.id = m.purchase_unit_id
join public.units uu on uu.id = m.usage_unit_id
left join lateral (
  select p.price, p.valid_from
  from public.material_prices p
  where p.material_id = m.id and p.valid_from <= current_date
  order by p.valid_from desc, p.created_at desc
  limit 1
) cp on true;

-- every system with its family and how many items it uses
create view public.system_list with (security_invoker = true) as
select s.id, s.family_id, f.name as family_name, s.name, s.maker, s.notes, s.is_active,
       (select count(*) from public.system_items si where si.system_id = s.id)::integer as item_count
from public.profile_systems s
join public.material_families f on f.id = s.family_id;

-- each link between a system and an item, with both sides
create view public.system_item_list with (security_invoker = true) as
select si.id as link_id, si.system_id, s.name as system_name, s.family_id, si.note, ml.*
from public.system_items si
join public.profile_systems s on s.id = si.system_id
join public.material_list ml on ml.id = si.material_id;

-- the change log with who made each change
create view public.change_log_list with (security_invoker = true) as
select l.id, l.table_name, l.row_id, l.action, l.changes, l.changed_at, p.full_name as changed_by_name
from public.change_log l
left join public.profiles p on p.id = l.changed_by;

-- copies the item links of one system to another (links already there stay as they are); returns how many were added
create function public.copy_system_items(p_target uuid, p_source uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.system_items (company_id, system_id, material_id, note)
  select s.company_id, p_target, s.material_id, s.note
  from public.system_items s
  where s.system_id = p_source
  on conflict (system_id, material_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.copy_system_items(uuid, uuid) from public, anon;
grant execute on function public.copy_system_items(uuid, uuid) to authenticated;

commit;
