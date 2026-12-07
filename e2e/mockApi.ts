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

const MATERIAL = {
  id: 'm1',
  kind: 'profile',
  code: 'S-100',
  name: 'حلق جرار',
  unit: 'kg',
  bar_length_mm: 6000,
  weight_kg_per_m: 1.2,
  is_active: true,
  current_price: 250,
  price_from: '2026-12-01',
}

const PRICES = [
  { id: 'p2', price: 250, valid_from: '2026-12-01', note: 'زيادة المورد', created_at: '2026-12-01T09:00:00Z' },
  { id: 'p1', price: 230, valid_from: '2026-11-01', note: null, created_at: '2026-11-01T09:00:00Z' },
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
    if (path.startsWith('/auth/v1/user')) return json(route, SESSION.user)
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
    if (path.endsWith('/material_list')) return json(route, [MATERIAL])
    if (path.endsWith('/material_prices')) return json(route, PRICES)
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
