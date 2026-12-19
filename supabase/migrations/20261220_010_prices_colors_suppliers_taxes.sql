-- Phase 1b: colours, suppliers, taxes, company settings, and prices per colour and supplier.
--   * a price row may carry a colour and a supplier (both optional) and says whether it includes tax and which tax;
--   * an item marked "price varies by colour" is priced only with a colour that has its own price (no guessing);
--   * the supplier of a quote line comes from the company's own settings: a manual choice, then the factory's rules
--     in the order it set, then the general price (no supplier); if none applies, pricing stops with a clear message;
--   * taxes are a list the factory edits (VAT 14% to start); how prices are shown on a quote is a setting;
--   * a quote line keeps a full snapshot (item, colour, supplier, unit, price, tax basis, which price row, how the
--     supplier was chosen), and an issued quote keeps its tax lines and its display mode: later changes never touch it.
-- The existing prices stay as they are: general prices, without tax.
-- The whole file is one transaction.

begin;

-- ===== lists =====
create table public.colors (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  phone text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);
create table public.taxes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  rate numeric(6, 3) not null check (rate >= 0),
  sort integer not null default 0,
  is_active boolean not null default true,
  -- applied on every quote by itself
  auto_apply boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);

-- one row per company: the settings that decide how prices, suppliers and taxes behave
create table public.company_settings (
  company_id uuid primary key references public.companies (id),
  id uuid not null default gen_random_uuid() unique,
  taxes_enabled boolean not null default true,
  -- how a quote shows its prices: net_plus_tax (default), gross, net_only. Presentation only, tax is always stored.
  price_display text not null default 'net_plus_tax' check (price_display in ('net_plus_tax', 'gross', 'net_only')),
  -- named rules tried in this order when a quote line has no manual supplier: 'default', 'lowest', ...
  supplier_rules text[] not null default '{}',
  suggest_lowest boolean not null default false,
  allow_manual_supplier boolean not null default true,
  created_at timestamptz not null default now()
);

-- what a new factory starts with: VAT 14% (editable), settings with no supplier rules
create or replace function private.seed_company(p_company uuid) returns void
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
  insert into public.taxes (company_id, name, rate, sort)
  values (p_company, 'ضريبة القيمة المضافة', 14, 1)
  on conflict (company_id, name) do nothing;
  insert into public.company_settings (company_id) values (p_company) on conflict (company_id) do nothing;
end;
$$;
select private.seed_company(id) from public.companies;

-- ===== items and prices =====
alter table public.materials
  add column price_varies_by_color boolean not null default false,
  add column default_supplier_id uuid,
  add constraint materials_default_supplier_fk foreign key (company_id, default_supplier_id)
    references public.suppliers (company_id, id);
create index materials_default_supplier_idx on public.materials (company_id, default_supplier_id);

alter table public.material_prices
  add column color_id uuid,
  add column supplier_id uuid,
  add column includes_tax boolean not null default false,
  add column tax_id uuid,
  add constraint material_prices_color_fk foreign key (company_id, color_id) references public.colors (company_id, id),
  add constraint material_prices_supplier_fk foreign key (company_id, supplier_id)
    references public.suppliers (company_id, id),
  add constraint material_prices_tax_fk foreign key (company_id, tax_id) references public.taxes (company_id, id),
  add constraint material_prices_tax_needed check (not includes_tax or tax_id is not null);
create index material_prices_color_idx on public.material_prices (company_id, color_id);
create index material_prices_supplier_idx on public.material_prices (company_id, supplier_id);
create index material_prices_tax_idx on public.material_prices (company_id, tax_id);

-- an item priced by colour takes only coloured prices; any other item takes none
create function private.price_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_varies boolean;
begin
  select m.price_varies_by_color into v_varies from public.materials m where m.id = new.material_id;
  if v_varies and new.color_id is null then
    raise exception 'this item is priced by colour: choose a colour' using errcode = 'P0001';
  end if;
  if not v_varies and new.color_id is not null then
    raise exception 'this item is not priced by colour' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function private.price_guard() from public, anon, authenticated;
create trigger price_guard before insert on public.material_prices
  for each row execute function private.price_guard();

-- once an item has a price, its purchase unit and whether it is priced by colour are fixed
create or replace function private.lock_priced_material() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.purchase_unit_id is distinct from old.purchase_unit_id
      or new.price_varies_by_color is distinct from old.price_varies_by_color
      or new.company_id <> old.company_id)
     and exists (select 1 from public.material_prices p where p.material_id = old.id) then
    raise exception 'item has prices: purchase unit and colour pricing cannot change' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===== the price in force =====
