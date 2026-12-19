import { describe, expect, it } from 'vitest'
import { systemRow } from './systems'

describe('systemRow', () => {
  it('builds the row, empty text as null', () => {
    expect(systemRow({ familyId: 'f1', name: ' كومبين ', maker: '', notes: ' ', isActive: true })).toEqual({
      row: { family_id: 'f1', name: 'كومبين', maker: null, notes: null, is_active: true },
    })
  })
  it('needs a family and a name', () => {
    expect(systemRow({ familyId: '', name: 'x', maker: '', notes: '', isActive: true })).toEqual({
      error: 'اختار نوع الخامة',
    })
    expect(systemRow({ familyId: 'f1', name: ' ', maker: '', notes: '', isActive: true })).toEqual({
      error: 'اكتب اسم النظام',
    })
  })
})
