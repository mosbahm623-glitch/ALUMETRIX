import type { Page, Route } from '@playwright/test'

const ME = { id: '11111111-1111-4111-8111-111111111111', email: 'admin@test.local' }

const SESSION = {
  access_token: 'e2e.access.token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'e2e-refresh',
  user: {
    id: ME.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: ME.email,
    app_metadata: {},
    user_metadata: {},
  },
}

const CUSTOMERS = [
  { id: 'c1', name: 'أحمد سمير', phone: '01001234567', address: 'التجمع', notes: null },
  { id: 'c2', name: 'شركة النور', phone: null, address: null, notes: null },
]

const ITEM = {
  id: 'm1',
  code: 'S-100',
  name: 'حلق جرار',
  category_id: 'cat1',
  category_name: 'قطاع',
  category_sort: 1,
  purchase_unit_id: 'u1',
  purchase_unit: 'عود',
  usage_unit_id: 'u2',
  usage_unit: 'متر',
  conversion_factor: 6,
  bar_length_mm: 6000,
  weight_kg_per_m: 1.2,
  is_active: true,
  current_price: 250,
  price_from: '2026-12-01',
  price_color: 'أبيض',
  price_is_base: true,
  system_count: 2,
  price_varies_by_color: false,
  default_supplier_id: null,
  missing_colors: 0,
}

const SYSTEM = {
  id: 's1',
  family_id: 'f1',
  family_name: 'ألومنيوم',
  name: 'جرار 100',
  maker: 'الشركة',
  notes: null,
  is_active: true,
  item_count: 1,
}

const MODEL = {
  id: 'md1',
  system_id: 's1',
  system_name: 'جرار 100',
  family_id: 'f1',
  family_name: 'ألومنيوم',
  product_type_id: 'pt1',
  product_type_name: 'شباك',
  opening_type_id: 'ot1',
  opening_type_name: 'سحاب',
  name: 'جرار ضلفتين',
  description: 'للصالات',
  is_active: true,
  quote_count: 0,
}

const SETTINGS = {
  taxes_enabled: true,
  price_display: 'net_plus_tax',
  supplier_rules: ['default'],
  suggest_lowest: false,
  allow_manual_supplier: true,
  base_color_id: 'k1',
  waste_percent: 5,
  company_phone: '0222222222',
  company_address: 'القاهرة',
  tax_number: '123-456',
  quote_terms: 'الدفع 50% مقدم',
}

const LISTS: Record<
  string,
  { id: string; name: string; sort: number; is_active: boolean; code_prefix?: string; has_bar?: boolean }[]
> = {
  material_families: [{ id: 'f1', name: 'ألومنيوم', sort: 1, is_active: true }],
  colors: [
    { id: 'k1', name: 'أبيض', sort: 1, is_active: true },
    { id: 'k2', name: 'أسود', sort: 2, is_active: true },
  ],
  suppliers: [{ id: 'sp1', name: 'مورد أ', sort: 1, is_active: true }],
  product_types: [
    { id: 'pt1', name: 'شباك', sort: 1, is_active: true },
    { id: 'pt2', name: 'باب', sort: 2, is_active: true },
  ],
  opening_types: [{ id: 'ot1', name: 'سحاب', sort: 1, is_active: true }],
  component_types: [{ id: 'ct1', name: 'زجاج', sort: 1, is_active: true }],
  item_categories: [
    { id: 'cat1', name: 'قطاع', sort: 1, is_active: true, code_prefix: 'P', has_bar: true },
    { id: 'cat2', name: 'زجاج', sort: 2, is_active: true, code_prefix: 'G', has_bar: false },
  ],
  units: [
    { id: 'u1', name: 'عود', sort: 1, is_active: true },
    { id: 'u2', name: 'متر', sort: 2, is_active: true },
  ],
}

