import type { ModelSnapshot } from '../database.variables'
import type { QuoteShape } from '../database.shares'

type Rect = { x: number; y: number; w: number; h: number }

/** Everything the drawing is made of, in its own units (the longer side of the window is SIDE). */
export type Drawing = {
  w: number
  h: number
  /** thickness of the outer frame; the leaf frames and the fittings are measured from it */
  frame: number
  /** each leaf's outer edge; a general drawing has none and is only a frame with glass */
  leaves: Rect[]
  handles: Rect[]
  hinges: Rect[]
}

const SIDE = 200
/** Only for the picture, when the model does not say how many leaves a sliding window has: from this width it gets 3. */
const WIDE_CM = 240
const MAX_LEAVES = 8

/** What the drawing needs from the quote's frozen model copy. */
export const shapeOf = (snapshot: ModelSnapshot | null): QuoteShape | null =>
  snapshot && {
    product: snapshot.model.product_type.name,
    opening: snapshot.model.opening_type.name,
    sashes: snapshot.variables.find((v) => v.code === 'sash_count')?.value ?? null,
  }

const isSize = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0

/** The model's own number of leaves; without a usable one, what suits the type and the width. */
function leafCount(sliding: boolean, door: boolean, sashes: string | null, width: number, height: number) {
  const least = sliding ? 2 : 1
  const own = Number(sashes)
  if (Number.isInteger(own) && own >= least && own <= MAX_LEAVES) return own
  if (sliding) return !door && width >= WIDE_CM ? 3 : 2
  return width > height ? 2 : 1
}

/**
 * The window or door as shapes, in its true proportion. With no size, or a type that is neither sliding nor hinged,
 * it is a general frame with glass; with neither a size nor a model there is nothing to draw (null).
 */
export function drawingOf(shape: QuoteShape | null, width: number | null, height: number | null): Drawing | null {
  const sized = isSize(width) && isSize(height)
  if (!sized && !shape) return null
  const [realW, realH] = sized ? [width, height] : [1, 1]
  const scale = SIDE / Math.max(realW, realH)
  const w = realW * scale
  const h = realH * scale
  const frame = Math.min(8, Math.min(w, h) * 0.1)
  const drawing: Drawing = { w, h, frame, leaves: [], handles: [], hinges: [] }

  const sliding = /سحاب|جرار/.test(shape?.opening ?? '')
  const hinged = /مفصل/.test(shape?.opening ?? '')
  if (!sized || !shape || (!sliding && !hinged)) return drawing

  const door = shape.product.includes('باب')
  const count = leafCount(sliding, door, shape.sashes, realW, realH)
  const leafW = (w - 2 * frame) / count
  const leafH = h - 2 * frame
  drawing.leaves = Array.from({ length: count }, (_, i) => ({ x: frame + i * leafW, y: frame, w: leafW, h: leafH }))

  const thick = Math.min(frame * 0.45, leafW * 0.1)
  const handleH = leafH * (door && sliding ? 0.4 : 0.14)
  /** a handle just inside one side of a leaf, half way up */
  const handle = (leaf: Rect, side: 'left' | 'right'): Rect => ({
    x: side === 'left' ? leaf.x + thick : leaf.x + leaf.w - 2 * thick,
    y: leaf.y + (leaf.h - handleH) / 2,
    w: thick,
    h: handleH,
  })

  if (sliding) {
    // an even count meets in the middle; an odd one has a middle leaf, with a handle on each of its sides
    const right = Math.floor(count / 2)
    const odd = count % 2 === 1
    drawing.handles = odd
      ? [handle(drawing.leaves[right], 'left'), handle(drawing.leaves[right], 'right')]
      : [handle(drawing.leaves[right - 1], 'right'), handle(drawing.leaves[right], 'left')]
    return drawing
  }
  drawing.leaves.forEach((leaf, i) => {
    const hingeLeft = i < count / 2
    drawing.handles.push(handle(leaf, hingeLeft ? 'right' : 'left'))
    const hingeH = leaf.h * 0.07
    for (const at of [0.15, 0.85]) {
      const x = hingeLeft ? leaf.x : leaf.x + leaf.w - 1.5 * thick
      drawing.hinges.push({ x, y: leaf.y + leaf.h * at - hingeH / 2, w: 1.5 * thick, h: hingeH })
    }
  })
  return drawing
}
