import { describe, expect, it } from 'vitest'
import { drawingOf } from './drawing'

const shape = (product: string, opening: string, sashes: string | null = null) => ({ product, opening, sashes })
const count = (...args: Parameters<typeof drawingOf>) => drawingOf(...args)?.leaves.length

describe('drawingOf', () => {
  it('keeps the true proportion', () => {
    const d = drawingOf(shape('شباك', 'سحاب'), 150, 120)!
    expect(d.w / d.h).toBeCloseTo(150 / 120)
  })

  it('takes the number of leaves from the model', () => {
    expect(count(shape('شباك', 'سحاب', '4'), 150, 120)).toBe(4)
    expect(count(shape('شباك', 'مفصلي', '1'), 150, 120)).toBe(1)
  })

  it('without a usable number, picks it by type and width', () => {
    expect(count(shape('شباك', 'سحاب'), 150, 120)).toBe(2)
    expect(count(shape('شباك', 'سحاب', '1'), 150, 120)).toBe(2)
    expect(count(shape('شباك', 'سحاب'), 300, 120)).toBe(3)
    expect(count(shape('باب', 'سحاب'), 300, 220)).toBe(2)
    expect(count(shape('باب', 'مفصلي', 'x'), 90, 210)).toBe(1)
    expect(count(shape('شباك', 'مفصلي', '900'), 150, 120)).toBe(2)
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
    expect(count(shape('شباك', 'ثابت'), 150, 120)).toBe(0)
    expect(count(null, 150, 120)).toBe(0)
    expect(drawingOf(null, null, 120)).toBeNull()
    expect(drawingOf(null, 0, 120)).toBeNull()
  })
})
