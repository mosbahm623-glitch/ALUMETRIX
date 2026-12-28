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

test('the number of leaves is filled from the model and can be changed on the quote', async ({ page }) => {
  const sent = await mockApi(page)
  await signIn(page, 'quotes/q1')
  await page.getByRole('button', { name: 'تعديل البيانات' }).click()
  const leaves = page.getByLabel('عدد الضلف (للرسمة)')
  await expect(leaves).toHaveValue('')
  await page.getByLabel('الموديل (اختياري)').selectOption({ index: 1 })
  await expect(leaves).toHaveValue('2')
  await leaves.fill('13')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect(page.getByText('عدد الضلف لازم يكون رقم صحيح من 1 لحد 12')).toBeVisible()
  expect(sent).toHaveLength(0)
  await leaves.fill('4')
  await page.getByRole('button', { name: 'حفظ' }).click()
  await expect.poll(() => sent[0]).toMatchObject({ method: 'PATCH', path: '/rest/v1/quotes', body: { sash_count: 4 } })
})
