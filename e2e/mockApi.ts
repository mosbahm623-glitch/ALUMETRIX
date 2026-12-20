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
  sash_count: 2,
  description: 'للصالات',
  min_width_cm: 100,
  max_width_cm: 300,
  min_height_cm: null,
  max_height_cm: null,
  features: [{ name: 'الزجاج', value: 'مزدوج' }],
  is_active: true,
  quote_count: 0,
}

const SETTINGS = {
  taxes_enabled: true,
  price_display: 'net_plus_tax',
  supplier_rules: ['default'],
  suggest_lowest: false,
  allow_manual_supplier: true,
  company_phone: '0222222222',
  company_address: 'القاهرة',
  tax_number: '123-456',
  quote_terms: 'الدفع 50% مقدم',
}

const LISTS: Record<string, { id: string; name: string; sort: number; is_active: boolean }[]> = {
  material_families: [{ id: 'f1', name: 'ألومنيوم', sort: 1, is_active: true }],
  colors: [{ id: 'k1', name: 'أبيض', sort: 1, is_active: true }],
  suppliers: [{ id: 'sp1', name: 'مورد أ', sort: 1, is_active: true }],
  product_types: [
    { id: 'pt1', name: 'شباك', sort: 1, is_active: true },
    { id: 'pt2', name: 'باب', sort: 2, is_active: true },
  ],
  opening_types: [{ id: 'ot1', name: 'سحاب', sort: 1, is_active: true }],
  component_types: [{ id: 'ct1', name: 'زجاج', sort: 1, is_active: true }],
  item_categories: [{ id: 'cat1', name: 'قطاع', sort: 1, is_active: true }],
  units: [
    { id: 'u1', name: 'عود', sort: 1, is_active: true },
    { id: 'u2', name: 'متر', sort: 2, is_active: true },
  ],
}

const PROPERTIES = [
  { id: 'cp1', component_type_id: 'ct1', name: 'السمك', kind: 'number', sort: 1, is_active: true },
  { id: 'cp2', component_type_id: 'ct1', name: 'التشطيب', kind: 'text', sort: 2, is_active: true },
]

const COMPONENT = {
  id: 'mc1',
  model_id: 'md1',
  component_type_id: 'ct1',
  component_type_name: 'زجاج',
  material_id: 'm1',
  material_code: 'S-100',
  material_name: 'حلق جرار',
  notes: null,
  values: [{ property_id: 'cp1', value: '6' }],
}

const PRICES = [
  { id: 'p2', price: 250, valid_from: '2026-12-01', note: 'زيادة المورد', created_at: '2026-12-01T09:00:00Z' },
  { id: 'p1', price: 230, valid_from: '2026-11-01', note: null, created_at: '2026-11-01T09:00:00Z' },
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

const LINES = [
  {
    id: 'l1',
    material_id: 'm1',
    code: 'S-100',
    name: 'حلق جرار',
    unit: 'm',
    color_name: null,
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
  rights: [{ module: 'customers', level: 'view' }],
}

type Options = {
  /** who is signed in: the admin (default), or an ordinary user with these page rights */
  user?: { module: string; level: 'view' | 'edit' }[]
  /** the admin gave a temporary password: the person must choose their own first */
  mustChange?: boolean
  /** the quote on show is issued (locked) */
  issued?: boolean
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

/** Fakes the whole database API. Returns every write the app sent so a test can check it. */
export async function mockApi(page: Page, options: Options = {}): Promise<Sent[]> {
  const sent: Sent[] = []
  const profile = {
    id: ME.id,
    full_name: 'محمود',
    role: options.user ? 'user' : 'admin',
    is_active: true,
    must_change_password: options.mustChange ?? false,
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
    if (path.endsWith('/material_list')) return json(route, [ITEM])
    if (path.endsWith('/model_list')) return json(route, [MODEL])
    if (path.endsWith('/system_list')) return json(route, [SYSTEM])
    if (path.endsWith('/system_item_list'))
      return json(route, [{ ...ITEM, link_id: 'l1', system_id: 's1', note: null }])
    if (path.endsWith('/component_properties')) return json(route, PROPERTIES)
    if (path.endsWith('/model_component_list')) return json(route, [COMPONENT])
    if (path.endsWith('/change_log_list')) return json(route, [])
    if (path.endsWith('/current_prices')) return json(route, [])
    if (path.endsWith('/quote_tax_list'))
      return json(route, [{ name: 'ضريبة القيمة المضافة', rate: 14, base: 1200, amount: 168 }])
    if (path.endsWith('/taxes'))
      return json(route, [
        { id: 't1', name: 'ضريبة القيمة المضافة', rate: 14, sort: 1, is_active: true, auto_apply: true },
      ])
    if (path.endsWith('/company_settings')) return json(route, single ? SETTINGS : [SETTINGS])
    const list = Object.keys(LISTS).find((k) => path.endsWith(`/${k}`))
    if (list) return json(route, LISTS[list])
    if (path.endsWith('/material_prices')) return json(route, PRICES)
    if (path.endsWith('/quote_list')) {
      const quote = options.issued ? { ...QUOTE, status: 'issued', issued_at: '2026-12-08T11:00:00Z' } : QUOTE
      return json(route, single ? quote : [quote])
    }
    if (path.endsWith('/quote_line_list')) return json(route, LINES)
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
