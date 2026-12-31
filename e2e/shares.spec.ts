import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('the factory makes a link for an issued quote', async ({ page }) => {
  const sent = await mockApi(page, { issued: true })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'رابط للعميل' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('لسه مفيش رابط للعميل')).toBeVisible()
  await dialog.getByRole('button', { name: 'عمل رابط', exact: true }).click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'POST', path: '/rest/v1/rpc/create_quote_share', body: { p_quote: 'q1' } }])
})

test('a live link shows its address and end day, and can be stopped or replaced', async ({ page }) => {
  const sent = await mockApi(page, { issued: true, share: 'live' })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'رابط للعميل' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('الرابط شغال لحد 31-01-2030')).toBeVisible()
  await expect(dialog.getByLabel('رابط العميل')).toHaveValue(/\/ALUMETRIX\/#\/share\/e2etoken$/)
  await dialog.getByRole('button', { name: 'إيقاف الرابط' }).click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'POST', path: '/rest/v1/rpc/revoke_quote_share', body: { p_quote: 'q1' } }])
  await dialog.getByRole('button', { name: /عمل رابط جديد/ }).click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ path: '/rest/v1/rpc/create_quote_share', body: { p_quote: 'q1' } })
})

test('an ended link says so and offers a new one', async ({ page }) => {
  await mockApi(page, { issued: true, share: 'ended' })
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'رابط للعميل' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('الرابط انتهى يوم 20-12-2026')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'نسخ الرابط' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /عمل رابط جديد/ })).toBeVisible()
})

test('a draft quote has no link button, and neither does a user who is not admin or owner', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('heading', { name: 'عرض 7' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'رابط للعميل' })).toHaveCount(0)
})

test('an ordinary user does not get the link button on an issued quote', async ({ page }) => {
  await mockApi(page, { issued: true, user: [{ module: 'quotes', level: 'edit' }] })
  await signIn(page, 'quotes/q1')
  await expect(page.getByText('العرض ده معتمد ومقفول')).toBeVisible()
  await expect(page.getByRole('button', { name: 'رابط للعميل' })).toHaveCount(0)
})

test('the customer opens the link with no sign-in and sees only the quote sheet', async ({ page }) => {
  await mockApi(page)
  await page.goto('./#/share/e2etoken')
  const sheet = page.getByRole('article', { name: 'عرض السعر' })
  await expect(sheet.getByRole('heading', { name: 'مصنع التجربة' })).toBeVisible()
  await expect(sheet.getByText('أحمد سمير').first()).toBeVisible()
  await expect(sheet.getByRole('cell', { name: 'شباك جرار ضلفتين' })).toBeVisible()
  await expect(sheet.getByText('1,368')).toBeVisible()
  await expect(page.getByRole('button', { name: 'تحميل PDF' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'تسجيل الخروج' })).toHaveCount(0)
  await expect(page.getByPlaceholder('name@company.com')).toHaveCount(0)
  await expect(page.locator('.sidebar, .topbar')).toHaveCount(0)
})

test('the customer downloads the quote as a real PDF', async ({ page }) => {
  await mockApi(page)
  // the name the page gives the file, read from the page itself: some systems cannot show Arabic file names
  await page.addInitScript(() => {
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      ;(window as unknown as { saved: string }).saved = this.download
      click.call(this)
    }
  })
  await page.goto('./#/share/e2etoken')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'تحميل PDF' }).click()
  const file = await download
  expect(await page.evaluate(() => (window as unknown as { saved: string }).saved)).toBe('عرض 7.pdf')
  const bytes = readFileSync((await file.path()) as string)
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(bytes.length).toBeGreaterThan(20_000)
  // one A4 page
  expect((bytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1)
})

test('on a phone the link page fits the screen and still gives the full A4 file', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page)
  await page.goto('./#/share/e2etoken')
  await expect(page.getByRole('button', { name: 'تحميل PDF' })).toBeVisible()
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(sideways).toBe(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'تحميل PDF' }).click()
  const bytes = readFileSync((await (await download).path()) as string)
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(/\/MediaBox\s*\[\s*0\s+0\s+595\.2\d+\s+841\.8\d+\s*\]/.test(bytes.toString('latin1'))).toBe(true)
})

test('a stopped or wrong link and an ended link tell the customer to ask for a new one', async ({ page }) => {
  await mockApi(page, { shared: 'missing' })
  await page.goto('./#/share/nope')
  await expect(page.getByText('الرابط ده مش شغال. اطلب من الشركة رابط جديد.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'تحميل PDF' })).toHaveCount(0)

  const second = await page.context().newPage()
  await mockApi(second, { shared: 'expired' })
  await second.goto('./#/share/old')
  await expect(second.getByText('الرابط ده انتهى. اطلب من الشركة رابط جديد.')).toBeVisible()
})

test('the settings page sets how many days a customer link stays open', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'settings')
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'رابط العميل' }) })
  const days = section.getByLabel('الرابط يفضل شغال كام يوم؟')
  await expect(days).toHaveValue('')
  await days.fill('0')
  await section.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByText('اكتب عدد أيام صحيح من 1 لحد 3650')).toBeVisible()
  await expect.poll(() => sent).toEqual([])
  await days.fill('30')
  await section.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent)
    .toEqual([{ method: 'PATCH', path: '/rest/v1/company_settings', body: { share_days: 30 } }])
})

/** A phone with a share window that remembers what it was given; the first tries may be refused. */
async function phoneShare(page: Page, refusals: number) {
  await page.addInitScript((n) => {
    const w = window as unknown as { shared: { name: string; type: string; size: number }[] }
    w.shared = []
    let left = n
    navigator.canShare = () => true
    navigator.share = async (data) => {
      if (left-- > 0) throw new DOMException('needs a press', 'NotAllowedError')
      const [f] = data!.files!
      w.shared.push({ name: f.name, type: f.type, size: f.size })
    }
    Object.defineProperty(navigator, 'standalone', { value: true })
  }, refusals)
}
const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: { name: string; type: string; size: number }[] }).shared)

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('the factory saves its own copy through the phone, also from the home screen where printing does nothing', async ({
    page,
  }) => {
    await phoneShare(page, 0)
    await mockApi(page)
    await signIn(page, 'quotes/q1/print')
    await page.getByRole('button', { name: 'خامات بالأسعار' }).click()
    await expect(page.getByRole('button', { name: 'طباعة' })).toHaveCount(0)
    await page.getByRole('button', { name: 'تحميل PDF' }).click()
    await expect.poll(async () => (await shared(page)).length).toBe(1)
    const [file] = await shared(page)
    expect(file).toMatchObject({ name: 'عرض 7 - خامات بالأسعار.pdf', type: 'application/pdf' })
    expect(file.size).toBeGreaterThan(20_000)
  })

  test('when the phone wants a new press, the button says the file is ready', async ({ page }) => {
    await phoneShare(page, 1)
    await mockApi(page)
    await signIn(page, 'quotes/q1/print')
    await page.getByRole('button', { name: 'تحميل PDF' }).click()
    await page.getByRole('button', { name: 'الملف جاهز، دوس عشان تحفظه' }).click()
    await expect.poll(async () => (await shared(page)).map((f) => f.name)).toEqual(['عرض 7.pdf'])
    await expect(page.getByRole('button', { name: 'تحميل PDF' })).toBeEnabled()
  })
})
