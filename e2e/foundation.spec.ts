import { expect, test, type Page } from '@playwright/test'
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
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/customers',
      body: { name: 'محمد علي', phone: '0122', address: null, notes: null },
    })
})

test('shows the price in force and adds a new price without touching the old ones', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  await expect(page.getByRole('cell', { name: '250.00 / عود أبيض' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'مشترك في 2 أنظمة' })).toBeVisible()
  await page.getByRole('button', { name: 'البطاقة' }).click()
  await expect(page.getByRole('cell', { name: 'زيادة المورد' })).toBeVisible()
  await page.getByLabel(/السعر الجديد/).fill('265')
  await page.getByLabel('يبدأ من').fill('2026-12-15')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toEqual([
      {
        method: 'POST',
        path: '/rest/v1/material_prices',
        body: {
          material_id: 'm1',
          price: 265,
          valid_from: '2026-12-15',
          note: null,
          color_id: null,
          supplier_id: null,
          includes_tax: false,
          tax_id: null,
        },
      },
    ])
})

test('adds a system', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'systems')
  await expect(page.getByRole('link', { name: 'جرار 100' })).toBeVisible()
  await page.getByRole('button', { name: 'نظام جديد' }).click()
  await page.getByRole('dialog').getByLabel('نوع الخامة').selectOption('f1')
  await page.getByLabel('اسم النظام').fill(' كومبين ')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/profile_systems',
      body: { family_id: 'f1', name: 'كومبين', maker: null, notes: null, is_active: true },
    })
})

test('a system page shows its items with the price in force', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'systems/s1')
  await expect(page.getByRole('heading', { name: 'جرار 100' })).toBeVisible()
  await expect(page.getByRole('cell', { name: '250.00 / عود أبيض' })).toBeVisible()
})

test('a user who may only view customers cannot add or open systems and items', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'customers', level: 'view' }] })
  await signIn(page, 'customers')
  await expect(page.getByRole('cell', { name: 'أحمد سمير' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'عميل جديد' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'الأصناف والأسعار' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'الإعدادات' })).toHaveCount(0)
  await page.goto('./#/items')
  await expect(page.getByRole('heading', { name: 'مفيش صلاحية للصفحة دي' })).toBeVisible()
})

test('the quote shows the tax lines and the total with tax', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes/q1')
  await expect(page.getByText('الإجمالي قبل الضريبة')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /ضريبة القيمة المضافة \(14%\)/ })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: '168' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: '1,368' })).toBeVisible()
})

test('the settings page shows taxes, supplier rules and the lists', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  await expect(page.getByRole('heading', { name: 'الضرائب والموردين' })).toBeVisible()
  await expect(page.getByLabel('نسبة ضريبة القيمة المضافة')).toHaveValue('14')
  await expect(page.getByText('1. المورد الافتراضي للصنف')).toBeVisible()
  await page.getByRole('button', { name: 'إضافة: أقل سعر (قبل الضريبة)' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0].body).toMatchObject({ supplier_rules: ['default', 'lowest'] })
  await expect(page.getByRole('heading', { name: 'الألوان' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'الموردين', exact: true })).toBeVisible()
})

test('the printed quote shows the work, the totals, terms and signatures, and no material costs', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes/q1/print')
  const sheet = page.getByRole('article', { name: 'عرض السعر' })
  await expect(sheet.getByRole('heading', { name: 'مصنع التجربة' })).toBeVisible()
  await expect(sheet.getByText('0222222222')).toBeVisible()
  await expect(sheet.getByText('أحمد سمير')).toBeVisible()
  await expect(sheet.getByRole('cell', { name: 'شباك جرار ضلفتين' })).toBeVisible()
  await expect(sheet.getByRole('cell', { name: '150 × 120 سم' })).toBeVisible()
  await expect(sheet.getByRole('cell', { name: 'إجمالي الأعمال قبل الضريبة' })).toBeVisible()
  await expect(sheet.getByRole('cell', { name: /ضريبة القيمة المضافة \(14%\)/ })).toBeVisible()
  await expect(sheet.getByRole('cell', { name: '1,368' })).toBeVisible()
  await expect(sheet.getByText('الدفع 50% مقدم')).toBeVisible()
  await expect(sheet.getByText('توقيع العميل')).toBeVisible()
  // nothing about the materials, their prices or the price changes reaches the customer
  await expect(sheet.getByText('حلق جرار')).toHaveCount(0)
  await expect(sheet.getByText('خصم كمية')).toHaveCount(0)
  await expect(sheet.getByText('بأسعار القايمة')).toHaveCount(0)
})

