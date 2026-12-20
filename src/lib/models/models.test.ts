import { describe, expect, it } from 'vitest'
import { emptyModelForm, modelRow, type ModelForm } from './models'

const ok: ModelForm = {
  ...emptyModelForm(),
  systemId: 's',
  productTypeId: 't',
  openingTypeId: 'o',
  name: ' سحاب ضلفتين ',
}

describe('modelRow', () => {
  it('builds the row: trimmed name, empty description as null', () => {
    expect(modelRow(ok)).toEqual({
      row: {
        system_id: 's',
        product_type_id: 't',
        opening_type_id: 'o',
        name: 'سحاب ضلفتين',
        description: null,
        is_active: true,
      },
    })
  })

  it.each([
    ['systemId', 'اختار نظام القطاعات'],
    ['productTypeId', 'اختار نوع المنتج'],
    ['openingTypeId', 'اختار طريقة الفتح'],
    ['name', 'اكتب اسم الموديل'],
  ] as const)('needs %s', (key, error) => {
    expect(modelRow({ ...ok, [key]: '' })).toEqual({ error })
  })
})
