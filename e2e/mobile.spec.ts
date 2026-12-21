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

test('a draft quote and its print preview fit a phone even with long item names, and numbers typed in Arabic digits are accepted', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const sent = await mockApi(page)
  await signIn(page, 'quotes')
  await page
    .getByRole('link', { name: /عرض \d+/ })
    .first()
    .click()
  await page.getByLabel('الصنف').selectOption('m1')
  await page.getByLabel('الصنف').evaluate((el) => {
    const o = document.createElement('option')
    o.textContent = 'S-100 · حلق جرار ألوميتال سماكة مضاعفة للشبابيك الكبيرة (250 / عود)'
    el.appendChild(o)
  })
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  expect(await width()).toBeLessThanOrEqual(390)
  await page.getByLabel(/الكمية/).fill('٣')
  await page.getByRole('button', { name: 'إضافة' }).click()
  await expect.poll(() => JSON.stringify(sent)).toContain('"quantity":3')
  await page.evaluate(() => (location.hash = `${location.hash}/print`))
  await expect(page.locator('.sheet')).toBeVisible()
  expect(await width()).toBeLessThanOrEqual(390)
})

test('the item library on a phone keeps its card and edit buttons in view with a long code and name', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page, { longItem: true })
  await signIn(page, 'items')
  const wrap = page.locator('.table-wrap')
  await expect(wrap.getByRole('cell', { name: /ALU-SLIDING/ })).toBeVisible()
  expect(await wrap.evaluate((w) => w.scrollWidth - w.clientWidth)).toBe(0)
  const box = await page.getByRole('button', { name: 'البطاقة' }).boundingBox()
  expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true)
})

test('on a phone short words and numbers in the tables are never broken in the middle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page, { longItem: true, issued: true })
  await signIn(page, 'quotes')
  // each stays on one line: the text's own box has one row of lines, not two
  const oneLine = async (text: string | RegExp) => {
    const rows = await page
      .locator('.table-wrap')
      .getByText(text)
      .first()
      .evaluate((e) => {
        const r = document.createRange()
        r.selectNodeContents(e)
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size
      })
    expect(rows, String(text)).toBe(1)
  }
  await oneLine('معتمد')
  await oneLine('الإجمالي')
  await page.evaluate(() => (location.hash = '#/items'))
  await expect(page.locator('.content h1, .content h2').first()).toBeVisible()
  await oneLine('التصنيف')
  await oneLine('البطاقة')
})

test('on the narrowest phones nothing sticks out of the screen: header buttons and pages stay inside', async ({
  page,
}) => {
  await mockApi(page, { longItem: true })
  await page.setViewportSize({ width: 320, height: 800 })
  await signIn(page, 'home')
  for (const name of PAGES) {
    await page.evaluate((h) => (location.hash = `#/${h}`), name)
    await expect(page.locator('.content h1, .content h2').first()).toBeVisible()
    const sticking = await page.evaluate(() => {
      const width = document.documentElement.clientWidth
      const outside = [...document.querySelectorAll('body *')].filter((e) => {
        const b = e.getBoundingClientRect()
        return b.width > 0 && (b.right > width + 1 || b.left < -1) && !e.closest('.table-wrap, .sidebar, svg')
      })
      return { page: document.documentElement.scrollWidth - width, outside: outside.map((e) => e.className) }
    })
    expect(sticking, name).toEqual({ page: 0, outside: [] })
  }
  // the closed side menu is out of sight for good: not reachable, not part of the page
  await expect(page.locator('.sidebar')).toBeHidden()
})
