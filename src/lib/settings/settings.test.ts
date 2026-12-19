import { describe, expect, it } from 'vitest'
import { cleanRules, taxRow } from './settings'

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
