import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

const PAGES = ['customers', 'systems', 'models', 'items', 'quotes', 'users', 'settings']

test('on a phone no page and no table scrolls sideways, so every column and total shows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page)
  await signIn(page, 'home')
  const sideways = () =>
    page.evaluate(() => ({
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      tables: [...document.querySelectorAll('.table-wrap')].map((w) => w.scrollWidth - w.clientWidth),
    }))
  for (const name of PAGES) {
    await page.evaluate((h) => (location.hash = `#/${h}`), name)
    await expect(page.locator('.content h1, .content h2').first()).toBeVisible()
    const s = await sideways()
    expect(s.page, name).toBe(0)
    expect(Math.max(0, ...s.tables), name).toBe(0)
  }
  await page.evaluate(() => (location.hash = '#/quotes'))
  await page
    .getByRole('link', { name: /عرض \d+/ })
    .first()
    .click()
  await expect(page.getByText('الإجمالي شامل الضريبة')).toBeVisible()
  expect(Math.max(0, ...(await sideways()).tables)).toBe(0)
})
