import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('a model shows its components with the item from the library and the property values', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'المكونات' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('زجاج', { exact: true })).toBeVisible()
  await expect(dialog.getByText(/S-100 - حلق جرار/)).toBeVisible()
  await expect(dialog.getByText('السمك: 6')).toBeVisible()
})

test("adds a component: a type, an item from the library and its type's properties", async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'المكونات' }).click()
  await page.getByRole('button', { name: 'مكوّن جديد' }).click()
  await page.getByLabel('نوع المكوّن').selectOption({ label: 'زجاج' })
  await page.getByLabel('الصنف من المكتبة').selectOption({ label: 'S-100 - حلق جرار' })
  await page.getByLabel('السمك').fill('ستة')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByText('"السمك" لازم يكون رقم')).toBeVisible()
  await page.getByLabel('السمك').fill('8')
  await page.getByLabel('التشطيب').fill('مط')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('button', { name: 'مكوّن جديد' })).toBeVisible()
  expect(sent).toContainEqual({
    method: 'POST',
    path: '/rest/v1/rpc/save_model_component',
    body: {
      p_id: null,
      p_model: 'md1',
      p_type: 'ct1',
      p_material: 'm1',
      p_notes: null,
      p_values: [
        { property_id: 'cp1', value: '8' },
        { property_id: 'cp2', value: 'مط' },
      ],
    },
  })
})

test('settings: adds a component type and a property of a type, without code changes', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  await page.getByLabel('إضافة إلى أنواع مكونات الموديل').fill('إكسسوار')
  await page
    .locator('form', { has: page.getByLabel('إضافة إلى أنواع مكونات الموديل') })
    .getByRole('button', { name: 'إضافة' })
    .click()
  expect(sent).toContainEqual({ method: 'POST', path: '/rest/v1/component_types', body: { name: 'إكسسوار' } })
  await page.getByLabel('نوع المكوّن').selectOption({ label: 'زجاج' })
  await expect(page.getByText('السمك (رقم)')).toBeVisible()
  await page.getByLabel('إضافة خاصية').fill('اللون')
  await page.getByLabel('نوع الخاصية').selectOption({ label: 'نص' })
  await page
    .locator('form', { has: page.getByLabel('إضافة خاصية') })
    .getByRole('button', { name: 'إضافة' })
    .click()
  expect(sent).toContainEqual({
    method: 'POST',
    path: '/rest/v1/component_properties',
    body: { component_type_id: 'ct1', name: 'اللون', kind: 'text' },
  })
})

test('a user who may only view systems sees the components but cannot change them', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'systems', level: 'view' }] })
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'المكونات' }).click()
  await expect(page.getByRole('dialog').getByText('السمك: 6')).toBeVisible()
  await expect(page.getByRole('button', { name: 'مكوّن جديد' })).toBeHidden()
})
