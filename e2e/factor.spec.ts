import { expect, test } from '@playwright/test'
import { mockApi, signIn } from './mockApi'

test('an item with no factor says so, stays out of quotes, and takes its factor from its screen', async ({ page }) => {
  const sent = await mockApi(page, { noFactor: true })
  await signIn(page, 'items')
  await expect(page.getByRole('cell', { name: /محتاج معامل تحويل/ })).toBeVisible()
  await page.getByRole('button', { name: 'تعديل', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const factor = dialog.getByLabel('كام وحدة استخدام في كل عود')
  await expect(factor).toHaveValue('')
  await expect(dialog.getByLabel('طول العود (متر)')).toHaveValue('6')
  await factor.fill('6')
  await dialog.getByRole('button', { name: 'حفظ' }).click()
  await expect
    .poll(() => sent[0])
    .toMatchObject({ path: '/rest/v1/materials', body: { conversion_factor: 6, bar_length_mm: 6000 } })
  await page.goto('./#/quotes/q1')
  await expect(page.getByLabel('الصنف')).toBeVisible()
  await expect(page.getByLabel('الصنف').locator('optgroup')).toHaveCount(0)
})
