import { describe, expect, it } from 'vitest'
import { emptyItemForm, itemRow, priceRow, type ItemForm } from './items'
import { changeLines } from './changes'

const form: ItemForm = {
  code: ' S-100 ',
  name: 'حلق',
  categoryId: 'c1',
  purchaseUnitId: 'u-bar',
  usageUnitId: 'u-m',
  factor: '6',
  barLength: '6000',
  weight: '1.25',
  isActive: true,
}

describe('itemRow', () => {
  it('builds the row with both units and the factor', () => {
    expect(itemRow(form)).toEqual({
      row: {
        code: 'S-100',
        name: 'حلق',
        category_id: 'c1',
        purchase_unit_id: 'u-bar',
        usage_unit_id: 'u-m',
        conversion_factor: 6,
        bar_length_mm: 6000,
        weight_kg_per_m: 1.25,
        is_active: true,
      },
    })
  })
  it('bar length and weight are optional', () => {
    expect(itemRow({ ...form, barLength: '', weight: '' })).toMatchObject({
      row: { bar_length_mm: null, weight_kg_per_m: null },
    })
  })
  it('needs a category and both units', () => {
    expect(itemRow({ ...form, categoryId: '' })).toEqual({ error: 'اختار التصنيف' })
    expect(itemRow({ ...form, purchaseUnitId: '' })).toEqual({ error: 'اختار وحدة الشراء' })
    expect(itemRow({ ...form, usageUnitId: '' })).toEqual({ error: 'اختار وحدة الاستخدام' })
  })
  it('refuses a factor that is not above zero', () => {
    expect(itemRow({ ...form, factor: '0' })).toEqual({ error: 'معامل التحويل لازم يكون رقم أكبر من صفر' })
  })
  it('starts a new item with factor 1', () => {
    expect(emptyItemForm().factor).toBe('1')
  })
})

describe('priceRow', () => {
  it('needs a price that is a number', () => {
    expect(priceRow('m1', { price: 'abc', validFrom: '2026-12-08', note: '' })).toEqual({ error: 'اكتب السعر' })
  })
  it('builds the row', () => {
    expect(priceRow('m1', { price: '250.5', validFrom: '2026-12-08', note: ' ' })).toEqual({
      row: { material_id: 'm1', price: 250.5, valid_from: '2026-12-08', note: null },
    })
  })
})

describe('changeLines', () => {
  it('shows old and new values and leaves ids out', () => {
    expect(
      changeLines({ changes: { name: ['أ', 'ب'], category_id: ['x', 'y'], conversion_factor: [6, 6.5] } }),
    ).toEqual(['الاسم: أ ← ب', 'معامل التحويل: 6 ← 6.5'])
  })
})
