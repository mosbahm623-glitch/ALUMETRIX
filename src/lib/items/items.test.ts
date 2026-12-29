import { describe, expect, it } from 'vitest'
import { emptyItemForm, itemErrorText, itemRow, listPrice, type Item, type ItemForm } from './items'
import { emptyPriceForm, ONE_PRICE, otherPrices, priceRows, type Price } from './prices'
import { changeLines } from './changes'

const form: ItemForm = {
  name: 'حلق',
  categoryId: 'c1',
  purchaseUnitId: 'u-bar',
  otherUnit: true,
  usageUnitId: 'u-m',
  factor: '6',
  barLength: '6',
  weight: '1.25',
  isActive: true,
  variesByColor: false,
  defaultSupplierId: '',
}

describe('itemRow', () => {
  it('builds the row with both units and the factor', () => {
    expect(itemRow(form, true)).toEqual({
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
    expect(itemRow({ ...form, barLength: '', weight: '' }, true)).toMatchObject({
      row: { bar_length_mm: null, weight_kg_per_m: null },
    })
  })
  it('the bar length is typed in metres and kept in millimetres', () => {
    const bar = (barLength: string) => itemRow({ ...form, barLength }, true)
    expect(bar('5.8')).toMatchObject({ row: { bar_length_mm: 5800 } })
    expect(bar('٦٫٥')).toMatchObject({ row: { bar_length_mm: 6500 } })
    expect(bar('1.001')).toMatchObject({ row: { bar_length_mm: 1001 } })
    for (const wrong of ['0', '-6', 'x']) expect(bar(wrong)).toHaveProperty('error')
    expect(emptyItemForm({ bar_length_mm: 5800, conversion_factor: 1 } as Item).barLength).toBe('5.8')
  })
  it('needs a category and both units', () => {
    expect(itemRow({ ...form, categoryId: '' }, true)).toEqual({ error: 'اختار التصنيف' })
    expect(itemRow({ ...form, purchaseUnitId: '' }, true)).toEqual({ error: 'اختار الوحدة' })
    expect(itemRow({ ...form, usageUnitId: '' }, true)).toEqual({ error: 'اختار وحدة الاستخدام' })
  })
  it('refuses a factor that is not above zero', () => {
    expect(itemRow({ ...form, factor: '0' }, true)).toEqual({ error: 'معامل التحويل لازم يكون رقم أكبر من صفر' })
  })
  it('a factor left empty waits to be set, and is never taken as 1', () => {
    expect(emptyItemForm().factor).toBe('')
    expect(itemRow({ ...form, factor: ' ' }, true)).toMatchObject({ row: { conversion_factor: null } })
    expect(itemRow({ ...form, factor: 'x' }, true)).toHaveProperty('error')
    expect(itemRow({ ...form, factor: '', usageUnitId: 'u-bar' }, true)).toHaveProperty('error')
    const waiting = { conversion_factor: null, purchase_unit_id: 'a', usage_unit_id: 'b' } as Item
    expect(emptyItemForm(waiting)).toMatchObject({ factor: '', otherUnit: true })
  })
  it('used in the unit it is bought in: nothing more is asked for', () => {
    expect(itemRow({ ...form, otherUnit: false, usageUnitId: '', factor: '' }, true)).toMatchObject({
      row: { purchase_unit_id: 'u-bar', usage_unit_id: 'u-bar', conversion_factor: 1 },
    })
  })
  it('an item that is not a bar has no length or weight', () => {
    expect(itemRow({ ...form, barLength: 'x' }, false)).toMatchObject({
      row: { bar_length_mm: null, weight_kg_per_m: null },
    })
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

describe('priceRows', () => {
  const base = { ...emptyPriceForm('2026-12-08'), note: ' مبدئي ' }
  const row = {
    valid_from: '2026-12-08',
    note: 'مبدئي',
    supplier_id: null,
    includes_tax: false,
    tax_id: null,
  }
  it('needs a price that is a number', () => {
    expect(priceRows(false, base)).toEqual({ error: 'اكتب السعر' })
    expect(priceRows(false, { ...base, prices: { [ONE_PRICE]: 'abc' } })).toEqual({ error: 'السعر لازم يكون رقم' })
  })
  it('one price for an item not priced by colour, ignoring any colour typed before', () => {
    expect(priceRows(false, { ...base, prices: { [ONE_PRICE]: '250.5', k1: '9' } })).toEqual({
      rows: [{ ...row, price: 250.5, color_id: null }],
    })
  })
  it('a row for each colour typed, with the same day and note, and none for an empty one', () => {
    expect(priceRows(true, { ...base, prices: { k1: '235', k2: '٢٦٥', k3: ' ', [ONE_PRICE]: '1' } })).toEqual({
      rows: [
        { ...row, price: 235, color_id: 'k1' },
        { ...row, price: 265, color_id: 'k2' },
      ],
    })
    expect(priceRows(true, base)).toEqual({ error: 'اكتب سعر لون واحد على الأقل' })
  })
  it('needs a start day, and the tax when the price has tax inside', () => {
    const priced = { ...base, prices: { [ONE_PRICE]: '10' } }
    expect(priceRows(false, { ...priced, validFrom: '' })).toEqual({ error: 'اختار تاريخ بداية السعر' })
    expect(priceRows(false, { ...priced, includesTax: true })).toEqual({ error: 'اختار الضريبة اللي جوه السعر' })
    expect(priceRows(false, { ...priced, includesTax: true, taxId: 't1' })).toMatchObject({
      rows: [{ includes_tax: true, tax_id: 't1' }],
    })
  })
})

describe('otherPrices', () => {
  it('leaves out the prices in force, so none is listed twice', () => {
    const all = [{ id: 'new' }, { id: 'old' }] as Price[]
    expect(otherPrices(all, [{ price_id: 'new' }]).map((p) => p.id)).toEqual(['old'])
  })
})

describe('changeLines', () => {
  it('shows old and new values and leaves ids out', () => {
    expect(
      changeLines({ changes: { name: ['أ', 'ب'], category_id: ['x', 'y'], conversion_factor: [6, 6.5] } }),
    ).toEqual(['الاسم: أ ← ب', 'معامل التحويل: 6 ← 6.5'])
  })
  it('shows a bar length in metres', () => {
    expect(changeLines({ changes: { bar_length_mm: [null, 5800] } })).toEqual(['طول العود: — ← 5.8 متر'])
  })
})
