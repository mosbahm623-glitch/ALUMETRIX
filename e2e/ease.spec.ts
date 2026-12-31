import { expect, test, type Page } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

/** Answers the browser's question and remembers what it said. */
function answer(page: Page, yes: boolean) {
  const asked: string[] = []
  page.on('dialog', (d) => {
    asked.push(d.message())
    void (yes ? d.accept() : d.dismiss())
  })
  return asked
}

test('a press outside, the X and Esc ask before losing what was typed', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'customers')
  const asked = answer(page, false)
  await page.getByRole('button', { name: 'عميل جديد' }).click()
  const box = page.getByRole('dialog')
  await box.getByLabel('الاسم').fill('عميل مهم')
  await page.mouse.click(5, 5)
  await box.getByRole('button', { name: 'إغلاق' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => asked.length).toBe(3)
  await expect(box.getByLabel('الاسم')).toHaveValue('عميل مهم')
  // put back as it was: nothing to lose, so no question
  await box.getByLabel('الاسم').fill('')
  await page.mouse.click(5, 5)
  await expect(box).toBeHidden()
  expect(asked.length).toBe(3)
})

test('a press on the edge of the box, or marking text out of it, does not close it', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'customers')
  await page.getByRole('button', { name: 'عميل جديد' }).click()
  const dialog = page.getByRole('dialog')
  const edge = (await dialog.boundingBox())!
  await page.mouse.click(edge.x + 6, edge.y + 6)
  const input = (await dialog.getByLabel('الاسم').boundingBox())!
  await page.mouse.move(input.x + 20, input.y + 10)
  await page.mouse.down()
  await page.mouse.move(5, 5)
  await page.mouse.up()
  await expect(dialog).toBeVisible()
})

test('finds a quote by number, customer or state', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes')
  const quote = page.getByRole('link', { name: 'عرض 7' })
  const search = page.getByPlaceholder('بحث برقم العرض أو العميل أو الشباك')
  await search.fill('احمد')
  await expect(quote).toBeVisible()
  await search.fill('٧')
  await expect(quote).toBeVisible()
  await search.fill('النور')
  await expect(page.getByText('مفيش عرض بالبحث ده')).toBeVisible()
  await search.fill('')
  await page.getByLabel('الحالة').selectOption('issued')
  await expect(quote).toBeHidden()
})

test('deletes a draft after asking, and never offers it on an issued quote', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes/q1')
  const asked = answer(page, true)
  await page.getByRole('button', { name: 'مسح المسودة' }).click()
  await expect(page).toHaveURL(/#\/quotes$/)
  expect(asked[0]).toContain('عرض 7')
  expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual(['DELETE /rest/v1/quotes'])
})

test('an issued quote has no delete button', async ({ page }) => {
  await mockApi(page, { issued: true })
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('button', { name: 'نسخة جديدة للتعديل' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'مسح المسودة' })).toBeHidden()
})

test('opens a customer from the keyboard, and says why one with quotes stays', async ({ page }) => {
  await mockApi(page)
  await page.route('**/rest/v1/customers?id=eq.*', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: '{"code":"23503","message":"fk"}' }),
  )
  await signIn(page, 'customers')
  answer(page, true)
  await page.getByRole('button', { name: 'أحمد سمير' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'مسح العميل' }).click()
  await expect(page.getByRole('alert')).toContainText('عنده عروض أسعار')
})

test('copies a model under a free name', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'models')
  await page.getByRole('button', { name: 'نسخ' }).click()
  await expect(page.getByRole('status')).toContainText('جرار ضلفتين (نسخة)')
  expect(sent[0]).toEqual({
    method: 'POST',
    path: '/rest/v1/rpc/copy_model',
    body: { p_model: 'md1', p_name: 'جرار ضلفتين (نسخة)' },
  })
})

test('adds a customer while writing a quote, without losing the quote', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes')
  await page.getByRole('button', { name: 'عرض جديد' }).click()
  await page.getByLabel('اسم الشباك').fill('شباك المطبخ')
  await page.getByRole('button', { name: '+ عميل جديد' }).click()
  await page.getByLabel('الاسم', { exact: true }).fill('عميل جديد')
  await page.getByRole('button', { name: 'حفظ' }).last().click()
  await expect(page.getByLabel('الاسم', { exact: true })).toBeHidden()
  await expect(page.getByLabel('اسم الشباك')).toHaveValue('شباك المطبخ')
  expect(sent.map((s) => s.path)).toEqual(['/rest/v1/customers'])
})

test('a quote whose values were not saved is not made twice', async ({ page }) => {
  const sent = await mockApi(page)
  let refuse = true
  await page.route('**/rpc/save_quote_inputs', (route) =>
    refuse ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.fallback(),
  )
  await signIn(page, 'quotes')
  await page.getByRole('button', { name: 'عرض جديد' }).click()
  await page.getByLabel('العميل').selectOption({ label: 'أحمد سمير' })
  await page.getByLabel('الموديل (اختياري)').selectOption({ index: 1 })
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('alert')).toContainText('القيم الإضافية ما اتحفظتش')
  refuse = false
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page).toHaveURL(/#\/quotes\/33333333/)
  expect(sent.filter((s) => s.path === '/rest/v1/quotes').map((s) => s.method)).toEqual(['POST', 'PATCH'])
})

test('company details can not be saved before they arrive, and can be asked for again', async ({ page }) => {
  const sent = await mockApi(page)
  let down = true
  await page.route('**/company_settings?select=company_phone*', (route) =>
    down ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.fallback(),
  )
  await signIn(page, 'settings')
  const section = page.locator('section', { hasText: 'بيانات الشركة على عرض السعر' })
  await expect(section.getByRole('alert')).toContainText('بيانات الشركة')
  await expect(section.locator('button[type="submit"]')).toBeDisabled()
  down = false
  await section.getByRole('button', { name: 'جرّب تاني' }).click()
  await expect(section.getByLabel('التليفون')).toHaveValue('0222222222')
  await expect(section.locator('button[type="submit"]')).toBeEnabled()
  expect(sent).toEqual([])
})

test('a page that breaks says so, and the menu still works', async ({ page }) => {
  await mockApi(page)
  await page.route('**/rest/v1/system_list*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[null]' }),
  )
  await signIn(page, 'systems')
  await expect(page.getByText('حصلت مشكلة في الصفحة دي')).toBeVisible()
  await page.getByRole('link', { name: 'العملاء' }).click()
  await expect(page.getByRole('button', { name: 'أحمد سمير' })).toBeVisible()
})

test('the fill table shows whole on a computer', async ({ page }) => {
  await mockApi(page, { model: true, fill: true })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'املأ من الموديل' }).click()
  const wrap = page.getByRole('dialog').locator('.table-wrap')
  await expect(wrap).toBeVisible()
  expect(await wrap.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})
