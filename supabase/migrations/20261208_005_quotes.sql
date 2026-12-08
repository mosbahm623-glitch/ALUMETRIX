-- Quotes. No cutting rules: the person types the quantity of each material, the app multiplies it by the price and
-- adds up. The price of a line comes from the price list on the day the line is added (list_price, never changed).
-- A different price needs a reason and keeps who changed it and when. An issued quote is locked for good: a change
-- is a new version of the same quote number, with today's prices.

alter table public.user_permissions drop constraint user_permissions_module_check;
alter table public.user_permissions add constraint user_permissions_module_check
  check (module in ('customers', 'materials', 'quotes'));

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  -- one number per quote, shared by all its versions; given by the database
  number integer not null,
  version integer not null default 1 check (version > 0),
  customer_id uuid not null references public.customers (id),
  -- the window as written on the quote (for the customer to read; nothing is calculated from it)
  window_name text not null check (btrim(window_name) <> ''),
  width_cm numeric(8, 1) check (width_cm > 0),
  height_cm numeric(8, 1) check (height_cm > 0),
  window_count integer not null default 1 check (window_count > 0),
  notes text,
  status text not null default 'draft' check (status in ('draft', 'issued')),
  issued_at timestamptz,
  issued_by uuid references public.profiles (id),
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (company_id, number, version),
  check ((status = 'issued') = (issued_at is not null))
);
-- at most one draft per quote number: a new version starts only once the last one is issued
create unique index quotes_one_draft_idx on public.quotes (company_id, number) where status = 'draft';
create index quotes_customer_idx on public.quotes (customer_id);
create index quotes_created_by_idx on public.quotes (created_by);
create index quotes_issued_by_idx on public.quotes (issued_by);
alter table public.quotes enable row level security;

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  material_id uuid not null references public.materials (id),
  quantity numeric(12, 3) not null check (quantity > 0),
  -- the price list's price when the line was added: kept as it was, so the original stays next to any change
  list_price numeric(12, 2) not null check (list_price >= 0),
  price numeric(12, 2) not null check (price >= 0),
  price_reason text,
  price_changed_by uuid references public.profiles (id),
  price_changed_at timestamptz,
  created_at timestamptz not null default now(),
  check (price = list_price or btrim(coalesce(price_reason, '')) <> '')
);
create index quote_lines_quote_idx on public.quote_lines (quote_id);
create index quote_lines_material_idx on public.quote_lines (material_id);
create index quote_lines_company_idx on public.quote_lines (company_id);
create index quote_lines_changed_by_idx on public.quote_lines (price_changed_by);
alter table public.quote_lines enable row level security;

-- ===== quotes: number, issue, lock =====
create function private.quote_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.number is null then
      perform pg_advisory_xact_lock(hashtext('quote-number:' || new.company_id::text));
      select coalesce(max(q.number), 0) + 1 into new.number from public.quotes q where q.company_id = new.company_id;
    end if;
    new.status := 'draft';
    new.issued_at := null;
    new.issued_by := null;
    return new;
  end if;
  if old.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if new.company_id <> old.company_id or new.number <> old.number or new.version <> old.version then
    raise exception 'quote number cannot change' using errcode = 'P0001';
  end if;
  if new.status = 'issued' then
    if not exists (select 1 from public.quote_lines l where l.quote_id = old.id) then
      raise exception 'quote has no lines' using errcode = 'P0001';
    end if;
    new.issued_at := now();
    new.issued_by := auth.uid();
  end if;
  return new;
end;
$$;
revoke execute on function private.quote_before() from public, anon, authenticated;
create trigger quote_before before insert or update on public.quotes
  for each row execute function private.quote_before();

-- ===== lines: price from the list, change needs a reason, nothing moves once issued =====
create function private.quote_line_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
begin
  if (select q.status from public.quotes q where q.id = v_quote) = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' then
    select cp.price into new.list_price
    from public.material_prices cp
    where cp.material_id = new.material_id and cp.valid_from <= current_date
    order by cp.valid_from desc, cp.created_at desc
    limit 1;
    if new.list_price is null then
      raise exception 'material has no price' using errcode = 'P0001';
    end if;
    new.price := coalesce(new.price, new.list_price);
  else
    new.list_price := old.list_price;
    new.material_id := old.material_id;
    new.quote_id := old.quote_id;
    new.company_id := old.company_id;
  end if;
  if new.price = new.list_price then
    new.price_reason := null;
    new.price_changed_by := null;
    new.price_changed_at := null;
  elsif tg_op = 'INSERT' or new.price is distinct from old.price or new.price_reason is distinct from old.price_reason then
    new.price_changed_by := auth.uid();
    new.price_changed_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function private.quote_line_before() from public, anon, authenticated;
create trigger quote_line_before before insert or update or delete on public.quote_lines
  for each row execute function private.quote_line_before();

-- ===== rules =====
create policy quotes_read on public.quotes for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));
create policy quotes_insert on public.quotes for insert to authenticated
  with check (
    company_id = (select private.my_company())
    and (select private.can_edit('quotes'))
    and exists (select 1 from public.customers c where c.id = customer_id and c.company_id = (select private.my_company()))
  );
create policy quotes_update on public.quotes for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('quotes')))
  with check (
    company_id = (select private.my_company())
    and (select private.can_edit('quotes'))
    and exists (select 1 from public.customers c where c.id = customer_id and c.company_id = (select private.my_company()))
  );

create policy quote_lines_read on public.quote_lines for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));
create policy quote_lines_insert on public.quote_lines for insert to authenticated
  with check (
    company_id = (select private.my_company())
    and (select private.can_edit('quotes'))
    and exists (select 1 from public.quotes q where q.id = quote_id and q.company_id = (select private.my_company()))
    and exists (select 1 from public.materials m where m.id = material_id and m.company_id = (select private.my_company()))
  );
create policy quote_lines_update on public.quote_lines for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('quotes')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('quotes')));
create policy quote_lines_delete on public.quote_lines for delete to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('quotes')));

-- ===== lists for the screens =====
-- every quote with its customer and totals (total at the prices used, and at the list prices)
create view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines
from public.quotes q
join public.customers c on c.id = q.customer_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines
  from public.quote_lines l where l.quote_id = q.id
) t on true;

-- the lines of a quote with what the material is
create view public.quote_line_list with (security_invoker = true) as
select l.id, l.quote_id, l.material_id, m.code, m.name, m.unit, l.quantity, l.list_price, l.price, l.price_reason,
       l.price_changed_at, p.full_name as price_changed_by_name, l.quantity * l.price as amount, l.created_at
from public.quote_lines l
join public.materials m on m.id = l.material_id
left join public.profiles p on p.id = l.price_changed_by;

-- a new draft version of an issued quote: same number, today's list prices, changed prices kept with their reason
create function public.new_quote_version(p_quote uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.quotes;
  v_new uuid;
begin
  select * into v_old from public.quotes where id = p_quote;
  if v_old.id is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  insert into public.quotes (company_id, number, version, customer_id, window_name, width_cm, height_cm, window_count, notes)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes
  from public.quotes q where q.company_id = v_old.company_id and q.number = v_old.number
  returning id into v_new;
  insert into public.quote_lines (company_id, quote_id, material_id, quantity, price, price_reason)
  select l.company_id, v_new, l.material_id, l.quantity,
         case when l.price_reason is null then null else l.price end, l.price_reason
  from public.quote_lines l where l.quote_id = p_quote
  order by l.created_at;
  return v_new;
end;
$$;
revoke execute on function public.new_quote_version(uuid) from public, anon;
grant execute on function public.new_quote_version(uuid) to authenticated;
