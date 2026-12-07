-- Managing the people of a factory: the admin (or owner) adds accounts, changes roles, stops accounts and gives
-- page rights. Accounts are made by the create-user function (it holds the service key); this file holds the rules.

-- a password the admin typed is temporary: the person must choose their own at first sign-in
alter table public.profiles add column must_change_password boolean not null default false;

-- Called only by the create-user function: lists the email for the caller's factory before the account is made.
-- An email that already belongs to another factory is refused.
create function public.allow_email(p_email text, p_company uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.allowed_emails (email, company_id, role) values (lower(btrim(p_email)), p_company, p_role)
  on conflict (email) do update set role = excluded.role
    where private.allowed_emails.company_id = excluded.company_id;
  if not exists (select 1 from private.allowed_emails where email = lower(btrim(p_email)) and company_id = p_company) then
    raise exception 'email belongs to another company' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.allow_email(text, uuid, text) from public, anon, authenticated;
grant execute on function public.allow_email(text, uuid, text) to service_role;

-- the person clears the flag after setting their own password
create function public.password_changed() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set must_change_password = false where id = (select auth.uid());
$$;
revoke execute on function public.password_changed() from public, anon;
grant execute on function public.password_changed() to authenticated;

-- ===== who may change an account =====
-- Admin and owner change the accounts of their own factory. Nobody changes their own role or stops themselves
-- (so a factory always keeps the admin who is acting), and an owner never touches an admin or makes one.
create function private.guard_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me text := private.my_role();
begin
  if (select auth.uid()) is null then
    return new; -- the service key (create-user function) or a database administrator
  end if;
  if new.id <> old.id or new.company_id <> old.company_id then
    raise exception 'account and company cannot change' using errcode = 'P0001';
  end if;
  if new.id = (select auth.uid()) and (new.role <> old.role or new.is_active <> old.is_active) then
    raise exception 'you cannot change your own role or stop yourself' using errcode = 'P0001';
  end if;
  if me = 'owner' and (old.role = 'admin' or new.role = 'admin') then
    raise exception 'only an admin manages admins' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_profile_change() from public, anon, authenticated;
create trigger guard_profile_change before update on public.profiles
  for each row execute function private.guard_profile_change();

create policy profiles_update_staff on public.profiles for update to authenticated
  using ((select private.is_staff()) and company_id = (select private.my_company()))
  with check ((select private.is_staff()) and company_id = (select private.my_company()));

-- page rights: admin and owner set them for people of their own factory
create policy user_permissions_write on public.user_permissions for all to authenticated
  using (
    (select private.is_staff())
    and exists (select 1 from public.profiles p where p.id = user_id and p.company_id = (select private.my_company()))
  )
  with check (
    (select private.is_staff())
    and exists (select 1 from public.profiles p where p.id = user_id and p.company_id = (select private.my_company()))
  );