const variable = (id: string, scope: string, name: string, patch: object = {}) => ({
  id,
  scope,
  component_type_id: scope === 'component' ? 'ct1' : null,
  name,
  code: id,
  kind: 'number',
  unit_id: null,
  source: 'fixed',
  size_role: null,
  product_type_id: null,
  opening_type_id: null,
  is_required: false,
  sort: 1,
  is_active: true,
  ...patch,
})
const VARIABLES = [
  variable('sash_count', 'model', 'عدد الضلف'),
  variable('width', 'model', 'العرض', { source: 'input', size_role: 'width', unit_id: 'u2', sort: 2 }),
  variable('handles', 'model', 'المقابض', { source: 'input', sort: 3 }),
  variable('lock_points', 'model', 'نقط القفل', { product_type_id: 'pt2', sort: 4 }),
  variable('glass_kind', 'model', 'نوع الزجاج', { kind: 'choice', sort: 5 }),
  variable('pane', 'model', 'الزجاج', { kind: 'choice', source: 'input', sort: 6 }),
  variable('thickness', 'component', 'السمك'),
  variable('finish', 'component', 'التشطيب', { kind: 'text', sort: 2 }),
]
const OPTIONS = [
  { id: 'op1', variable_id: 'glass_kind', name: 'مزدوج', sort: 1, is_active: true },
  { id: 'one', variable_id: 'pane', name: 'سنجل', sort: 1, is_active: true },
  { id: 'two', variable_id: 'pane', name: 'دبل', sort: 2, is_active: true },
]
const MODEL_VARIABLES = [
  { model_id: 'md1', variable_id: 'sash_count', value: '2', min_value: null, max_value: null },
  { model_id: 'md1', variable_id: 'width', value: null, min_value: 100, max_value: 300 },
  { model_id: 'md1', variable_id: 'handles', value: null, min_value: 1, max_value: 4 },
]

const COMPONENT = {
  id: 'mc1',
  model_id: 'md1',
  component_type_id: 'ct1',
  component_type_name: 'زجاج',
  material_id: 'm1',
  material_code: 'S-100',
  material_name: 'حلق جرار',
  code: 'glass1',
  notes: null,
  quantity: null,
  only_option_id: null,
  values: [{ variable_id: 'thickness', value: '6' }],
}

const PRICES = [
  { id: 'p2', price: 250, valid_from: '2026-12-01', note: 'زيادة المورد', created_at: '2026-12-01T09:00:00Z' },
  { id: 'p1', price: 230, valid_from: '2026-11-01', note: null, created_at: '2026-11-01T09:00:00Z' },
]

const CURRENT_PRICES = [
  {
    price_id: 'p2',
    color_id: null,
    color_name: null,
    supplier_id: null,
    supplier_name: null,
    supplier_active: null,
    price: 250,
    includes_tax: false,
    tax_name: null,
    tax_rate: 0,
    net_price: 250,
    valid_from: '2026-12-01',
    note: 'زيادة المورد',
  },
]

const QUOTE = {
  id: 'q1',
  number: 7,
  version: 1,
  customer_id: 'c1',
  customer_name: 'أحمد سمير',
  window_name: 'شباك جرار ضلفتين',
  width_cm: 150,
  height_cm: 120,
  window_count: 1,
  sash_count: null,
  issued_details: null as object | null,
  notes: null,
  status: 'draft',
  issued_at: null,
  created_at: '2026-12-08T10:00:00Z',
  total: 1200,
  list_total: 1250,
  lines: 1,
  net_total: 1200,
  tax_total: 168,
  price_display: 'net_plus_tax',
}

/** What the quote was issued with; the customer list and the settings have changed since. */
const ISSUED_DETAILS = {
  company: 'مصنع يوم الاعتماد',
  info: { company_phone: '0211111111', company_address: null, tax_number: null, quote_terms: 'شروط يوم الاعتماد' },
  customer: { name: 'أحمد سمير', phone: '0100', address: null },
}

