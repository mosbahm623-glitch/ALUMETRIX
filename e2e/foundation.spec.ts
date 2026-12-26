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
  await expect(page.getByRole('cell', { name: 'مشترك في 2 قطاعات' })).toBeVisible()
  await page.getByRole('button', { name: 'البطاقة' }).click()
  await expect(page.getByRole('cell', { name: 'زيادة المورد' })).toBeVisible()
  await page.getByLabel('السعر لكل عود').fill('265')
  await page.getByLabel('يبدأ من').fill('2026-12-15')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toEqual([
      {
        method: 'POST',
        path: '/rest/v1/material_prices',
        body: [
          {
            price: 265,
            valid_from: '2026-12-15',
            note: null,
            color_id: null,
            supplier_id: null,
            includes_tax: false,
            tax_id: null,
            material_id: 'm1',
          },
        ],
      },
    ])
})

test('adds a system', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'systems')
  await expect(page.getByRole('link', { name: 'جرار 100' })).toBeVisible()
  await page.getByRole('button', { name: 'قطاع جديد' }).click()
  await page.getByRole('dialog').getByLabel('نوع الخامة').selectOption('f1')
  await page.getByLabel('اسم القطاع').fill(' كومبين ')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/profile_systems',
      body: { family_id: 'f1', name: 'كومبين', maker: null, notes: null, is_active: true },
    })
})

test('profiles: the company is a column, a box in the form, and a filter over the table', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'systems')
  await expect(page.getByRole('heading', { name: 'القطاعات' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'الشركة' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'مفصلي 45' })).toBeVisible()
  await page.getByLabel('الشركة').selectOption('الشركة')
  await expect(page.getByRole('link', { name: 'جرار 100' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'مفصلي 45' })).toHaveCount(0)
  await page.getByRole('button', { name: 'قطاع جديد' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('نوع الخامة').selectOption('f1')
  await dialog.getByLabel('اسم القطاع').fill('سوناتا')
  await dialog.getByLabel('الشركة (اختياري)').fill(' تانجو ')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0].body).toMatchObject({ name: 'سوناتا', maker: 'تانجو' })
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

async function fillNewItem(page: Page) {
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'صنف جديد' }).click()
  await dialog.getByLabel('الاسم').fill('صنف تجربة')
  await dialog.getByLabel('التصنيف').selectOption('cat1')
  await dialog.getByLabel('الوحدة (السعر بيبقى لكل)').selectOption('u1')
  return dialog
}

test('a new item is saved once with its price and note, then shows in the list', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  await page.getByPlaceholder('دوّر بالكود أو الاسم').fill('حلق')
  const dialog = await fillNewItem(page)
  await dialog.getByLabel('السعر لكل عود').fill('265')
  await dialog.getByLabel(/ملاحظة على السعر/).fill('مبدئي')
  await dialog.getByLabel('يبدأ من').fill('2026-12-21')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('status')).toContainText('P002')
  // the search that would hide it is cleared
  await expect(page.locator('.row-saved')).toContainText('صنف تجربة')
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({
    path: '/rest/v1/rpc/create_item',
    body: {
      p_item: { name: 'صنف تجربة', purchase_unit_id: 'u1', usage_unit_id: 'u1', conversion_factor: 1 },
      p_prices: [{ price: 265, note: 'مبدئي', valid_from: '2026-12-21', color_id: null }],
      p_system: null,
    },
  })
  expect((sent[0].body as { p_item: object }).p_item).not.toHaveProperty('code')
})

test('a new item needs a price, and a refused save keeps what was typed', async ({ page }) => {
  const sent = await mockApi(page, { saveItemFails: true })
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog.getByText('اكتب السعر', { exact: true })).toBeVisible()
  expect(sent).toHaveLength(0)
  await dialog.getByLabel('السعر لكل عود').fill('265')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog.getByText('ما اتحفظش، جرّب تاني')).toBeVisible()
  await expect(dialog.getByLabel('السعر لكل عود')).toHaveValue('265')
})

test('an item priced by colour takes the price of every colour in one save', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await dialog.getByLabel('سعره بيختلف باللون').check()
  await expect(dialog.getByLabel('السعر لكل عود', { exact: true })).toHaveCount(0)
  await dialog.getByLabel('أبيض').fill('235')
  await dialog.getByLabel('أسود').fill('250')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog).toBeHidden()
  expect(sent[0].body).toMatchObject({
    p_item: { price_varies_by_color: true },
    p_prices: [
      { price: 235, color_id: 'k1' },
      { price: 250, color_id: 'k2' },
    ],
  })
})

test('the form asks for a bar length only for bars, and for a second unit only when there is one', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await expect(dialog.getByLabel('طول العود (مم)')).toBeVisible()
  await dialog.getByLabel('التصنيف').selectOption('cat2')
  await expect(dialog.getByLabel('طول العود (مم)')).toHaveCount(0)
  await expect(dialog.getByLabel('وحدة الاستخدام')).toHaveCount(0)
  await dialog.getByLabel(/بيتستخدم بوحدة تانية/).check()
  await expect(dialog.getByLabel('وحدة الاستخدام')).toBeVisible()
})

test('someone who may not price saves an item without one and is told it waits', async ({ page }) => {
  const sent = await mockApi(page, { user: [{ module: 'systems', level: 'edit' }] })
  await signIn(page, 'items')
  const dialog = await fillNewItem(page)
  await expect(dialog.getByText(/لما الأدمن أو المالك يحط سعره/)).toBeVisible()
  await expect(dialog.getByLabel('السعر لكل عود')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect(dialog).toBeHidden()
  expect(sent[0].body).toMatchObject({ p_prices: [] })
})

test('the item card lists each price once: in force with its note, the others folded', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'items')
  await page.getByRole('button', { name: 'البطاقة' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('cell', { name: '250.00' })).toHaveCount(1)
  await expect(dialog.getByRole('cell', { name: 'زيادة المورد' })).toHaveCount(1)
  await expect(dialog.getByRole('cell', { name: '230.00' })).toBeHidden()
  await dialog.getByText('أسعار سابقة أو لسه مابدأتش (1)').click()
  await expect(dialog.getByRole('cell', { name: '230.00' })).toBeVisible()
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
    .toEqual([
      { method: 'POST', path: '/rest/v1/item_categories', body: { name: 'سيليكون', code_prefix: 'S', has_bar: false } },
    ])
  await page.getByLabel(/اللون الأساسي/).selectOption('')
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1].body).toMatchObject({ base_color_id: null })
})
