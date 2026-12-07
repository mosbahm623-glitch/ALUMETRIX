import { describe, expect, it } from 'vitest'
import { customerRow } from './customers'

const blank = { name: '', phone: '', address: '', notes: '' }

describe('customerRow', () => {
  it('needs a name', () => {
    expect(customerRow({ ...blank, name: '   ' })).toEqual({ error: 'اكتب اسم العميل' })
  })
  it('trims and turns empty boxes into nothing', () => {
    expect(customerRow({ ...blank, name: ' أحمد ', phone: ' 0100 ' })).toEqual({
      row: { name: 'أحمد', phone: '0100', address: null, notes: null },
    })
  })
})
