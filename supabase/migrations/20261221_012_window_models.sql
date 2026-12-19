-- Phase 2: window and door models.
--   * product types (window, door...) and opening methods (sliding, hinged, fixed...) are lists each factory edits;
--   * a model belongs to one profile system and records its type, opening method, number of sashes, description,
--     size limits (cm) and any properties the factory wants (a free list of name/value pairs);
--   * models are added, changed and deleted from the app; a model used by a quote cannot be deleted (stop it instead);
--   * a quote may point at a model. Nothing is calculated from it: prices, lines and old quotes are untouched.
-- The whole file is one transaction.

begin;

-- ===== lists =====
create table public.product_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);
create table public.opening_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  name text not null check (btrim(name) <> ''),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);

-- what a new factory starts with (the owner changes these from the settings page)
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
  insert into public.product_types (company_id, name, sort)
  values (p_company, 'شباك', 1), (p_company, 'باب', 2)
  on conflict (company_id, name) do nothing;
  insert into public.opening_types (company_id, name, sort)
  values (p_company, 'سحاب', 1), (p_company, 'مفصلي', 2), (p_company, 'ثابت', 3), (p_company, 'قلاب', 4)
  on conflict (company_id, name) do nothing;
end;
$$;
select private.seed_company(id) from public.companies;

-- ===== models =====
create table public.window_models (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default private.my_company() references public.companies (id),
  system_id uuid not null,
  product_type_id uuid not null,
  opening_type_id uuid not null,
  name text not null check (btrim(name) <> ''),
  sash_count integer not null default 1 check (sash_count > 0),
  description text,
  min_width_cm numeric(8, 1) check (min_width_cm > 0),
  max_width_cm numeric(8, 1) check (max_width_cm > 0),
  min_height_cm numeric(8, 1) check (min_height_cm > 0),
  max_height_cm numeric(8, 1) check (max_height_cm > 0),
  -- [{"name": "...", "value": "..."}, ...]: whatever properties the factory wants to record
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id),
  check (min_width_cm is null or max_width_cm is null or min_width_cm <= max_width_cm),
  check (min_height_cm is null or max_height_cm is null or min_height_cm <= max_height_cm),
  foreign key (company_id, system_id) references public.profile_systems (company_id, id),
  foreign key (company_id, product_type_id) references public.product_types (company_id, id),
  foreign key (company_id, opening_type_id) references public.opening_types (company_id, id)
);
create index window_models_system_idx on public.window_models (company_id, system_id);
create index window_models_type_idx on public.window_models (company_id, product_type_id);
create index window_models_opening_idx on public.window_models (company_id, opening_type_id);

-- a quote may name its model (no delete of a model that a quote uses)
alter table public.quotes add column model_id uuid;
alter table public.quotes add constraint quotes_model_fk foreign key (company_id, model_id)
  references public.window_models (company_id, id);
create index quotes_model_idx on public.quotes (company_id, model_id);

-- a new version keeps the model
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
                             notes, pricing, model_id)
  select v_old.company_id, v_old.number, max(q.version) + 1, v_old.customer_id, v_old.window_name, v_old.width_cm,
         v_old.height_cm, v_old.window_count, v_old.notes, p_pricing, v_old.model_id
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

-- quote list: same columns as before, then the model (added at the end)
create or replace view public.quote_list with (security_invoker = true) as
select q.id, q.number, q.version, q.customer_id, c.name as customer_name, q.window_name, q.width_cm, q.height_cm,
       q.window_count, q.notes, q.status, q.issued_at, q.created_at,
       coalesce(t.total, 0) as total, coalesce(t.list_total, 0) as list_total, coalesce(t.lines, 0) as lines,
       q.pricing,
       coalesce(t.net_total, 0) as net_total,
       coalesce((select sum(x.amount) from public.quote_tax_list x where x.quote_id = q.id), 0) as tax_total,
       coalesce(q.price_display, (select s.price_display from public.company_settings s where s.company_id = q.company_id),
                'net_plus_tax') as price_display,
       q.model_id, wm.name as model_name
from public.quotes q
join public.customers c on c.id = q.customer_id
left join public.window_models wm on wm.id = q.model_id
left join lateral (
  select sum(l.quantity * l.price) as total, sum(l.quantity * l.list_price) as list_total, count(*) as lines,
         sum(l.quantity * l.net_price) as net_total
  from public.quote_lines l where l.quote_id = q.id
) t on true;

-- every model with its system, type and opening method
create view public.model_list with (security_invoker = true) as
select m.id, m.system_id, s.name as system_name, s.family_id, f.name as family_name, m.product_type_id,
       pt.name as product_type_name, m.opening_type_id, ot.name as opening_type_name, m.name, m.sash_count,
       m.description, m.min_width_cm, m.max_width_cm, m.min_height_cm, m.max_height_cm, m.features, m.is_active,
       (select count(*) from public.quotes q where q.model_id = m.id)::integer as quote_count
from public.window_models m
join public.profile_systems s on s.id = m.system_id
join public.material_families f on f.id = s.family_id
join public.product_types pt on pt.id = m.product_type_id
join public.opening_types ot on ot.id = m.opening_type_id;

-- ===== change log and rules =====
create trigger log_change after insert or update or delete on public.product_types
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.opening_types
  for each row execute function private.log_change();
create trigger log_change after insert or update or delete on public.window_models
  for each row execute function private.log_change();

alter table public.product_types enable row level security;
alter table public.opening_types enable row level security;
alter table public.window_models enable row level security;

create policy product_types_read on public.product_types for select to authenticated
  using (company_id = (select private.my_company()));
create policy product_types_write on public.product_types for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));
create policy opening_types_read on public.opening_types for select to authenticated
  using (company_id = (select private.my_company()));
create policy opening_types_write on public.opening_types for all to authenticated
  using (company_id = (select private.my_company()) and (select private.is_staff()))
  with check (company_id = (select private.my_company()) and (select private.is_staff()));

-- models: whoever sees the systems page or the quotes page reads them; the systems page right changes them
create policy window_models_read on public.window_models for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));
create policy window_models_insert on public.window_models for insert to authenticated
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy window_models_update on public.window_models for update to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')))
  with check (company_id = (select private.my_company()) and (select private.can_edit('systems')));
create policy window_models_delete on public.window_models for delete to authenticated
  using (company_id = (select private.my_company()) and (select private.can_edit('systems')));

-- a person who only has the quotes page also reads the systems' names, to pick a model (items and prices stay hidden)
drop policy profile_systems_read on public.profile_systems;
create policy profile_systems_read on public.profile_systems for select to authenticated
  using (company_id = (select private.my_company())
         and ((select private.can_view('systems')) or (select private.can_view('quotes'))));

commit;
