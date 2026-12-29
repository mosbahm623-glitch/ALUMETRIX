import { describe, expect, it } from 'vitest'
import { fillRows, type ItemPrice } from './fill'
import { windowSize } from '../core/formula'
import type { ModelSnapshot } from '../database.variables'

const comp = (id: string, quantity: string | null | undefined, item = true): ModelSnapshot['components'][number] => ({
  id,
  code: null,
  notes: null,
  quantity,
  type: { id: 't', name: `مكوّن ${id}` },
  item: item ? { id, code: id, name: `صنف ${id}` } : null,
  values: [],
})
const price = (material_id: string, net_price: number | null, patch: Partial<ItemPrice> = {}): ItemPrice => ({
  material_id,
  unit: 'متر',
  conversion_factor: 1,
  has_bar: false,
  needs_color: false,
  net_price,
  problem: null,
  ...patch,
})
const size = windowSize(120, 120, 2)
const only = (c: ModelSnapshot['components'][number], p: ItemPrice[], waste = 5) => fillRows([c], size, waste, p)[0]

describe('fillRows', () => {
  it('a whole window by hand: waste on the profile only, quantities for one window', () => {
    const rows = fillRows(
      [comp('P', 'المحيط'), comp('G', 'العرض × الارتفاع'), comp('H', '3'), comp('S', 'المحيط')],
      size,
      5,
      [price('P', 235, { has_bar: true }), price('G', 320), price('H', 65), price('S', 45)],
    )
    expect(rows.map((r) => [r.quantity, r.value, r.waste])).toEqual([
      [5.04, 1184.4, 5],
      [1.44, 460.8, 0],
      [3, 195, 0],
      [4.8, 216, 0],
    ])
  })
  it('turns the usage unit into the unit it is bought in', () => {
    const bar = price('P', 600, { has_bar: true, unit: 'عود', conversion_factor: 6 })
    expect(only(comp('P', 'المحيط'), [bar], 0)).toMatchObject({ quantity: 0.8, value: 480, unit: 'عود' })
  })
  it('leaves out, with the reason, what cannot be on the quote', () => {
    const p = [price('A', 10)]
    expect(only(comp('A', '1', false), p).problem).toBe('مالوش صنف من المكتبة')
    expect(only(comp('A', null), p).problem).toBe('مالوش كمية في الموديل')
    // a copy of the model taken before quantities existed
    expect(only(comp('A', undefined), p).problem).toBe('مالوش كمية في الموديل')
    expect(only(comp('A', 'العرض - 5'), p).problem).toContain('صفر أو أقل')
    expect(only(comp('A', '1'), [price('A', null, { problem: 'colour has no price' })]).problem).toContain('اللون ده')
    expect(only(comp('A', '1'), [price('A', 10, { conversion_factor: null })])).toMatchObject({
      problem: expect.stringContaining('معامل تحويل'),
      quantity: 0,
    })
    expect(only(comp('A', '1'), [price('A', null, { problem: 'material is stopped' })]).problem).toBe('الصنف ده متوقف.')
  })
})