-- the newest started price of an item for a colour, one per supplier (a stopped supplier is left out)
create function private.current_candidates(p_item uuid, p_color uuid)
returns table (c_id uuid, c_price numeric, c_supplier uuid, c_net numeric, c_includes_tax boolean, c_rate numeric)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.supplier_id) p.id, p.price, p.supplier_id,
         case when p.includes_tax then round(p.price / (1 + coalesce(t.rate, 0) / 100), 4) else p.price end,
         p.includes_tax, coalesce(t.rate, 0)
  from public.material_prices p
  left join public.taxes t on t.id = p.tax_id
  left join public.suppliers s on s.id = p.supplier_id
  where p.material_id = p_item and p.color_id is not distinct from p_color and p.valid_from <= current_date
    and p.company_id = (select private.my_company())
    and (p.supplier_id is null or s.is_active)
  order by p.supplier_id, p.valid_from desc, p.created_at desc;
$$;

-- Which price a quote line gets: manual supplier, then the company's rules in its order, then the general price.
create function private.resolve_price(p_item uuid, p_color uuid, p_supplier uuid)
returns table (rp_id uuid, rp_price numeric, rp_supplier uuid, rp_method text, rp_includes_tax boolean, rp_rate numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  it public.materials;
  st public.company_settings;
  v_color uuid;
  rule text;
  r record;
begin
  select * into it from public.materials where id = p_item;
  select * into st from public.company_settings where company_id = it.company_id;
  if it.price_varies_by_color then
    if p_color is null then
      raise exception 'choose a colour' using errcode = 'P0001';
    end if;
    v_color := p_color;
  end if;
  if p_supplier is not null then
    if not coalesce(st.allow_manual_supplier, true) then
      raise exception 'choosing the supplier by hand is not allowed' using errcode = 'P0001';
    end if;
    select * into r from private.current_candidates(p_item, v_color) c where c.c_supplier = p_supplier;
    if not found then
      raise exception 'supplier has no price' using errcode = 'P0001';
    end if;
    return query select r.c_id, r.c_price, r.c_supplier, 'manual', r.c_includes_tax, r.c_rate;
    return;
  end if;
  foreach rule in array coalesce(st.supplier_rules, '{}') loop
    if rule = 'default' then
      select * into r from private.current_candidates(p_item, v_color) c
      where c.c_supplier = it.default_supplier_id;
    elsif rule = 'lowest' then
      select * into r from private.current_candidates(p_item, v_color) c
      where c.c_supplier is not null
      order by c.c_net, (c.c_supplier is not distinct from it.default_supplier_id) desc, c.c_supplier
      limit 1;
    else
      continue;
    end if;
    if found then
      return query select r.c_id, r.c_price, r.c_supplier, rule, r.c_includes_tax, r.c_rate;
      return;
    end if;
  end loop;
  select * into r from private.current_candidates(p_item, v_color) c where c.c_supplier is null;
  if found then
    return query select r.c_id, r.c_price, r.c_supplier, 'general', r.c_includes_tax, r.c_rate;
    return;
  end if;
  if exists (select 1 from private.current_candidates(p_item, v_color)) then
    raise exception 'choose a supplier' using errcode = 'P0001';
  end if;
  if v_color is not null then
    raise exception 'colour has no price' using errcode = 'P0001';
  end if;
  raise exception 'material has no price' using errcode = 'P0001';
end;
$$;
revoke execute on function private.current_candidates(uuid, uuid), private.resolve_price(uuid, uuid, uuid)
  from public, anon, authenticated;
-- the item list asks it per colour, as the signed-in person (it only ever returns their own factory's prices)
grant execute on function private.current_candidates(uuid, uuid) to authenticated;

-- ===== quote lines: a full snapshot =====
alter table public.quote_lines
  add column color_id uuid,
  add column supplier_id uuid,
  add column item_code text,
  add column item_name text,
  add column unit_name text,
  add column color_name text,
  add column supplier_name text,
  add column price_row_id uuid references public.material_prices (id),
  add column supplier_method text check (supplier_method in ('manual', 'default', 'lowest', 'general')),
  add column price_includes_tax boolean not null default false,
  add column price_tax_rate numeric(6, 3) not null default 0,
  add column net_price numeric(14, 4),
  add constraint quote_lines_color_fk foreign key (company_id, color_id) references public.colors (company_id, id),
  add constraint quote_lines_supplier_fk foreign key (company_id, supplier_id)
    references public.suppliers (company_id, id);
create index quote_lines_price_row_idx on public.quote_lines (price_row_id);
create index quote_lines_color_idx on public.quote_lines (company_id, color_id);
create index quote_lines_supplier_idx on public.quote_lines (company_id, supplier_id);

alter table public.quote_lines disable trigger quote_line_before;
update public.quote_lines l set
  item_code = m.code, item_name = m.name, unit_name = u.name, net_price = l.price,
  supplier_method = 'general',
  price_row_id = (select p.id from public.material_prices p where p.material_id = l.material_id
                  order by p.valid_from desc, p.created_at desc limit 1)
from public.materials m, public.units u
where m.id = l.material_id and u.id = m.purchase_unit_id;
alter table public.quote_lines enable trigger quote_line_before;
alter table public.quote_lines
  alter column item_code set not null,
  alter column item_name set not null,
  alter column unit_name set not null,
  alter column net_price set not null;

-- how an issued quote showed its prices, and the tax lines it was issued with
alter table public.quotes add column price_display text check (price_display in ('net_plus_tax', 'gross', 'net_only'));
create table public.quote_taxes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  quote_id uuid not null references public.quotes (id),
  tax_id uuid,
  name text not null,
  rate numeric(6, 3) not null,
  base numeric(14, 2) not null,
  amount numeric(14, 2) not null,
  created_at timestamptz not null default now(),
  foreign key (company_id, tax_id) references public.taxes (company_id, id)
);
create index quote_taxes_quote_idx on public.quote_taxes (quote_id);
create index quote_taxes_tax_idx on public.quote_taxes (company_id, tax_id);

create or replace function private.quote_before() returns trigger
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
    new.price_display := null;
    return new;
  end if;
  if old.status = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if new.company_id <> old.company_id or new.number <> old.number or new.version <> old.version then
    raise exception 'quote number cannot change' using errcode = 'P0001';
  end if;
  new.pricing := old.pricing;
  new.price_display := null;
  if new.status = 'issued' then
    if not exists (select 1 from public.quote_lines l where l.quote_id = old.id) then
      raise exception 'quote has no lines' using errcode = 'P0001';
    end if;
    new.issued_at := now();
    new.issued_by := auth.uid();
    -- keep the tax lines and the display mode as they are today
    select s.price_display into new.price_display from public.company_settings s where s.company_id = old.company_id;
    insert into public.quote_taxes (company_id, quote_id, tax_id, name, rate, base, amount)
    select old.company_id, old.id, t.id, t.name, t.rate, n.net, round(n.net * t.rate / 100, 2)
    from public.taxes t
    join public.company_settings s on s.company_id = t.company_id and s.taxes_enabled,
    lateral (select coalesce(sum(l.quantity * l.net_price), 0) as net from public.quote_lines l where l.quote_id = old.id) n
    where t.company_id = old.company_id and t.is_active and t.auto_apply;
  end if;
  return new;
end;
$$;

create or replace function private.quote_line_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_quote uuid := coalesce(new.quote_id, old.quote_id);
  v_src record;
  v_res record;
begin
  if (select q.status from public.quotes q where q.id = v_quote) = 'issued' then
    raise exception 'quote is issued: make a new version' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' then
    if not coalesce((select m.is_active from public.materials m where m.id = new.material_id), false) then
      raise exception 'material is stopped' using errcode = 'P0001';
    end if;
    if new.source_line_id is not null then
      -- only a line of an issued earlier version of the same quote, for the same material
      select s.list_price, s.price, s.price_reason, s.price_changed_by, s.price_changed_at, s.item_code, s.item_name,
             s.unit_name, s.color_id, s.supplier_id, s.color_name, s.supplier_name, s.price_row_id, s.supplier_method,
             s.price_includes_tax, s.price_tax_rate, s.net_price, nq.pricing into v_src
      from public.quote_lines s
      join public.quotes sq on sq.id = s.quote_id
      join public.quotes nq on nq.id = new.quote_id
      where s.id = new.source_line_id and s.material_id = new.material_id and sq.status = 'issued'
        and sq.company_id = nq.company_id and sq.number = nq.number;
      if not found then
        raise exception 'source line is not from this quote' using errcode = 'P0001';
      end if;
      if v_src.pricing = 'kept' then
        -- the old line exactly as it was, snapshot included
        new.list_price := v_src.list_price;
        new.price := v_src.price;
        new.price_reason := v_src.price_reason;
        new.price_changed_by := v_src.price_changed_by;
        new.price_changed_at := v_src.price_changed_at;
        new.item_code := v_src.item_code;
        new.item_name := v_src.item_name;
        new.unit_name := v_src.unit_name;
        new.color_id := v_src.color_id;
        new.supplier_id := v_src.supplier_id;
        new.color_name := v_src.color_name;
        new.supplier_name := v_src.supplier_name;
        new.price_row_id := v_src.price_row_id;
        new.supplier_method := v_src.supplier_method;
        new.price_includes_tax := v_src.price_includes_tax;
        new.price_tax_rate := v_src.price_tax_rate;
        new.net_price := v_src.net_price;
        return new;
      end if;
      -- priced at today's list: nothing of the old price is carried over
      new.price := null;
    end if;
    select * into v_res from private.resolve_price(new.material_id, new.color_id, new.supplier_id);
    new.list_price := v_res.rp_price;
    new.price_row_id := v_res.rp_id;
    new.supplier_id := v_res.rp_supplier;
    new.supplier_method := v_res.rp_method;
    new.price_includes_tax := v_res.rp_includes_tax;
    new.price_tax_rate := v_res.rp_rate;
    if not (select m.price_varies_by_color from public.materials m where m.id = new.material_id) then
      new.color_id := null;
    end if;
    select m.code, m.name, u.name into new.item_code, new.item_name, new.unit_name
    from public.materials m join public.units u on u.id = m.purchase_unit_id where m.id = new.material_id;
    new.color_name := (select c.name from public.colors c where c.id = new.color_id);
    new.supplier_name := (select s.name from public.suppliers s where s.id = new.supplier_id);
    new.price := coalesce(new.price, new.list_price);
  else
    new.list_price := old.list_price;
    new.material_id := old.material_id;
    new.quote_id := old.quote_id;
    new.company_id := old.company_id;
    new.source_line_id := old.source_line_id;
    new.color_id := old.color_id;
    new.supplier_id := old.supplier_id;
    new.item_code := old.item_code;
    new.item_name := old.item_name;
    new.unit_name := old.unit_name;
    new.color_name := old.color_name;
    new.supplier_name := old.supplier_name;
    new.price_row_id := old.price_row_id;
    new.supplier_method := old.supplier_method;
    new.price_includes_tax := old.price_includes_tax;
    new.price_tax_rate := old.price_tax_rate;
    if new.price = old.price and new.price_reason is not distinct from old.price_reason then
      -- price and reason untouched (only the quantity changed): the record of the price stays as it was
      new.price_changed_by := old.price_changed_by;
      new.price_changed_at := old.price_changed_at;
      new.net_price := old.net_price;
      return new;
    end if;
  end if;
  if new.price = new.list_price then
    new.price_reason := null;
    new.price_changed_by := null;
    new.price_changed_at := null;
  else
    new.price_changed_by := auth.uid();
    new.price_changed_at := now();
  end if;
  new.net_price := case when new.price_includes_tax then round(new.price / (1 + new.price_tax_rate / 100), 4)
                        else new.price end;
  return new;
end;
$$;

-- a new version carries the colour, and the supplier only when it was chosen by hand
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
                             notes, pricing)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing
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

