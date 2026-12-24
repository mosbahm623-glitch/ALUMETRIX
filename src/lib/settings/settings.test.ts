import { describe, expect, it } from 'vitest'
import { cleanRules, shareDaysValue, taxRow, wasteValue } from './settings'

describe('taxRow', () => {
  it('builds the row', () => {
    expect(taxRow({ name: ' VAT ', rate: '14', autoApply: true })).toEqual({
      row: { name: 'VAT', rate: 14, auto_apply: true },
    })
  })
  it('needs a name and a rate of zero or more', () => {
    expect(taxRow({ name: '', rate: '14', autoApply: true })).toEqual({ error: 'اكتب اسم الضريبة' })
    expect(taxRow({ name: 'x', rate: '-1', autoApply: true })).toEqual({ error: 'اكتب النسبة (رقم من صفر لفوق)' })
    expect(taxRow({ name: 'x', rate: '0', autoApply: false })).toMatchObject({ row: { rate: 0 } })
  })
})

describe('cleanRules', () => {
  it('keeps known rules once, in the order given', () => {
    expect(cleanRules(['lowest', 'default', 'lowest', 'made-up'])).toEqual(['lowest', 'default'])
  })
})

describe('wasteValue', () => {
  it('takes a percent from 0 to 100', () => {
    expect(wasteValue('7.5')).toEqual({ value: 7.5 })
    expect(wasteValue('0')).toEqual({ value: 0 })
    for (const bad of ['', '-1', '101', 'x']) expect('error' in wasteValue(bad)).toBe(true)
  })
})

describe('shareDaysValue', () => {
  it('empty means the link does not end by itself', () => {
    expect(shareDaysValue('')).toEqual({ value: null })
    expect(shareDaysValue('  ')).toEqual({ value: null })
  })
  it('takes a whole number of days', () => {
    expect(shareDaysValue('30')).toEqual({ value: 30 })
    expect(shareDaysValue('1')).toEqual({ value: 1 })
    expect(shareDaysValue('3650')).toEqual({ value: 3650 })
  })
  it('refuses zero, fractions, huge numbers and text', () => {
    for (const bad of ['0', '-5', '2.5', '3651', 'abc']) expect(shareDaysValue(bad)).toHaveProperty('error')
  })
})
