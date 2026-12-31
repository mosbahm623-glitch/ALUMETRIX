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
        sash_count: null,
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

test('fills a quote from its model: shows quantities and values first, then adds the chosen lines', async ({
  page,
}) => {
  // the window is 150 × 120 cm: perimeter 5.4 m, area 1.8 m²
  const sent = await mockApi(page, { model: true, fill: true, windows: 2 })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  const dialog = page.getByRole('dialog')
  const profile = dialog.getByRole('row', { name: /قطاع/ })
  await expect(profile).toContainText('5.67 متر')
  await expect(profile).toContainText('+ هدر 5%')
  await expect(profile).toContainText('1,332.45')
  await expect(dialog.getByRole('row', { name: /زجاج/ })).toContainText('576.00')
  await expect(dialog.getByRole('row', { name: /شبك / })).toContainText('مش هيتضاف: مالوش صنف من المكتبة')
  // its number is typed with the quote, and is not there yet
  const handles = dialog.getByRole('row', { name: /مقبض/ })
  await expect(handles).toContainText('مش هيتضاف: "المقابض" لسه مالوش قيمة')
  await expect(handles).toContainText('المقابض × عدد الضلف')
  await expect(dialog.getByRole('row', { name: /لشباك واحد/ })).toContainText('1,908.45')
  await expect(dialog.getByRole('row', { name: /لـ 2 شبابيك/ })).toContainText('3,816.90')
  await expect(dialog.getByRole('row', { name: /شامل الضريبة/ })).toContainText('4,351.27')
  expect(sent).toHaveLength(0)
  await dialog.getByLabel('زجاج').uncheck()
  await expect(dialog.getByRole('row', { name: /لشباك واحد/ })).toContainText('1,332.45')
  await dialog.getByLabel('زجاج').check()
  await dialog.getByRole('button', { name: 'ضيف 2 للعرض' }).click()
  await expect(dialog).toBeHidden()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/rest/v1/rpc/fill_quote',
      body: {
        p_quote: 'q1',
        p_lines: [
          { component_id: 'mP', material_id: 'mP', quantity: 5.67, color_id: 'k1' },
          { component_id: 'mG', material_id: 'mG', quantity: 1.8, color_id: null },
        ],
      },
    },
  ])
})

test('with no width and height, filling asks for them instead of counting zero', async ({ page }) => {
  const sent = await mockApi(page, { model: true, fill: true, noSize: true })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  await expect(page.getByRole('alert').last()).toContainText('اكتب العرض والارتفاع الأول')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'اكتب المقاس' }).click()
  await expect(page.getByRole('dialog').getByLabel(/العرض/)).toBeVisible()
  expect(sent).toHaveLength(0)
})

test('a model copy with no quantities says so and offers to take the model again', async ({ page }) => {
  const sent = await mockApi(page, { model: true })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  await expect(page.getByText(/مفيهاش كميات/)).toBeVisible()
  await page.getByRole('button', { name: 'حدّث الموديل في العرض ده' }).click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'POST', path: '/rest/v1/rpc/refresh_quote_model', body: { p_quote: 'q1' } }])
})

test('no filling on an issued quote or one with no model', async ({ page }) => {
  await mockApi(page, { model: true, fill: true, issued: true })
  await signIn(page, 'quotes/q1')
  await expect(page.getByText('العرض ده معتمد ومقفول')).toBeVisible()
  await expect(page.getByRole('button', { name: 'املأ من الموديل' })).toHaveCount(0)
})

test('settings: the waste percent is checked and saved alone', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  const form = page.locator('form', { has: page.getByLabel('نسبة الهدر %') })
  await form.getByLabel('نسبة الهدر %').fill('150')
  await form.getByRole('button', { name: 'حفظ' }).click()
  await expect(form.getByText('اكتب نسبة من 0 لحد 100')).toBeVisible()
  await form.getByLabel('نسبة الهدر %').fill('7.5')
  await form.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'PATCH', path: '/rest/v1/company_settings', body: { waste_percent: 7.5 } }])
})