-- ===== change log and rules =====
create trigger log_change after insert or update or delete on public.colors
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.suppliers
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.taxes
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.company_settings
  for each row execute function private.log_change();

alter table public.colors enable row level security;
alter table public.suppliers enable row level security;
alter table public.taxes enable row level security;
alter table public.company_settings enable row level security;
alter table public.quote_taxes enable row level security;

-- lists and settings: everyone in the factory reads, admin and owner change
create policy colors_read on public.colors for select to authenticated
  using (company_id = (select private.my_company()));
create policy colors_write on public.colors for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy suppliers_read on public.suppliers for select to authenticated
  using (company_id = (select private.my_company()));
create policy suppliers_write on public.suppliers for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy taxes_read on public.taxes for select to authenticated
  using (company_id = (select private.my_company()));
create policy taxes_write on public.taxes for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy company_settings_read on public.company_settings for select to authenticated
  using (company_id = (select private.my_company()));
create policy company_settings_update on public.company_settings for update to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
-- the tax lines of an issued quote are written only by the database
create policy quote_taxes_read on public.quote_taxes for select to authenticated
  using (company_id = (select private.my_company()) and (select private.can_view('quotes')));

-- ===== lists for the screens =====
drop view public.system_item_list;
drop view public.material_list;
create view public.material_list with (security_invoker = true) as
select m.id, m.code, m.name, m.category_id, c.name as category_name, c.sort as category_sort,
       m.purchase_unit_id, pu.name as purchase_unit, m.usage_unit_id, uu.name as usage_unit, m.conversion_factor,
       m.bar_length_mm, m.weight_kg_per_m, m.is_active, cp.price as current_price, cp.valid_from as price_from,
       (select count(*) from public.system_items si where si.material_id = m.id)::integer as system_count,
       m.price_varies_by_color, m.default_supplier_id,
       -- colours in use that this item has no price for (priced by colour only)
       case when m.price_varies_by_color then
         (select count(*) from public.colors k where k.is_active and not exists (
            select 1 from private.current_candidates(m.id, k.id)))
       else 0 end::integer as missing_colors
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

