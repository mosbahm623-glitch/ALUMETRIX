-- A link the factory sends to its customer to open an issued quote and download it as a PDF, with no account.
--   * only an ISSUED quote gets a link (it never changes after issuing, so neither does what the link shows);
--   * the link is a long random token, never the quote number; the database makes it, not the app;
--   * a quote has at most one live link: making a new one stops the old one; admin and owner make and stop links;
--   * the link ends after the number of days set in the company settings (empty = it does not end by itself);
--   * the public can do exactly one thing: ask for ONE quote by its token. They get the same figures the printed
--     sheet shows (company, customer, the work, totals, tax lines, notes, terms): no material, cost or margin.
--     No table is open to them and nothing can be listed.
-- Roll back: see the rollbacks folder. The whole file is one transaction.

begin;

alter table public.company_settings
  add column share_days integer check (share_days is null or share_days between 1 and 3650);

create table public.quote_shares (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  quote_id uuid not null references public.quotes (id),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index quote_shares_live_idx on public.quote_shares (quote_id) where revoked_at is null;
create index quote_shares_company_idx on public.quote_shares (company_id);
create index quote_shares_created_by_idx on public.quote_shares (created_by);

create or replace trigger stamp_created_by before insert or update on public.quote_shares
  for each row execute function private.stamp_created_by();

-- the token is a secret: only admin and owner read it, and nobody writes the table directly
alter table public.quote_shares enable row level security;
create policy quote_shares_read on public.quote_shares for select to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()));

-- ===== make a new link (the old live one stops) =====
create function public.create_quote_share(p_quote uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_quote public.quotes;
  v_days integer;
  v_token text;
begin
  if not coalesce((select private.is_staff()), false) then
    raise exception 'only admin or owner can share a quote' using errcode = '42501';
  end if;
  select * into v_quote from public.quotes where id = p_quote and company_id = (select private.my_company());
  if v_quote.id is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if v_quote.status <> 'issued' then
    raise exception 'only an issued quote can be shared' using errcode = 'P0001';
  end if;
  select s.share_days into v_days from public.company_settings s where s.company_id = v_quote.company_id;
  update public.quote_shares set revoked_at = now() where quote_id = p_quote and revoked_at is null;
  insert into public.quote_shares (company_id, quote_id, expires_at)
  values (v_quote.company_id, p_quote, case when v_days is null then null else now() + make_interval(days => v_days) end)
  returning token into v_token;
  return v_token;
end;
$$;

-- ===== stop the live link =====
create function public.revoke_quote_share(p_quote uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce((select private.is_staff()), false) then
    raise exception 'only admin or owner can stop a link' using errcode = '42501';
  end if;
  update public.quote_shares set revoked_at = now()
  where quote_id = p_quote and revoked_at is null and company_id = (select private.my_company());
end;
$$;

-- ===== what the customer opens: one quote by its token =====
-- status: ok | expired | missing (a stopped link and a wrong one look the same, so nothing is learned by guessing)
create function public.shared_quote(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_share public.quote_shares;
  v_quote record;
begin
  select * into v_share from public.quote_shares where token = p_token and revoked_at is null;
  if v_share.id is null then
    return jsonb_build_object('status', 'missing');
  end if;
  if v_share.expires_at is not null and v_share.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  select * into v_quote from public.quote_list where id = v_share.quote_id;
  return jsonb_build_object(
    'status', 'ok',
    'company', (select c.name from public.companies c where c.id = v_share.company_id),
    'info', (select jsonb_build_object('company_phone', s.company_phone, 'company_address', s.company_address,
                                       'tax_number', s.tax_number, 'quote_terms', s.quote_terms)
             from public.company_settings s where s.company_id = v_share.company_id),
    'customer', (select jsonb_build_object('name', c.name, 'phone', c.phone, 'address', c.address)
                 from public.customers c where c.id = v_quote.customer_id),
    'quote', jsonb_build_object(
      'number', v_quote.number, 'version', v_quote.version, 'customer_name', v_quote.customer_name,
      'window_name', v_quote.window_name, 'width_cm', v_quote.width_cm, 'height_cm', v_quote.height_cm,
      'window_count', v_quote.window_count, 'notes', v_quote.notes, 'status', v_quote.status,
      'issued_at', v_quote.issued_at, 'created_at', v_quote.created_at, 'net_total', v_quote.net_total,
      'tax_total', v_quote.tax_total, 'price_display', v_quote.price_display),
    'taxes', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'rate', x.rate, 'base', x.base,
                                                           'amount', x.amount) order by x.name)
                       from public.quote_tax_list x where x.quote_id = v_share.quote_id), '[]'::jsonb));
end;
$$;

revoke execute on function public.create_quote_share(uuid), public.revoke_quote_share(uuid), public.shared_quote(text)
  from public, anon, authenticated;
grant execute on function public.create_quote_share(uuid), public.revoke_quote_share(uuid) to authenticated;
grant execute on function public.shared_quote(text) to anon, authenticated;

commit;
