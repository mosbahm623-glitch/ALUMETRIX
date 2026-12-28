import { describe, expect, it } from 'vitest'
import { drawingOf, shapeOf } from './drawing'

const shape = (product: string | null, opening: string | null, sashes: string | null = '2') => ({
  product,
  opening,
  sashes,
})
const count = (...args: Parameters<typeof drawingOf>) => drawingOf(...args)?.leaves.length

describe('drawingOf', () => {
  it('keeps the true proportion', () => {
    const d = drawingOf(shape('شباك', 'سحاب'), 150, 120)!
    expect(d.w / d.h).toBeCloseTo(150 / 120)
  })

  it('draws the leaves the person chose, whatever the type and the width', () => {
    for (const n of [1, 2, 3, 5]) {
      expect(count(shape('شباك', 'سحاب', String(n)), 300, 120)).toBe(n)
      expect(count(shape('باب', 'مفصلي', String(n)), 90, 210)).toBe(n)
      expect(count(shape(null, null, String(n)), 150, 120)).toBe(n)
    }
    expect(drawingOf(shape('شباك', 'سحاب', '1'), 90, 120)!.handles).toHaveLength(1)
  })

  it('never guesses the leaves: no usable number gives a frame with glass', () => {
    for (const bad of [null, '0', '1.5', '900', 'x']) expect(count(shape('شباك', 'سحاب', bad), 300, 120)).toBe(0)
  })

  it('sliding: two handles around the middle, no hinges; a door has a longer one', () => {
    for (const sashes of ['2', '3', '4']) {
      const d = drawingOf(shape('شباك', 'سحاب', sashes), 200, 120)!
      expect(d.hinges).toHaveLength(0)
      const [a, b] = d.handles
      expect((a.x + b.x + b.w) / 2).toBeCloseTo(d.w / 2)
    }
    const height = (product: string) => drawingOf(shape(product, 'سحاب'), 200, 200)!.handles[0].h
    expect(height('باب')).toBeGreaterThan(height('شباك') * 2)
  })

  it('hinged: hinges on the outer sides, handles on the free edges', () => {
    const one = drawingOf(shape('باب', 'مفصلي', '1'), 90, 210)!
    expect(one.hinges).toHaveLength(2)
    expect(one.hinges.every((x) => x.x < one.w / 2)).toBe(true)
    expect(one.handles[0].x).toBeGreaterThan(one.w / 2)
    const two = drawingOf(shape('شباك', 'مفصلي', '2'), 150, 120)!
    expect(two.hinges).toHaveLength(4)
    expect((two.handles[0].x + two.handles[1].x + two.handles[1].w) / 2).toBeCloseTo(two.w / 2)
  })

  it('missing data gives a general drawing, or none', () => {
    expect(count(shape('شباك', 'سحاب'), null, 120)).toBe(0)
    expect(count(shape(null, null, null), 150, 120)).toBe(0)
    expect(drawingOf(shape(null, null), null, 120)).toBeNull()
    expect(drawingOf(shape(null, null), 0, 120)).toBeNull()
    const fixed = drawingOf(shape('شباك', 'ثابت'), 150, 120)!
    expect([fixed.leaves.length, fixed.handles.length, fixed.hinges.length]).toEqual([2, 0, 0])
  })
})

describe('shapeOf', () => {
  const model_snapshot = {
    captured_at: '2026-12-08T10:00:00Z',
    model: {
      id: 'm',
      name: 'm',
      description: null,
      system: { id: 's', name: 's', family: 'f' },
      product_type: { id: 'p', name: 'شباك' },
      opening_type: { id: 'o', name: 'سحاب' },
    },
    variables: [
      {
        variable_id: 'v',
        code: 'sash_count',
        name: 'عدد الضلف',
        kind: 'number' as const,
        unit: null,
        source: 'fixed' as const,
        size_role: null,
        required: false,
        value: '2',
        min: null,
        max: null,
      },
    ],
    components: [],
  }
  it("takes the quote's own number of leaves before the model's", () => {
    expect(shapeOf({ model_snapshot, sash_count: 4 })).toEqual({ product: 'شباك', opening: 'سحاب', sashes: '4' })
    expect(shapeOf({ model_snapshot, sash_count: null }).sashes).toBe('2')
    expect(shapeOf({ model_snapshot: null, sash_count: 3 })).toEqual({ product: null, opening: null, sashes: '3' })
  })
})
