import { describe, expect, it } from 'vitest'
import { emptyModelForm, modelRow, rangeText, type ModelForm } from './models'

const ok: ModelForm = {
  ...emptyModelForm(),
  systemId: 's',
  productTypeId: 't',
  openingTypeId: 'o',
  name: ' سحاب ضلفتين ',
  sashCount: '2',
  minWidth: '100',
  maxWidth: '300',
  features: [
    { name: ' زجاج ', value: ' مزدوج ' },
    { name: '', value: 'x' },
  ],
}

describe('modelRow', () => {
  it('builds the row: trimmed, empty sizes as null, blank properties dropped', () => {
    expect(modelRow(ok)).toEqual({
      row: {
        system_id: 's',
        product_type_id: 't',
        opening_type_id: 'o',
        name: 'سحاب ضلفتين',
        sash_count: 2,
        description: null,
        min_width_cm: 100,
        max_width_cm: 300,
        min_height_cm: null,
        max_height_cm: null,
        features: [{ name: 'زجاج', value: 'مزدوج' }],
        is_active: true,
      },
    })
  })
  it('needs system, type, opening method and name', () => {
    expect(modelRow({ ...ok, systemId: '' })).toEqual({ error: 'اختار نظام القطاعات' })
    expect(modelRow({ ...ok, productTypeId: '' })).toEqual({ error: 'اختار النوع: شباك أو باب' })
    expect(modelRow({ ...ok, openingTypeId: '' })).toEqual({ error: 'اختار طريقة الفتح' })
    expect(modelRow({ ...ok, name: ' ' })).toEqual({ error: 'اكتب اسم الموديل' })
  })
  it('checks sashes and sizes', () => {
    expect(modelRow({ ...ok, sashCount: '0' })).toHaveProperty('error')
    expect(modelRow({ ...ok, sashCount: '1.5' })).toHaveProperty('error')
    expect(modelRow({ ...ok, minHeight: 'abc' })).toEqual({ error: 'المقاسات لازم تكون أرقام' })
    expect(modelRow({ ...ok, minWidth: '400' })).toEqual({ error: 'أقل عرض أكبر من أقصى عرض' })
    expect(modelRow({ ...ok, minHeight: '9', maxHeight: '5' })).toEqual({ error: 'أقل ارتفاع أكبر من أقصى ارتفاع' })
  })
})

describe('rangeText', () => {
  it('words a size range', () => {
    expect(rangeText(100, 300)).toBe('100 – 300 سم')
    expect(rangeText(100, null)).toBe('من 100 سم')
    expect(rangeText(null, 300)).toBe('حتى 300 سم')
    expect(rangeText(null, null)).toBe('')
  })
})
