import { describe, expect, it } from 'vitest'
import { emptyItemForm, firstPrice, itemErrorText, itemRow, listPrice, priceRow, type ItemForm } from './items'
import { changeLines } from './changes'

const form: ItemForm = {
  name: 'حلق',
  categoryId: 'c1',
  purchaseUnitId: 'u-bar',
  usageUnitId: 'u-m',
  factor: '6',
  barLength: '6000',
  weight: '1.25',
  isActive: true,
  variesByColor: false,
  defaultSupplierId: '',
}

describe('itemRow', () => {
  it('builds the row with both units and the factor', () => {
    expect(itemRow(form)).toEqual({
      row: {
        name: 'حلق',
        category_id: 'c1',
        purchase_unit_id: 'u-bar',
        usage_unit_id: 'u-m',
        conversion_factor: 6,
        bar_length_mm: 6000,
        weight_kg_per_m: 1.25,
        is_active: true,
        price_varies_by_color: false,
        default_supplier_id: null,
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

describe('listPrice', () => {
  const i = { current_price: 250, purchase_unit: 'عود', price_color: null, price_is_base: null }
  it('shows the price for its unit, and nothing when there is none', () => {
    expect(listPrice(i)).toEqual({ text: '250.00 / عود', note: null })
    expect(listPrice({ ...i, current_price: null })).toBeNull()
  })
  it('names the colour, and says when it is the lowest and not the base one', () => {
    expect(listPrice({ ...i, price_color: 'أبيض', price_is_base: true })?.note).toBe('أبيض')
    expect(listPrice({ ...i, price_color: 'أسود', price_is_base: false })?.note).toBe('أقل سعر: أسود')
  })
})

describe('itemErrorText', () => {
  it('says what to do when the category has no prefix', () => {
    expect(itemErrorText('category has no code prefix')).toContain('الإعدادات')
    expect(itemErrorText('other')).toBe('ما اتحفظش، جرّب تاني')
  })
})

describe('priceRow', () => {
  const plain = { id: 'm1', price_varies_by_color: false }
  const priceForm = {
    price: '250.5',
    validFrom: '2026-12-08',
    note: ' ',
    colorId: 'k1',
    supplierId: '',
    includesTax: false,
    taxId: '',
  }
  it('needs a price that is a number', () => {
    expect(priceRow(plain, { ...priceForm, price: 'abc' })).toEqual({ error: 'اكتب السعر' })
  })
  it('builds a general price, ignoring the colour for an item not priced by colour', () => {
    expect(priceRow(plain, priceForm)).toEqual({
      row: {
        material_id: 'm1',
        price: 250.5,
        valid_from: '2026-12-08',
        note: null,
        color_id: null,
        supplier_id: null,
        includes_tax: false,
        tax_id: null,
      },
    })
  })
  it('needs a colour for an item priced by colour', () => {
    const coloured = { id: 'm1', price_varies_by_color: true }
    expect(priceRow(coloured, { ...priceForm, colorId: '' })).toEqual({
      error: 'الصنف ده سعره بيختلف باللون: اختار اللون',
    })
    expect(priceRow(coloured, { ...priceForm, supplierId: 's1' })).toMatchObject({
      row: { color_id: 'k1', supplier_id: 's1' },
    })
  })
  it('a price with tax inside needs the tax', () => {
    expect(priceRow(plain, { ...priceForm, includesTax: true })).toEqual({ error: 'اختار الضريبة اللي جوه السعر' })
    expect(priceRow(plain, { ...priceForm, includesTax: true, taxId: 't1' })).toMatchObject({
      row: { includes_tax: true, tax_id: 't1' },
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

describe('firstPrice', () => {
  it('is nothing when the price is left empty', () => {
    expect(firstPrice('  ', '2026-12-21')).toBeNull()
  })
  it('checks the price like any other price', () => {
    expect(firstPrice('abc', '2026-12-21')).toEqual({ error: 'اكتب السعر' })
    expect(firstPrice('250', '')).toEqual({ error: 'اختار تاريخ بداية السعر' })
  })
  it('is a general price from the chosen day, for the item filled in later', () => {
    expect(firstPrice('250', '2026-12-21')).toEqual({
      row: {
        material_id: '',
        price: 250,
        valid_from: '2026-12-21',
        note: null,
        color_id: null,
        supplier_id: null,
        includes_tax: false,
        tax_id: null,
      },
    })
  })
})