const SNAPSHOT = {
  captured_at: '2026-12-08T10:00:00Z',
  model: {
    id: 'md1',
    name: 'جرار ضلفتين',
    description: null,
    system: { id: 's1', name: 'جرار 100', family: 'ألومنيوم' },
    product_type: { id: 'pt1', name: 'شباك' },
    opening_type: { id: 'ot1', name: 'سحاب' },
  },
  variables: [
    {
      variable_id: 'sash_count',
      code: 'sash_count',
      name: 'عدد الضلف',
      kind: 'number',
      unit: null,
      source: 'fixed',
      size_role: null,
      required: false,
      value: '2',
      min: null,
      max: null,
    },
    {
      variable_id: 'width',
      code: 'width',
      name: 'العرض',
      kind: 'number',
      unit: 'متر',
      source: 'input',
      size_role: 'width',
      required: false,
      value: null,
      min: 100,
      max: 300,
    },
    {
      variable_id: 'handles',
      code: 'handles',
      name: 'المقابض',
      kind: 'number',
      unit: null,
      source: 'input',
      size_role: null,
      required: false,
      value: null,
      min: 1,
      max: 4,
    },
  ],
  components: [],
}

/** The same model with quantities on its components: two items (a profile priced by colour, glass) and one with no item. */
const component = (id: string, name: string, quantity: string | null, item = true) => ({
  id,
  code: null,
  notes: null,
  quantity,
  type: { id, name },
  item: item ? { id, code: id, name: `صنف ${name}` } : null,
  values: [],
})
const FILL_COMPONENTS = [
  component('mP', 'قطاع', 'المحيط'),
  component('mG', 'زجاج', 'العرض × الارتفاع'),
  component('mX', 'شبك', '1', false),
  component('mH', 'مقبض', 'handles × sash_count'),
]
/** The model with a choice made on the quote: glass for single, other glass for double, and a common profile. */
const CHOICE_SNAPSHOT = {
  ...SNAPSHOT,
  variables: [
    {
      ...SNAPSHOT.variables[2],
      variable_id: 'pane',
      code: 'pane',
      name: 'الزجاج',
      kind: 'choice',
      min: null,
      max: null,
      options: [
        { id: 'one', name: 'سنجل' },
        { id: 'two', name: 'دبل' },
      ],
    },
  ],
  components: [
    component('mP', 'قطاع', 'المحيط'),
    { ...component('mG', 'زجاج سنجل', 'المساحة'), only: { variable_id: 'pane', option_id: 'one' } },
    { ...component('m1', 'زجاج دبل', 'المساحة × 2'), only: { variable_id: 'pane', option_id: 'two' } },
  ],
}
const itemPrice = (material_id: string, net_price: number, profile: boolean) => ({
  material_id,
  unit: profile ? 'متر' : 'متر مربع',
  conversion_factor: 1,
  has_bar: profile,
  needs_color: profile,
  net_price,
  problem: null,
})

const LINES = [
  {
    id: 'l1',
    material_id: 'm1',
    code: 'S-100',
    name: 'حلق جرار',
    unit: 'm',
    color_id: null,
    color_name: null,
    component_id: null as string | null,
    out_of_date: false,
    supplier_name: null,
    supplier_method: 'general',
    price_includes_tax: false,
    price_changed: false,
    net_amount: 1200,
    quantity: 5,
    list_price: 250,
    price: 240,
    price_reason: 'خصم كمية',
    price_changed_at: '2026-12-08T10:05:00Z',
    price_changed_by_name: 'محمود',
    amount: 1200,
  },
]

export type Sent = { method: string; path: string; body: unknown }

const SAID = {
  id: '44444444-4444-4444-8444-444444444441',
  full_name: 'سعيد',
  role: 'user',
  is_active: true,
  sees_prices: true,
  rights: [{ module: 'customers', level: 'view' }],
}

type Options = {
  /** who is signed in: the admin (default), or an ordinary user with these page rights */
  user?: { module: string; level: 'view' | 'edit' }[]
  /** the signed-in user sees the materials without prices */
  noPrices?: boolean
  /** the admin gave a temporary password: the person must choose their own first */
  mustChange?: boolean
  /** the quote on show is issued (locked) */
  issued?: boolean
  /** the quote names a model and holds its frozen copy */
  model?: boolean
  /** the quote is for this many identical windows (default 1) */
  windows?: number
  /** the quote's customer link: none yet (default), open now, or its days are over */
  share?: 'live' | 'ended'
  /** what the customer's link answers: the quote (default), a stopped or wrong link, or an ended one */
  shared?: 'missing' | 'expired'
  /** the library item has a long code and name (as real ones do) */
  longItem?: boolean
  /** the quote's model has a choice made on the quote, and this one is picked (null: none yet) */
  pane?: 'one' | 'two' | null
  /** the quote's line came from the model, worked out for another size */
  oldLine?: boolean
  /** the quote's model has quantities on its components */
  fill?: boolean
  /** the quote has no width and height yet */
  noSize?: boolean
  /** the library item still waits for its conversion factor */
  noFactor?: boolean
  /** saving a new item is refused */
  saveItemFails?: boolean
  /** the manage-user function refuses with this code */
  manageError?: string
}

