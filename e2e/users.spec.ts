import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('the admin makes an account with a temporary password', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await page.getByRole('button', { name: 'حساب جديد' }).click()
  await page.getByLabel('الاسم').fill('كريم')
  await page.getByLabel('الإيميل').fill('Karim@Factory.com')
  await page.getByLabel('كلمة سر مؤقتة').fill('temp12345')
  await page.getByLabel('الدور').selectOption('owner')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/functions/v1/create-user',
      body: { full_name: 'كريم', email: 'karim@factory.com', password: 'temp12345', role: 'owner' },
    })
})

test('the admin opens a page for a user and cannot edit his own account', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await expect(page.getByRole('cell', { name: 'الأنظمة والأصناف' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'العملاء (عرض)' })).toBeVisible()
  // his own row does not open
  await page.getByRole('cell', { name: /محمود/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByLabel('الأنظمة والأصناف').selectOption('edit')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/rest/v1/user_permissions',
      body: { user_id: '44444444-4444-4444-8444-444444444441', module: 'systems', level: 'edit' },
    })
  expect(sent.filter((s) => s.path === '/rest/v1/user_permissions')).toHaveLength(1)
})

test('an ordinary user has no users page', async ({ page }) => {
  await mockApi(page, { user: [{ module: 'customers', level: 'edit' }] })
  await signIn(page, 'users')
  await expect(page.getByRole('heading', { name: 'مفيش صلاحية للصفحة دي' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'المستخدمين' })).toHaveCount(0)
})

test('first sign-in with a temporary password asks for a new one', async ({ page }) => {
  const sent = await mockApi(page, { mustChange: true })
  await page.goto('./#/')
  await page.getByPlaceholder('name@company.com').fill('admin@test.local')
  await page.locator('input[type="password"]').fill('temp12345')
  await page.getByRole('button', { name: 'دخول' }).click()
  await expect(page.getByRole('heading', { name: 'اختار كلمة سر جديدة' })).toBeVisible()
  await page.getByLabel('كلمة السر الجديدة').fill('my-own-pass')
  await page.getByLabel('اكتبها تاني').fill('my-own-pass')
  await page.getByRole('button', { name: 'حفظ كلمة السر' }).click()
  // only the sign-in service gets the new password: the database clears the flag by itself
  await expect.poll(() => sent).toContainEqual(expect.objectContaining({ method: 'PUT', path: '/auth/v1/user' }))
  expect(sent.filter((s) => s.path.startsWith('/rest/'))).toHaveLength(0)
})

const SAID_ID = '44444444-4444-4444-8444-444444444441'

test("the admin sets a temporary password and ends the person's session", async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByRole('button', { name: 'إعادة كلمة السر' }).click()
  await expect(page.getByLabel('اطرد الشخص من جلسته دلوقتي')).toBeChecked()
  await page.getByLabel('كلمة سر مؤقتة').fill('short')
  await page.getByRole('button', { name: 'غيّر كلمة السر' }).click()
  await expect(page.getByText('كلمة السر لازم 8 حروف أو أرقام على الأقل')).toBeVisible()
  await page.getByLabel('كلمة سر مؤقتة').fill('temp12345')
  await page.getByRole('button', { name: 'غيّر كلمة السر' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/functions/v1/manage-user',
      body: { action: 'reset_password', id: SAID_ID, password: 'temp12345', sign_out: true },
    })
})

test('the admin can leave the person signed in when resetting', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByRole('button', { name: 'إعادة كلمة السر' }).click()
  await page.getByLabel('اطرد الشخص من جلسته دلوقتي').uncheck()
  await page.getByLabel('كلمة سر مؤقتة').fill('temp12345')
  await page.getByRole('button', { name: 'غيّر كلمة السر' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({
      method: 'POST',
      path: '/functions/v1/manage-user',
      body: { action: 'reset_password', id: SAID_ID, password: 'temp12345', sign_out: false },
    })
})

test('the admin deletes an account after confirming', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByRole('button', { name: 'مسح الحساب' }).click()
  expect(sent.filter((s) => s.path === '/functions/v1/manage-user')).toHaveLength(0)
  await page.getByRole('button', { name: 'مسح نهائي' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect
    .poll(() => sent)
    .toContainEqual({ method: 'POST', path: '/functions/v1/manage-user', body: { action: 'delete', id: SAID_ID } })
})

test('an account named on records is refused and the admin is told to disable it', async ({ page }) => {
  await mockApi(page, { manageError: 'has_records' })
  await signIn(page, 'users')
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByRole('button', { name: 'مسح الحساب' }).click()
  await page.getByRole('button', { name: 'مسح نهائي' }).click()
  await expect(page.getByRole('alert')).toContainText('عطّله بدل المسح')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the admin lets a user see the materials without prices, which also stops him changing quotes', async ({
  page,
}) => {
  const sent = await mockApi(page)
  await signIn(page, 'users')
  await page.getByRole('button', { name: 'سعيد' }).click()
  await page.getByLabel('عروض الأسعار').selectOption('edit')
  await page.getByLabel('بيشوف إيه').selectOption({ label: 'الخامات بس' })
  await expect(page.getByLabel('عروض الأسعار')).toHaveValue('view')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(sent.find((s) => s.path === '/rest/v1/profiles')?.body).toMatchObject({ sees_prices: false })
  expect(sent.find((s) => s.path === '/rest/v1/user_permissions')?.body).toMatchObject({ level: 'view' })
})

test('a user without prices sees quantities everywhere and money nowhere', async ({ page }) => {
  await mockApi(page, {
    noPrices: true,
    user: [
      { module: 'quotes', level: 'edit' },
      { module: 'systems', level: 'view' },
    ],
  })
  await signIn(page, 'quotes')
  await expect(page.getByRole('link', { name: 'عرض 7' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'الإجمالي' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'عرض جديد' })).toHaveCount(0)
  await page.getByRole('link', { name: 'عرض 7' }).click()
  await expect(page.getByRole('row', { name: /حلق جرار/ })).toContainText('5')
  await expect(page.locator('main')).not.toContainText(/السعر|الإجمالي|القيمة/)
  await page.getByRole('link', { name: 'طباعة / PDF' }).click()
  await expect(page.getByRole('article')).toContainText('كشف خامات')
  await expect(page.getByRole('button', { name: 'نسخة العميل' })).toHaveCount(0)
  await page.goto('./#/items')
  await expect(page.getByPlaceholder('دوّر بالكود أو الاسم')).toBeVisible()
  await expect(page.getByRole('button', { name: 'البطاقة' })).toHaveCount(0)
})
