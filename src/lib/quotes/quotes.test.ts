import { describe, expect, it } from 'vitest'
import {
  lineChange,
  lineErrorText,
  lineRow,
  lineValue,
  pdfFileName,
  quoteRow,
  printRow,
  quoteTitle,
  quoteTotal,
  versionErrorText,
  type QuoteForm,
} from './quotes'

const form: QuoteForm = {
  customerId: 'c1',
  windowName: ' شباك جرار ',
  width: '150',
  height: '120',
  count: '2',
  sashes: '',
  notes: ' ',
  modelId: '',
}

describe('quoteRow', () => {
  it('builds the row', () => {
    expect(quoteRow(form)).toEqual({
      row: {
        customer_id: 'c1',
        window_name: 'شباك جرار',
        width_cm: 150,
        height_cm: 120,
        window_count: 2,
        sash_count: null,
        notes: null,
        model_id: null,
      },
    })
  })
  it('takes the number of leaves, and refuses one that is not a whole number from 1 to 12', () => {
    expect(quoteRow({ ...form, sashes: '3' })).toMatchObject({ row: { sash_count: 3 } })
    for (const sashes of ['0', '2.5', '13', 'x'])
      expect(quoteRow({ ...form, sashes })).toEqual({ error: 'عدد الضلف لازم يكون رقم صحيح من 1 لحد 12' })
  })
  it('keeps the chosen model', () => {
    expect(quoteRow({ ...form, modelId: 'm1' })).toMatchObject({ row: { model_id: 'm1' } })
  })
  it('lets the size be empty and the count default to one', () => {
    expect(quoteRow({ ...form, width: '', height: '', count: '' })).toMatchObject({
      row: { width_cm: null, height_cm: null, window_count: 1 },
    })
  })
  it('needs a customer and a window name', () => {
    expect(quoteRow({ ...form, customerId: '' })).toEqual({ error: 'اختار العميل' })
    expect(quoteRow({ ...form, windowName: ' ' })).toEqual({ error: 'اكتب اسم الشباك' })
  })
  it('refuses a count that is not a whole number', () => {
    expect(quoteRow({ ...form, count: '1.5' })).toEqual({ error: 'العدد لازم يكون رقم صحيح' })
  })
})

describe('lineRow', () => {
  const form = { materialId: 'm1', quantity: '5.4', colorId: '', supplierId: '' }
  it('needs an item and a quantity above zero', () => {
    expect(lineRow('q1', { ...form, materialId: '' })).toEqual({ error: 'اختار الصنف' })
    expect(lineRow('q1', { ...form, quantity: '0' })).toEqual({ error: 'اكتب الكمية' })
  })
  it('sends no price: the database takes it from the price list', () => {
    expect(lineRow('q1', form)).toEqual({
      row: { quote_id: 'q1', material_id: 'm1', quantity: 5.4, color_id: null, supplier_id: null },
    })
  })
  it('sends the colour and the supplier when they were chosen', () => {
    expect(lineRow('q1', { ...form, colorId: 'k1', supplierId: 's1' })).toMatchObject({
      row: { color_id: 'k1', supplier_id: 's1' },
    })
  })
})

describe('quoteTotal', () => {
  const q = { net_total: 100, tax_total: 14 }
  it('adds the tax unless the quote shows prices before tax only', () => {
    expect(quoteTotal({ ...q, price_display: 'net_plus_tax' })).toBe(114)
    expect(quoteTotal({ ...q, price_display: 'gross' })).toBe(114)
    expect(quoteTotal({ ...q, price_display: 'net_only' })).toBe(100)
  })
})

describe('lineValue', () => {
  it('adds the tax to the line only in the all-prices-include-tax mode', () => {
    const taxes = [{ name: 'VAT', rate: 14, base: 100, amount: 14 }]
    expect(lineValue({ price_display: 'gross' }, { net_amount: 100 }, taxes)).toBeCloseTo(114)
    expect(lineValue({ price_display: 'net_plus_tax' }, { net_amount: 100 }, taxes)).toBe(100)
  })
})

describe('lineErrorText', () => {
  it('explains the reason in plain words', () => {
    expect(lineErrorText('choose a colour')).toContain('اللون')
    expect(lineErrorText('choose a supplier')).toContain('المورد')
    expect(lineErrorText('something else')).toBe('ما اتضافتش، جرّب تاني')
  })
})

describe('lineChange', () => {
  const line = { list_price: 180 }
  it('needs a reason for a price other than the list price', () => {
    expect(lineChange(line, { quantity: '2', price: '170', reason: '' })).toEqual({ error: 'اكتب سبب تغيير السعر' })
  })
  it('keeps the reason with a changed price', () => {
    expect(lineChange(line, { quantity: '2', price: '170', reason: ' خصم ' })).toEqual({
      row: { quantity: 2, price: 170, price_reason: 'خصم' },
    })
  })
  it('drops the reason when the price is back to the list price', () => {
    expect(lineChange(line, { quantity: '2', price: '180', reason: 'old' })).toEqual({
      row: { quantity: 2, price: 180, price_reason: null },
    })
  })
})

describe('quoteTitle', () => {
  it('shows the version only from the second one', () => {
    expect(quoteTitle({ number: 7, version: 1 })).toBe('عرض 7')
    expect(quoteTitle({ number: 7, version: 2 })).toBe('عرض 7 (نسخة 2)')
  })
})

describe('versionErrorText', () => {
  it('names the reason the database gave', () => {
    expect(versionErrorText('material is stopped')).toContain('متوقفة')
    expect(versionErrorText('item has no conversion factor')).toContain('معامل تحويل')
    expect(versionErrorText('material has no price')).toContain('ملهاش سعر')
    expect(versionErrorText('duplicate key value')).toContain('نسخة مسودة')
  })
})

describe('printRow', () => {
  const q = { window_name: 'شباك', width_cm: 150, height_cm: 120, window_count: 2, net_total: 1000, tax_total: 140 }
  it('shows the work with its size, count, unit price and total, without any material', () => {
    expect(printRow({ ...q, price_display: 'net_plus_tax' })).toEqual({
      name: 'شباك',
      size: '150 × 120 سم',
      count: 2,
      unit: 500,
      total: 1000,
    })
  })
  it('in the all-prices-include-tax mode the row carries the tax', () => {
    expect(printRow({ ...q, price_display: 'gross' })).toMatchObject({ unit: 570, total: 1140 })
  })
  it('leaves the size empty when it was not written', () => {
    expect(printRow({ ...q, width_cm: null, price_display: 'net_only' }).size).toBe('')
  })
})

describe('pdfFileName', () => {
  it('names the file by the quote with no brackets', () => {
    expect(pdfFileName({ number: 12, version: 1 })).toBe('عرض 12.pdf')
    expect(pdfFileName({ number: 12, version: 2 })).toBe('عرض 12 نسخة 2.pdf')
    expect(pdfFileName({ number: 12, version: 1 }, 'خامات بس')).toBe('عرض 12 - خامات بس.pdf')
  })
})