const SHARED = {
  status: 'ok',
  company: 'مصنع التجربة',
  info: {
    company_phone: '0222222222',
    company_address: 'القاهرة',
    tax_number: '123-456',
    quote_terms: 'الدفع 50% مقدم',
  },
  customer: { name: 'أحمد سمير', phone: '01001234567', address: 'التجمع' },
  quote: {
    number: 7,
    version: 1,
    customer_name: 'أحمد سمير',
    window_name: 'شباك جرار ضلفتين',
    width_cm: 150,
    height_cm: 120,
    window_count: 1,
    notes: null,
    status: 'issued',
    issued_at: '2026-12-08T11:00:00Z',
    created_at: '2026-12-08T10:00:00Z',
    net_total: 1200,
    tax_total: 168,
    price_display: 'net_plus_tax',
  },
  taxes: [{ name: 'ضريبة القيمة المضافة', rate: 14, base: 1200, amount: 168 }],
  shape: { product: 'شباك', opening: 'سحاب', sashes: '2' },
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

/** Fakes the whole database API. Returns every write the app sent so a test can check it. */
export async function mockApi(page: Page, options: Options = {}): Promise<Sent[]> {
  const sent: Sent[] = []
  // the items saved during the test: the list shows them after it is asked again
  const added: object[] = []
  const profile = {
    id: ME.id,
    full_name: 'محمود',
    role: options.user ? 'user' : 'admin',
    is_active: true,
    must_change_password: options.mustChange ?? false,
    sees_prices: !options.noPrices,
    companies: { name: 'مصنع التجربة' },
  }
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    if (path.startsWith('/auth/v1/token')) return json(route, SESSION)
    if (path.startsWith('/auth/v1/user')) {
      if (method === 'PUT') sent.push({ method, path, body: req.postDataJSON() })
      return json(route, SESSION.user)
    }
    if (path.startsWith('/auth/v1/')) return json(route, {})
    if (path.endsWith('/rpc/shared_quote')) return json(route, options.shared ? { status: options.shared } : SHARED)
    if (path.endsWith('/functions/v1/manage-user') && options.manageError) {
      sent.push({ method, path, body: req.postDataJSON() })
      return json(route, { error: options.manageError }, 409)
    }
    if (path.endsWith('/rpc/quote_parts')) {
      const { id, code, name, unit, color_name, quantity } = LINES[0]
      return json(route, [{ id, code, name, unit, color_name, quantity }])
    }
    if (path.endsWith('/rpc/price_items'))
      return json(route, [
        itemPrice('mP', 235, true),
        itemPrice('mG', 320, false),
        itemPrice('mH', 10, false),
        itemPrice('m1', 500, false),
      ])
    if (path.endsWith('/rpc/create_item')) {
      const body = req.postDataJSON() as { p_item: { name: string } }
      sent.push({ method, path, body })
      if (options.saveItemFails) return json(route, { message: 'refused' }, 400)
      added.push({ ...ITEM, id: 'new', code: 'P002', name: body.p_item.name })
      return json(route, 'P002')
    }
    if (method !== 'GET' && method !== 'HEAD') {
      const body: unknown = req.postData() ? req.postDataJSON() : null
      sent.push({ method, path, body })
      const row = { id: '33333333-3333-4333-8333-333333333333', ...(Array.isArray(body) ? body[0] : (body as object)) }
      return json(route, single ? row : [row], method === 'POST' ? 201 : 200)
    }
    if (path.endsWith('/profiles')) {
      // the signed-in person's own record, or (users page) everybody with their rights
      if (url.search.includes('id=eq.')) return json(route, single ? profile : [profile])
      return json(route, [{ ...profile, rights: [] }, SAID])
    }
    if (path.endsWith('/user_permissions')) return json(route, options.user ?? [])
    if (path.endsWith('/customers')) return json(route, CUSTOMERS)
    if (path.endsWith('/material_list'))
      return json(route, [
        options.longItem
          ? { ...ITEM, code: 'ALU-SLIDING-FRAME-120-LONG', name: 'حلق جرار ألوميتال سحاب ثقيل مقاس كبير جدا' }
          : options.noFactor
            ? { ...ITEM, conversion_factor: null }
            : ITEM,
        ...added,
      ])
    if (path.endsWith('/model_list')) return json(route, [MODEL])
    if (path.endsWith('/system_list')) return json(route, [SYSTEM])
    if (path.endsWith('/system_item_list'))
      return json(route, [{ ...ITEM, link_id: 'l1', system_id: 's1', note: null }])
    if (path.endsWith('/variable_definitions')) return json(route, VARIABLES)
    if (path.endsWith('/variable_options')) return json(route, OPTIONS)
    if (path.endsWith('/model_variables')) return json(route, MODEL_VARIABLES)
    if (path.endsWith('/model_component_list')) return json(route, [COMPONENT])
    if (path.endsWith('/change_log_list')) return json(route, [])
    if (path.endsWith('/current_prices')) return json(route, CURRENT_PRICES)
    if (path.endsWith('/quote_tax_list'))
      return json(route, [{ name: 'ضريبة القيمة المضافة', rate: 14, base: 1200, amount: 168 }])
    if (path.endsWith('/taxes'))
      return json(route, [
        { id: 't1', name: 'ضريبة القيمة المضافة', rate: 14, sort: 1, is_active: true, auto_apply: true },
      ])
    if (path.endsWith('/quote_shares')) {
      if (!options.share) return json(route, single ? null : [])
      const share = {
        token: 'e2etoken',
        created_at: '2026-12-10T09:00:00Z',
        expires_at: options.share === 'ended' ? '2026-12-20T09:00:00Z' : '2030-01-31T09:00:00Z',
      }
      return json(route, single ? share : [share])
    }
    if (path.endsWith('/company_settings')) return json(route, single ? SETTINGS : [SETTINGS])
    const list = Object.keys(LISTS).find((k) => path.endsWith(`/${k}`))
    if (list) return json(route, LISTS[list])
    if (path.endsWith('/material_prices')) return json(route, PRICES)
    if (path.endsWith('/quote_list')) {
      const base = options.model
        ? {
            ...QUOTE,
            model_id: 'md1',
            model_name: 'جرار ضلفتين',
            model_snapshot:
              options.pane !== undefined
                ? CHOICE_SNAPSHOT
                : options.fill
                  ? { ...SNAPSHOT, components: FILL_COMPONENTS }
                  : SNAPSHOT,
          }
        : { ...QUOTE, model_id: null, model_name: null, model_snapshot: null }
      const counted = {
        ...base,
        window_count: options.windows ?? 1,
        ...(options.noSize && { width_cm: null, height_cm: null }),
      }
      const quote = options.issued
        ? { ...counted, status: 'issued', issued_at: '2026-12-08T11:00:00Z', issued_details: ISSUED_DETAILS }
        : counted
      return json(route, single ? quote : [quote])
    }
    if (path.endsWith('/quote_input_values') && options.pane)
      return json(route, [{ variable_id: 'pane', value: options.pane }])
    // the database gives no lines to someone who doesn't see prices
    if (path.endsWith('/quote_line_list') && options.noPrices) return json(route, [])
    if (path.endsWith('/quote_line_list'))
      return json(route, options.oldLine ? [{ ...LINES[0], component_id: 'mP', out_of_date: true }] : LINES)
    return json(route, single ? null : [])
  })
  return sent
}

/** Signs in through the real sign-in form. */
export async function signIn(page: Page, to = '') {
  await page.goto(`./#/${to}`)
  await page.getByPlaceholder('name@company.com').fill(ME.email)
  await page.locator('input[type="password"]').fill('password123')
  await page.getByRole('button', { name: 'دخول' }).click()
  await page.getByRole('button', { name: 'تسجيل الخروج' }).waitFor()
}
