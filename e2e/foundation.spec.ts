import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('signs in and shows the factory and the pages', async ({ page }) => {
  await mockApi(page)
  await signIn(page)
  await expect(page.getByText('مصنع التجربة')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'أهلاً محمود' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'العملاء' }).first()).toBeVisible()
})

test('adds a customer', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'customers')
  await expect(page.getByRole('cell', { name: 'أحمد سمير' })).toBeVisible()
  await page.getByRole('button', { name: 'عميل جديد' }).click()
  await page.getByLabel('الاسم').fill('  محمد علي ')
  await page.getByLabel('التليفون').fill('0122')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(sent).toContainEqual({
    method: 'POST',
    path: '/rest/v1/customers',
    body: { name: 'محمد علي', phone: '0122', address: null, notes: null },
  })
})

test('shows the price in force and adds a new price without touching the old ones', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'materials')
  await expect(page.getByRole('cell', { name: '250 / كيلو' })).toBeVisible()
  await page.getByRole('button', { name: 'الأسعار' }).click()
  await expect(page.getByRole('cell', { name: 'زيادة المورد' })).toBeVisible()
  await page.getByLabel(/السعر الجديد/).fill('265')
  await page.getByLabel('يبدأ من').fill('2026-12-15')
  await page.getByRole('button', { name: 'حفظ' }).click()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/rest/v1/material_prices',
      body: { material_id: 'm1', price: 265, valid_from: '2026-12-15', note: null },
    },
  ])
})

test('a user who may only view customers cannot add or open materials', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'customers', level: 'view' }] })
  await signIn(page, 'customers')
  await expect(page.getByRole('cell', { name: 'أحمد سمير' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'عميل جديد' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'الخامات والأسعار' })).toHaveCount(0)
  await page.goto('./#/materials')
  await expect(page.getByRole('heading', { name: 'مفيش صلاحية للصفحة دي' })).toBeVisible()
})
