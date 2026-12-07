-- Materials (aluminium profiles, glass, accessories) and their price history.
-- A price is never changed or deleted: a new price is a new row with the date it starts. Quotes issued earlier keep
-- the price of their own day.
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  kind text not null check (kind in ('profile', 'glass', 'accessory')),
  code text not null check (btrim(code) <> ''),
  name text not null check (btrim(name) <> ''),
  -- what one price is for: a kilo, a whole bar, a metre, a square metre or one piece
  unit text not null check (unit in ('kg', 'bar', 'm', 'm2', 'piece')),
  -- profiles only: the bar length the factory buys (the waste calculation lays the cut pieces on these bars)
  bar_length_mm integer check (bar_length_mm > 0),
  weight_kg_per_m numeric(10, 3) check (weight_kg_per_m > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, code),
  check (kind = 'profile' or (bar_length_mm is null and weight_kg_per_m is null)),
  check (kind <> 'profile' or bar_length_mm is not null),
  check (unit <> 'kg' or weight_kg_per_m is not null)
);
create index materials_company_kind_idx on public.materials (company_id, kind);
alter table public.materials enable row level security;

create table public.material_prices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  material_id uuid not null references public.materials (id),
  price numeric(12, 2) not null check (price >= 0),
  valid_from date not null default current_date,
  note text,
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index material_prices_material_idx on public.material_prices (material_id, valid_from desc, created_at desc);
create index material_prices_company_idx on public.material_prices (company_id);
create index material_prices_created_by_idx on public.material_prices (created_by);
alter table public.material_prices enable row level security;

-- once a material has a price, what that price means (its kind and unit) is fixed
create function private.lock_priced_material() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.kind is distinct from old.kind or new.unit is distinct from old.unit or new.company_id <> old.company_id)
     and exists (select 1 from public.material_prices p where p.material_id = old.id) then
    raise exception 'material has prices: kind and unit cannot change' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.lock_priced_material() from public, anon, authenticated;
create trigger lock_priced_material before update on public.materials
  for each row execute function private.lock_priced_material();

create policy materials_read on public.materials for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('materials')));
create policy materials_insert on public.materials for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('materials')));
create policy materials_update on public.materials for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('materials')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('materials')));

-- read and add only: no update or delete rule, so the history can't be rewritten
create policy material_prices_read on public.material_prices for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('materials')));
create policy material_prices_insert on public.material_prices for insert to authenticated
  with check (
    company_id = (select private.my_company())
    and (select private.can_edit('materials'))
    and exists (select 1 from public.materials m where m.id = material_id and m.company_id = (select private.my_company()))
  );

-- every material with the price in force today (the newest price whose start date has come)
create view public.material_list with (security_invoker = true) as
select m.id, m.kind, m.code, m.name, m.unit, m.bar_length_mm, m.weight_kg_per_m, m.is_active,
       cp.price as current_price, cp.valid_from as price_from
from public.materials m
left join lateral (
  select p.price, p.valid_from
  from public.material_prices p
  where p.material_id = m.id and p.valid_from <= current_date
  order by p.valid_from desc, p.created_at desc
  limit 1
) cp on true;
