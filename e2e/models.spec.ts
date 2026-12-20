import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('adds a model: a system, a type, an opening method and the variables that apply to it', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'models')
  await expect(page.getByRole('cell', { name: /جرار ضلفتين/ })).toBeVisible()
  await expect(page.getByRole('cell', { name: /عدد الضلف: 2/ })).toBeVisible()
  await expect(page.getByRole('cell', { name: /العرض: 100 – 300 متر/ })).toBeVisible()
  await page.getByRole('button', { name: 'موديل جديد' }).click()
  await page.getByLabel('اسم الموديل').fill(' جرار ثلاث ضلف ')
  await page.getByLabel('نظام القطاعات').selectOption({ label: 'جرار 100 (ألومنيوم)' })
  await page.getByRole('dialog').getByLabel('النوع').selectOption({ label: 'شباك' })
  await page.getByLabel('طريقة الفتح').selectOption({ label: 'سحاب' })
  // a door-only variable is not offered for a window
  await expect(page.getByText('نقط القفل')).toBeHidden()
  await page.getByLabel('عدد الضلف').fill('3')
  await page.getByLabel('أقصى العرض (متر)').fill('450')
  await page.getByLabel('نوع الزجاج').selectOption({ label: 'مزدوج' })
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/window_models',
      body: {
        system_id: 's1',
        product_type_id: 'pt1',
        opening_type_id: 'ot1',
        name: 'جرار ثلاث ضلف',
        description: null,
        is_active: true,
      },
    })
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/rpc/save_model_variables',
      body: {
        p_model: '33333333-3333-4333-8333-333333333333',
        p_values: [
          { variable_id: 'sash_count', value: '3' },
          { variable_id: 'width', max: 450 },
          { variable_id: 'glass_kind', value: 'op1' },
        ],
      },
    })
})

test('a door sees the door-only variables', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'موديل جديد' }).click()
  await page.getByRole('dialog').getByLabel('النوع').selectOption({ label: 'باب' })
  await expect(page.getByLabel('نقط القفل')).toBeVisible()
})

test('a quote can name its model, which fills the window name and shows the allowed size and inputs', async ({
  page,
}) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes')
  await page.getByRole('button', { name: 'عرض جديد' }).click()
  await page.getByLabel('العميل').selectOption({ label: 'أحمد سمير' })
  await page.getByLabel('الموديل (اختياري)').selectOption({ label: 'جرار ضلفتين - جرار 100' })
  await expect(page.getByLabel('اسم الشباك')).toHaveValue('جرار ضلفتين')
  await expect(page.getByText(/العرض \(سم\) — المسموح 100 – 300/)).toBeVisible()
  await page.getByLabel('المقابض').fill('2')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(2)
  await expect
    .poll(() => sent)
    .toContainEqual(
      expect.objectContaining({
        path: '/rest/v1/quotes',
        body: expect.objectContaining({ model_id: 'md1', window_name: 'جرار ضلفتين' }),
      }),
    )
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/rpc/save_quote_inputs',
      body: { p_quote: '33333333-3333-4333-8333-333333333333', p_values: [{ variable_id: 'handles', value: '2' }] },
    })
})

test('a quote shows the frozen copy of its model and a draft can refresh it', async ({ page }) => {
  const sent = await mockApi(page, { model: true })
  await signIn(page, 'quotes/q1')
  await page.getByText(/مواصفات الموديل وقت العرض/).click()
  await expect(page.getByText('عدد الضلف: 2')).toBeVisible()
  await expect(page.getByText(/العرض: الحدود 100 – 300 متر/)).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'تحديث من الموديل' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({ method: 'POST', path: '/rest/v1/rpc/refresh_quote_model', body: { p_quote: 'q1' } })
})

test('an issued quote shows its frozen model without a refresh button', async ({ page }) => {
  await mockApi(page, { model: true, issued: true })
  await signIn(page, 'quotes/q1')
  await page.getByText(/مواصفات الموديل وقت العرض/).click()
  await expect(page.getByText('عدد الضلف: 2')).toBeVisible()
  await expect(page.getByRole('button', { name: 'تحديث من الموديل' })).toBeHidden()
})

test('the product types and opening methods can be added, renamed, stopped and deleted from settings', async ({
  page,
}) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  await expect(page.getByRole('heading', { name: 'أنواع المنتج' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'طرق الفتح' })).toBeVisible()
  await page.getByLabel('إضافة إلى طرق الفتح').fill('رفع')
  await page.getByRole('button', { name: 'إضافة' }).last().click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({ method: 'POST', path: '/rest/v1/opening_types', body: { name: 'رفع' } })
  const row = page.getByRole('listitem').filter({ hasText: /^باب/ })
  await row.getByRole('button', { name: 'تعديل' }).click()
  await page.getByLabel('اسم باب').fill('باب خارجي')
  await page.locator('li form').getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ method: 'PATCH', path: '/rest/v1/product_types', body: { name: 'باب خارجي' } })
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('listitem').filter({ hasText: 'سحاب' }).getByRole('button', { name: 'مسح' }).click()
  await expect.poll(() => sent.length).toBe(3)
  expect(sent[2]).toMatchObject({ method: 'DELETE', path: '/rest/v1/opening_types' })
})