test('a choice not made yet is asked for before counting', async ({ page }) => {
  await mockApi(page, { model: true, pane: null })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  await expect(page.getByRole('alert').last()).toContainText('اختار الزجاج الأول')
  await page.getByRole('button', { name: 'اختار دلوقتي' }).click()
  await expect(page.getByRole('dialog').getByLabel('الزجاج')).toBeVisible()
})

test('counts only the components of the choice made', async ({ page }) => {
  await mockApi(page, { model: true, pane: 'one' })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('row', { name: /زجاج سنجل/ })).toContainText('1.8 متر مربع')
  await expect(dialog.getByText('زجاج دبل')).toHaveCount(0)
})

test('after the size changed the quote says so, cannot be issued, and is worked out again in place', async ({
  page,
}) => {
  const sent = await mockApi(page, { model: true, fill: true, oldLine: true })
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('alert')).toContainText('الكميات والسعر قديمين')
  await page.getByRole('button', { name: 'اعتماد العرض' }).click()
  await expect(page.getByRole('dialog')).toContainText('محسوبة لمقاس أو اختيار تاني')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'اعتماد', exact: true })).toBeDisabled()
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).click()
  await page.getByRole('button', { name: 'أعد الحساب من الموديل' }).click()
  await page.getByRole('button', { name: 'حدّث خامات العرض (2)' }).click()
  await expect.poll(() => sent.map((s) => s.path)).toEqual(['/rest/v1/rpc/fill_quote'])
})

test('a quote with parts missing names them, and is issued only with a clear yes', async ({ page }) => {
  const sent = await mockApi(page, { model: true, fill: true })
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('alert')).toContainText('ناقص من العرض')
  await expect(page.getByRole('alert')).toContainText('صنف زجاج')
  await page.getByRole('button', { name: 'اعتماد العرض' }).click()
  const issue = page.getByRole('dialog').getByRole('button', { name: 'اعتماد', exact: true })
  await expect(issue).toBeDisabled()
  await page.getByLabel('عارف إنهم ناقصين، اعتمد العرض كده').check()
  await issue.click()
  await expect.poll(() => sent).toEqual([{ method: 'PATCH', path: '/rest/v1/quotes', body: { status: 'issued' } }])
})

test('an issued quote prints the details it was issued with', async ({ page }) => {
  await mockApi(page, { issued: true })
  await signIn(page, 'quotes/q1/print')
  const sheet = page.getByRole('article', { name: 'عرض السعر' })
  await expect(sheet).toContainText('مصنع يوم الاعتماد')
  await expect(sheet).toContainText('شروط يوم الاعتماد')
  await expect(sheet).not.toContainText('مصنع التجربة')
})

test("the factory's copy lists the parts, and the customer's copy never does", async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes/q1/print')
  const customer = page.getByRole('article', { name: 'عرض السعر' })
  await expect(customer).toContainText('الموافقة والتوقيع')
  await expect(customer).not.toContainText('خامات الشباك')
  await expect(customer).not.toContainText('حلق جرار')
  await page.getByRole('button', { name: 'خامات بالأسعار' }).click()
  const own = page.getByRole('article', { name: 'النسخة الداخلية' })
  await expect(own).toContainText('مش للعميل')
  await expect(own.getByRole('row', { name: /إجمالي خامات الشباك/ })).toBeVisible()
  await expect(own.locator('.sheet-parts tbody tr')).not.toHaveCount(0)
  await expect(own).not.toContainText('الموافقة والتوقيع')
  await expect(page).toHaveTitle(/خامات بالأسعار/)
  await page.getByRole('button', { name: 'خامات بس' }).click()
  await expect(own).toContainText('كشف خامات')
  await expect(own).toContainText('حلق جرار')
  await expect(own).not.toContainText(/السعر|سعر|الإجمالي|القيمة|1,200/)
  await page.getByRole('button', { name: 'نسخة العميل' }).click()
  await expect(customer).not.toContainText('خامات الشباك')
})
