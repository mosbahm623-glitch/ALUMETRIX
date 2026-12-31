import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('a model shows its components with the item from the library and the variable values', async ({ page }) => {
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
  await page.getByRole('button', { name: 'ضيف المحيط للكمية' }).click()
  await page.getByRole('button', { name: 'ضيف × للكمية' }).click()
  await expect(page.getByText('المعادلة ناقصة أو مكتوبة غلط')).toBeVisible()
  await expect(page.getByLabel(/الكمية لشباك واحد/)).toBeFocused()
  await page.keyboard.type('1.1')
  await expect(page.getByText('على شباك 120 × 120 سم تطلع 5.28')).toBeVisible()
  await page.getByLabel('كود المكوّن (للمعادلات بعدين، اختياري)').fill('glass1')
  await page.getByLabel('يتحسب إمتى').selectOption({ label: 'الزجاج: دبل' })
  await page.getByLabel('السمك').fill('ستة')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByText('"السمك" لازم يكون رقم')).toBeVisible()
  await page.getByLabel('السمك').fill('8')
  await page.getByLabel('التشطيب').fill('مط')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('button', { name: 'مكوّن جديد' })).toBeVisible()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/rpc/save_model_component',
      body: {
        p_id: null,
        p_model: 'md1',
        p_type: 'ct1',
        p_material: 'm1',
        p_notes: null,
        p_code: 'glass1',
        p_quantity: 'المحيط × 1.1',
        p_only_option: 'two',
        p_values: [
          { variable_id: 'thickness', value: '8' },
          { variable_id: 'finish', value: 'مط' },
        ],
      },
    })
})

test("a quantity may use the model's numbers, by name, and is saved with their codes", async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'المكونات' }).click()
  await page.getByRole('button', { name: 'مكوّن جديد' }).click()
  await page.getByLabel('نوع المكوّن').selectOption({ label: 'زجاج' })
  // the window's own width is offered as a size, and a variable of doors is not offered for a window
  await expect(page.getByRole('button', { name: /ضيف نقط القفل/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'ضيف العرض للكمية', exact: true }).click()
  await page.getByRole('button', { name: 'ضيف × للكمية' }).click()
  await page.getByRole('button', { name: 'ضيف عدد الضلف = 2 للكمية' }).click()
  await expect(page.getByText('العرض × عدد الضلف', { exact: true })).toBeVisible()
  await expect(page.getByText('على شباك 120 × 120 سم تطلع 2.4')).toBeVisible()
  const quantity = page.getByLabel(/الكمية لشباك واحد/)
  await quantity.fill('المحيط × العدد')
  await expect(page.getByText(/شيل "العدد"/)).toBeVisible()
  await quantity.fill('العرض - 7')
  await page.getByRole('button', { name: 'ضيف سم للكمية' }).click()
  await expect(page.getByText('على شباك 120 × 120 سم تطلع 1.13')).toBeVisible()
  await quantity.fill('handles × 2')
  await expect(page.getByText(/النتيجة هتظهر في العرض/)).toBeVisible()
  await quantity.fill('لأعلى(العرض × sash_count)')
  await expect(page.getByText('على شباك 120 × 120 سم تطلع 3')).toBeVisible()
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => JSON.stringify(sent)).toContain('"p_quantity":"لأعلى(العرض × sash_count)"')
})

test('settings: adds a component type and a variable of a type, without code changes', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  await page.getByLabel('إضافة إلى أنواع مكونات الموديل').fill('إكسسوار')
  await page
    .locator('form', { has: page.getByLabel('إضافة إلى أنواع مكونات الموديل') })
    .getByRole('button', { name: 'إضافة' })
    .click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toEqual({ method: 'POST', path: '/rest/v1/component_types', body: { name: 'إكسسوار' } })
  await page.getByRole('tab', { name: 'خصائص المكونات' }).click()
  await page.getByLabel('نوع المكوّن').selectOption({ label: 'زجاج' })
  await expect(page.getByText(/السمك/)).toBeVisible()
  await page.getByRole('button', { name: 'متغير جديد' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('الاسم').fill('اللون')
  await dialog.getByLabel('الكود (إنجليزي، للمعادلات)').fill('color')
  await dialog.getByLabel('النوع').selectOption({ label: 'نص' })
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toEqual({
    method: 'POST',
    path: '/rest/v1/variable_definitions',
    body: {
      scope: 'component',
      component_type_id: 'ct1',
      name: 'اللون',
      code: 'color',
      kind: 'text',
      unit_id: null,
      source: 'fixed',
      size_role: null,
      product_type_id: null,
      opening_type_id: null,
      is_required: false,
      is_active: true,
    },
  })
})

test('settings: adds a model variable typed with each quote, tied to the width, for windows only', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  await page.getByRole('button', { name: 'متغير جديد' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('الاسم').fill('الارتفاع')
  await dialog.getByLabel('الكود (إنجليزي، للمعادلات)').fill('height')
  await dialog.getByLabel('مصدر القيمة').selectOption({ index: 1 })
  await dialog.getByLabel('مقاس الشباك نفسه؟').selectOption({ label: 'ارتفاع الشباك' })
  await dialog.getByLabel('ينطبق على نوع المنتج').selectOption({ label: 'شباك' })
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({
    method: 'POST',
    path: '/rest/v1/variable_definitions',
    body: {
      scope: 'model',
      code: 'height',
      kind: 'number',
      source: 'input',
      size_role: 'height',
      product_type_id: 'pt1',
    },
  })
})

test('a user who may only view systems sees the components but cannot change them', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'systems', level: 'view' }] })
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'المكونات' }).click()
  await expect(page.getByRole('dialog').getByText('السمك: 6')).toBeVisible()
  await expect(page.getByRole('button', { name: 'مكوّن جديد' })).toBeHidden()
})
