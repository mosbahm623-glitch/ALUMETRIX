import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('starts a quote for a customer and opens it', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes')
  await expect(page.getByRole('link', { name: 'عرض 7' })).toBeVisible()
  await page.getByRole('button', { name: 'عرض جديد' }).click()
  await page.getByLabel('العميل').selectOption({ label: 'أحمد سمير' })
  await page.getByLabel('اسم الشباك').fill('شباك المطبخ')
  await page.getByLabel('العرض (سم)').fill('150')
  await page.getByLabel('الارتفاع (سم)').fill('120')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page).toHaveURL(/#\/quotes\/33333333/)
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/quotes',
      body: {
        customer_id: 'c1',
        window_name: 'شباك المطبخ',
        width_cm: 150,
        height_cm: 120,
        window_count: 1,
        notes: null,
        model_id: null,
      },
    })
})

test('adds a material with a typed quantity and shows the changed price next to the list price', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('heading', { name: 'عرض 7' })).toBeVisible()
  await expect(page.getByText('خصم كمية')).toBeVisible()
  await expect(page.getByText('بأسعار القايمة: 1,250')).toBeVisible()
  await page.getByLabel('الصنف').selectOption({ index: 1 })
  await page.getByLabel(/الكمية/).fill('5.4')
  await page.getByRole('button', { name: 'إضافة' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toEqual({
    method: 'POST',
    path: '/rest/v1/quote_lines',
    body: { quote_id: 'q1', material_id: 'm1', quantity: 5.4, color_id: null, supplier_id: null },
  })
})

test('a different price needs a reason', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'تعديل', exact: true }).click()
  await page.getByLabel('السعر', { exact: true }).fill('230')
  await page.getByLabel('سبب تغيير السعر').fill('')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent).toEqual([])
  await page.getByLabel('سبب تغيير السعر').fill('عميل قديم')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toEqual([
      {
        method: 'PATCH',
        path: '/rest/v1/quote_lines',
        body: { quantity: 5, price: 230, price_reason: 'عميل قديم' },
      },
    ])
})

test('issues a quote after asking once', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'اعتماد العرض' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'اعتماد' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect.poll(() => sent).toEqual([{ method: 'PATCH', path: '/rest/v1/quotes', body: { status: 'issued' } }])
})

test('an issued quote is locked and offers a new version', async ({ page }) => {
  const sent = await mockApi(page, { issued: true })
  await signIn(page, 'quotes/q1')
  await expect(page.getByText('العرض ده معتمد ومقفول')).toBeVisible()
  await expect(page.getByRole('button', { name: 'إضافة' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'تعديل', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'نسخة جديدة للتعديل' }).click()
  const dialog = page.getByRole('dialog')
  // today's prices are picked unless the person chooses the old version's prices
  await expect(dialog.getByRole('radio', { name: /بأسعار النهارده/ })).toBeChecked()
  await expect.poll(() => sent).toHaveLength(0)
  await dialog.getByRole('radio', { name: /بأسعار النسخة القديمة/ }).check()
  await dialog.getByRole('button', { name: 'اعمل النسخة' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toEqual({
    method: 'POST',
    path: '/rest/v1/rpc/new_quote_version',
    body: { p_quote: 'q1', p_pricing: 'kept' },
  })
})

test("a new version starts at today's prices by default", async ({ page }) => {
  const sent = await mockApi(page, { issued: true })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'نسخة جديدة للتعديل' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'اعمل النسخة' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({ body: { p_quote: 'q1', p_pricing: 'current' } })
})

test('a user without the quotes right does not see quotes', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'customers', level: 'view' }] })
  await signIn(page, 'customers')
  await expect(page.getByRole('link', { name: 'عروض الأسعار' })).toHaveCount(0)
  await page.goto('./#/quotes/q1')
  await expect(page.getByRole('heading', { name: 'مفيش صلاحية للصفحة دي' })).toBeVisible()
})

test('a quote of several windows says its lines are for one window and the total is for all', async ({ page }) => {
  await mockApi(page, { windows: 3 })
  await signIn(page, 'quotes')
  await page
    .getByRole('link', { name: /عرض \d+/ })
    .first()
    .click()
  await expect(page.getByText('الأصناف اللي فوق لشباك واحد، والإجمالي لـ 3 شبابيك متطابقة')).toBeVisible()
})

test('a quote of one window has no such note', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes')
  await page
    .getByRole('link', { name: /عرض \d+/ })
    .first()
    .click()
  await expect(page.getByText('الإجمالي شامل الضريبة')).toBeVisible()
  await expect(page.getByText(/لشباك واحد/)).toHaveCount(0)
})
