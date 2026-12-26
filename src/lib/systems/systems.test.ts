import { describe, expect, it } from 'vitest'
import { makersOf, systemRow } from './systems'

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
      error: 'اكتب اسم القطاع',
    })
  })
})

describe('makersOf', () => {
  it('names each company once, in order, and leaves out the systems with none', () => {
    const makers = ['جامبو', null, 'تانجو', 'جامبو'].map((maker) => ({ maker }))
    expect(makersOf(makers)).toEqual(['تانجو', 'جامبو'])
  })
})
