import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

const DRAWING = 'رسمة شباك سحاب 150 × 120 سم'

test('the quote page, its printed sheet and the customer link show the same drawing', async ({ page }) => {
  await mockApi(page, { model: true })
  await signIn(page, 'quotes/q1')
  const drawing = page.getByRole('img', { name: DRAWING })
  await expect(drawing).toBeVisible()
  const markup = await drawing.innerHTML()
  await page.goto('./#/quotes/q1/print')
  await expect(page.getByRole('article').getByRole('img', { name: DRAWING })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  expect(await drawing.innerHTML()).toBe(markup)
  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#/share/e2etoken')
  await expect(page.getByRole('button', { name: 'تحميل PDF' })).toBeVisible()
  expect(await drawing.innerHTML()).toBe(markup)
})

test('a quote with no model gets a general drawing, and one with no size either gets none', async ({ page }) => {
  await mockApi(page)
  await signIn(page, 'quotes/q1')
  await expect(page.getByRole('img', { name: 'رسمة 150 × 120 سم' })).toBeVisible()

  const second = await page.context().newPage()
  await mockApi(second, { noSize: true })
  await second.goto('./#/quotes/q1')
  await expect(second.getByRole('heading', { name: 'عرض 7' })).toBeVisible()
  await expect(second.getByRole('img', { name: /رسمة/ })).toHaveCount(0)
})
