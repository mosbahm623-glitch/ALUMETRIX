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
  await expect(page.getByRole('cell', { name: 'القطاعات والأصناف' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'العملاء (عرض)' })).toBeVisible()
  // his own row does not open
  await page.getByRole('cell', { name: /محمود/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('cell', { name: 'سعيد' }).click()
  await page.getByLabel('القطاعات والأصناف').selectOption('edit')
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
