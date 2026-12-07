-- Factories (companies), accounts, roles and page permissions.
-- Every business row belongs to one company. The database itself keeps each company's rows away from the others:
-- the screens only hide, the rules below are what really stop a read or a write.
create schema if not exists private;
grant usage on schema private to authenticated;

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.companies enable row level security;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id),
  full_name text,
  -- admin: everything, and the only one who approves; owner: everything except approving; user: per-page rights
  role text not null default 'user' check (role in ('admin', 'owner', 'user')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index profiles_company_idx on public.profiles (company_id);
alter table public.profiles enable row level security;

create table public.user_permissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  module text not null check (module in ('customers', 'materials')),
  level text not null check (level in ('view', 'edit')),
  primary key (user_id, module)
);
alter table public.user_permissions enable row level security;

-- Sign-ups are closed. An account can only be made for an email on this list, and the list (never what the person
-- types at sign-up) decides the account's company and role. Rows are added by the platform manager.
create table private.allowed_emails (
  email text primary key check (email = lower(email)),
  company_id uuid not null references public.companies (id),
  role text not null default 'user' check (role in ('admin', 'owner', 'user')),
  added_at timestamptz not null default now()
);
alter table private.allowed_emails enable row level security;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  a private.allowed_emails;
begin
  select * into a from private.allowed_emails where email = lower(new.email);
  if not found then
    raise exception 'Sign-ups are closed' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, company_id, full_name, role)
  values (new.id, a.company_id, nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), a.role);
  return new;
end;
$$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ===== who is asking: used inside every rule =====
-- An account that was stopped, or whose company was stopped, has no company and no role, so it sees nothing.
create function private.my_company() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.company_id
  from public.profiles p join public.companies c on c.id = p.company_id
  where p.id = (select auth.uid()) and p.is_active and c.is_active;
$$;

create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role
  from public.profiles p join public.companies c on c.id = p.company_id
  where p.id = (select auth.uid()) and p.is_active and c.is_active;
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('admin', 'owner'), false);
$$;

create function private.can_view(p_module text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff()
    or (private.my_role() = 'user'
        and exists (select 1 from public.user_permissions u where u.user_id = (select auth.uid()) and u.module = p_module));
$$;

create function private.can_edit(p_module text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff()
    or (private.my_role() = 'user'
        and exists (select 1 from public.user_permissions u
                    where u.user_id = (select auth.uid()) and u.module = p_module and u.level = 'edit'));
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.my_company(), private.my_role(), private.is_staff(), private.can_view(text),
  private.can_edit(text) to authenticated;

-- ===== rules =====
create policy companies_read on public.companies for select to authenticated
  using (id = (select private.my_company()));

create policy profiles_read on public.profiles for select to authenticated
  using (company_id = (select private.my_company()));

create policy user_permissions_read on public.user_permissions for select to authenticated
  using (
    user_id = (select auth.uid())
    or ((select private.is_staff())
        and exists (select 1 from public.profiles p where p.id = user_id and p.company_id = (select private.my_company())))
  );