create view public.system_item_list with (security_invoker = true) as
select si.id as link_id, si.system_id, s.name as system_name, s.family_id, si.note, ml.*
from public.system_items si
join public.profile_systems s on s.id = si.system_id
join public.material_list ml on ml.id = si.material_id;

-- the price in force for every item, colour and supplier
create view public.current_prices with (security_invoker = true) as
select distinct on (p.material_id, p.color_id, p.supplier_id)
       p.id as price_id, p.material_id, p.color_id, k.name as color_name, p.supplier_id, s.name as supplier_name,
       s.is_active as supplier_active, p.price, p.includes_tax, t.name as tax_name, coalesce(t.rate, 0) as tax_rate,
       case when p.includes_tax then round(p.price / (1 + coalesce(t.rate, 0) / 100), 4) else p.price end as net_price,
       p.valid_from, p.note
from public.material_prices p
left join public.colors k on k.id = p.color_id
left join public.suppliers s on s.id = p.supplier_id
left join public.taxes t on t.id = p.tax_id
where p.valid_from <= current_date
order by p.material_id, p.color_id, p.supplier_id, p.valid_from desc, p.created_at desc;

-- the tax lines of a quote: an issued quote's own, a draft's as they would be today
create view public.quote_tax_list with (security_invoker = true) as
select x.quote_id, x.name, x.rate, x.base, x.amount from public.quote_taxes x
union all
select q.id, t.name, t.rate, n.net, round(n.net * t.rate / 100, 2)
from public.quotes q
join public.company_settings s on s.company_id = q.company_id and s.taxes_enabled
join public.taxes t on t.company_id = q.company_id and t.is_active and t.auto_apply,
lateral (select coalesce(sum(l.quantity * l.net_price), 0) as net from public.quote_lines l where l.quote_id = q.id) n
where q.status = 'draft';

