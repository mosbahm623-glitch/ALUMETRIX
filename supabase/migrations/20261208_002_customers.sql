-- Customers of each factory.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  phone text,
  address text,
  notes text,
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index customers_company_name_idx on public.customers (company_id, name);
create index customers_created_by_idx on public.customers (created_by);
alter table public.customers enable row level security;

create policy customers_read on public.customers for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('customers')));
create policy customers_insert on public.customers for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('customers')));
create policy customers_update on public.customers for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('customers')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('customers')));