test('the menu shows which version is running', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'home')
  await expect(page.getByText(/^v\.(\d+|dev) · \d{2}-\d{2}-\d{4}$/)).toBeVisible()
})

test('the new item form lists the categories and asks the server for each list only once', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/rest/v1/item_categories')) asked.push(r.url())
  })
  await mockApi(page)
  await signIn(page, 'items')
  await page.getByRole('button', { name: 'صنف جديد' }).click()
  await expect(page.getByRole('dialog').getByLabel('التصنيف').locator('option', { hasText: 'قطاع' })).toHaveCount(1)
  // typing re-draws the form; that must not ask again (once for the page's filter, once for the form)
  await page.getByRole('dialog').getByLabel('الاسم').fill('عود تجربة')
  await page.waitForTimeout(500)
  expect(asked.length, asked.join('\n')).toBeLessThanOrEqual(4)
})

const NEW_ITEM_ID = '33333333-3333-4333-8333-333333333333'

async function fillNewItem(page: Page) {
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'صنف جديد' }).click()
  await dialog.getByLabel('الاسم').fill('صنف تجربة')
  await dialog.getByLabel('التصنيف').selectOption('cat1')
  await dialog.getByLabel('وحدة الشراء (السعر بيبقى لكل)').selectOption('u1')
  await dialog.getByLabel('وحدة الاستخدام').selectOption('u2')
  return dialog
}

test('a new item takes its first price in the same form', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await expect(dialog.getByLabel(/السعر \(اختياري، لكل عود\)/)).toBeVisible()
  await dialog.getByLabel(/السعر \(اختياري/).fill('265')
  await dialog.getByLabel('يبدأ من').fill('2026-12-21')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => sent.map((s) => s.path)).toEqual(['/rest/v1/materials', '/rest/v1/material_prices'])
  expect(sent[0].body).not.toHaveProperty('code')
  expect(sent[1].body).toMatchObject({ material_id: NEW_ITEM_ID, price: 265, valid_from: '2026-12-21', color_id: null })
})

test('a new item can be saved without a price', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog).toBeHidden()
  expect(sent.map((s) => s.path)).toEqual(['/rest/v1/materials'])
})

test('an item priced by colour has no price field in the new form', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await dialog.getByLabel(/سعره بيختلف باللون/).check()
  await expect(dialog.getByLabel(/السعر \(اختياري/)).toHaveCount(0)
  await expect(dialog.getByText('سعر الصنف ده بيتحط لكل لون من بطاقة الصنف بعد الحفظ.')).toBeVisible()
})

test('the code of an item can be read but not typed, in the new form and in the edit form', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  await expect(page.getByRole('columnheader', { name: 'السعر الأساسي' })).toBeVisible()
  await page.getByRole('button', { name: 'صنف جديد' }).click()
  const code = page.getByRole('dialog').getByLabel('الكود')
  await expect(code).not.toBeEditable()
  await expect(code).toHaveAttribute('placeholder', 'بيتولد لوحده عند الحفظ')
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).click()
  await page.getByRole('button', { name: 'تعديل', exact: true }).click()
  await expect(code).toHaveValue('S-100')
  await expect(code).not.toBeEditable()
  await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0].body).not.toHaveProperty('code')
})

test('settings: a category is added with its code prefix, and the base colour is chosen', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  const name = page.getByLabel('إضافة إلى تصنيفات الأصناف', { exact: true })
  const add = page.locator('form', { has: name }).getByRole('button', { name: 'إضافة' })
  await name.fill('سيليكون')
  await add.click()
  await expect(page.getByText('اكتب بادئة الكود: من حرف لـ 4 حروف إنجليزي')).toBeVisible()
  await page.getByLabel('بادئة الكود: إضافة إلى تصنيفات الأصناف').fill('s')
  await add.click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'POST', path: '/rest/v1/item_categories', body: { name: 'سيليكون', code_prefix: 'S' } }])
  await page.getByLabel(/اللون الأساسي/).selectOption('')
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1].body).toMatchObject({ base_color_id: null })
})
