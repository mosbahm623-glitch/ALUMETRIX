import { describe, expect, it } from 'vitest'
import { materialRow, priceRow, type MaterialForm } from './materials'

const profile: MaterialForm = {
  kind: 'profile',
  code: ' S-100 ',
  name: 'حلق',
  unit: 'kg',
  barLength: '6000',
  weight: '1.25',
  isActive: true,
}

describe('materialRow', () => {
  it('builds a profile row', () => {
    expect(materialRow(profile)).toEqual({
      row: {
        kind: 'profile',
        code: 'S-100',
        name: 'حلق',
        unit: 'kg',
        bar_length_mm: 6000,
        weight_kg_per_m: 1.25,
        is_active: true,
      },
    })
  })
  it('needs a bar length for a profile', () => {
    expect(materialRow({ ...profile, barLength: '' })).toEqual({ error: 'اكتب طول العود بالمللي' })
  })
  it('needs the weight when the price is per kilo', () => {
    expect(materialRow({ ...profile, weight: '' })).toEqual({ error: 'السعر بالكيلو محتاج وزن المتر' })
  })
  it('drops profile-only values from glass', () => {
    const r = materialRow({ ...profile, kind: 'glass', unit: 'm2' })
    expect(r).toMatchObject({ row: { bar_length_mm: null, weight_kg_per_m: null } })
  })
  it('lets any kind use any unit, a pack included', () => {
    expect(materialRow({ ...profile, kind: 'accessory', unit: 'pack' })).toMatchObject({ row: { unit: 'pack' } })
  })
  it('weighs only profiles: an accessory by the kilo needs no weight per metre', () => {
    expect(materialRow({ ...profile, kind: 'accessory', weight: '' })).toMatchObject({ row: { unit: 'kg' } })
  })
  it('refuses a unit it does not know', () => {
    expect(materialRow({ ...profile, unit: 'bar' as never })).toEqual({ error: 'اختار وحدة السعر' })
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