create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) as net_total,
       coalesce((select sum(x.amount) from public.quote_tax_list x where x.quote_id = q.id), 0) as tax_total,
       coalesce(q.price_display, (select s.price_display from public.company_settings s where s.company_id = q.company_id),
                'net_plus_tax') as price_display
from public.quotes q
join public.customers c on c.id = q.customer_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

-- the lines of a quote as they were when added (the snapshot), and whether the price list has moved since
create or replace view public.quote_line_list with (security_invoker = true) as
select l.id, l.quote_id, l.material_id, l.item_code as code, l.item_name as name, l.unit_name as unit, l.quantity,
       l.list_price, l.price, l.price_reason, l.price_changed_at, p.full_name as price_changed_by_name,
       l.quantity * l.price as amount, l.created_at,
       l.color_name, l.supplier_name, l.supplier_method, l.price_includes_tax, l.quantity * l.net_price as net_amount,
       coalesce((select np.id from public.material_prices np
                 where np.material_id = l.material_id and np.color_id is not distinct from l.color_id
                   and np.supplier_id is not distinct from l.supplier_id and np.valid_from <= current_date
                 order by np.valid_from desc, np.created_at desc limit 1) is distinct from l.price_row_id
               and (select q.status from public.quotes q where q.id = l.quote_id) = 'draft', false) as price_changed
from public.quote_lines l
left join public.profiles p on p.id = l.price_changed_by;

commit;
