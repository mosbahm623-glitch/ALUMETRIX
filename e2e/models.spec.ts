import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('adds a model tied to a system, with its opening method, sashes, sizes and properties', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'models')
  await expect(page.getByRole('cell', { name: /جرار ضلفتين/ })).toBeVisible()
  await expect(page.getByRole('cell', { name: '100 – 300 سم' })).toBeVisible()
  await page.getByRole('button', { name: 'موديل جديد' }).click()
  await page.getByLabel('اسم الموديل').fill(' جرار ثلاث ضلف ')
  await page.getByLabel('نظام القطاعات').selectOption({ label: 'جرار 100 (ألومنيوم)' })
  await page.getByRole('dialog').getByLabel('النوع').selectOption({ label: 'شباك' })
  await page.getByLabel('طريقة الفتح').selectOption({ label: 'سحاب' })
  await page.getByLabel('عدد الضلف').fill('3')
  await page.getByLabel('أقصى عرض (سم)').fill('450')
  await page.getByRole('button', { name: 'خاصية جديدة' }).click()
  await page.getByLabel('اسم الخاصية').fill('اللون')
  await page.getByLabel('قيمة الخاصية').fill('أبيض')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(sent).toContainEqual({
    method: 'POST',
    path: '/rest/v1/window_models',
    body: {
      system_id: 's1',
      product_type_id: 'pt1',
      opening_type_id: 'ot1',
      name: 'جرار ثلاث ضلف',
      sash_count: 3,
      description: null,
      min_width_cm: null,
      max_width_cm: 450,
      min_height_cm: null,
      max_height_cm: null,
      features: [{ name: 'اللون', value: 'أبيض' }],
      is_active: true,
    },
  })
})

test('a quote can name its model, which fills the window name', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes')
  await page.getByRole('button', { name: 'عرض جديد' }).click()
  await page.getByLabel('العميل').selectOption({ label: 'أحمد سمير' })
  await page.getByLabel('الموديل (اختياري)').selectOption({ label: 'جرار ضلفتين - جرار 100' })
  await expect(page.getByLabel('اسم الشباك')).toHaveValue('جرار ضلفتين')
  await expect(page.getByText(/سحاب · 2 ضلفة · العرض 100 – 300 سم/)).toBeVisible()
  await page.getByRole('button', { name: 'حفظ' }).click()
  expect(sent).toContainEqual(
    expect.objectContaining({
      path: '/rest/v1/quotes',
      body: expect.objectContaining({ model_id: 'md1', window_name: 'جرار ضلفتين' }),
    }),
  )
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
  const row = page.getByRole('listitem').filter({ hasText: 'باب' })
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
