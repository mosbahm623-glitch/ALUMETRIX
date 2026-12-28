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
/** the code of the model variable that holds the number of leaves */
export const SASH_CODE = 'sash_count'
/** The most leaves a quote may have (the database refuses more too). */
export const MAX_LEAVES = 12
export const isLeafCount = (n: number | null): n is number =>
  n !== null && Number.isInteger(n) && n >= 1 && n <= MAX_LEAVES

/** The number of leaves a model copy holds, as written there. */
export const modelSashes = (snapshot: ModelSnapshot | null) =>
  snapshot?.variables.find((v) => v.code === SASH_CODE)?.value ?? null

/** What the drawing needs from a quote: the leaves typed on it, else those of its frozen model copy. */
export const shapeOf = (q: { model_snapshot: ModelSnapshot | null; sash_count: number | null }): QuoteShape => ({
  product: q.model_snapshot?.model.product_type.name ?? null,
  opening: q.model_snapshot?.model.opening_type.name ?? null,
  sashes: q.sash_count === null ? modelSashes(q.model_snapshot) : String(q.sash_count),
})

const isSize = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0

/**
 * The window or door as shapes, in its true proportion. Nothing is guessed: with no size or no number of leaves it is
 * a general frame with glass; a type that is neither sliding nor hinged gets its leaves with no handles or hinges;
 * with neither a size nor a model there is nothing to draw (null).
 */
export function drawingOf(shape: QuoteShape, width: number | null, height: number | null): Drawing | null {
  const sized = isSize(width) && isSize(height)
  if (!sized && !shape.product) return null
  const [realW, realH] = sized ? [width, height] : [1, 1]
  const scale = SIDE / Math.max(realW, realH)
  const w = realW * scale
  const h = realH * scale
  const frame = Math.min(8, Math.min(w, h) * 0.1)
  const drawing: Drawing = { w, h, frame, leaves: [], handles: [], hinges: [] }

  const count = shape.sashes === null ? null : Number(shape.sashes)
  if (!sized || !isLeafCount(count)) return drawing

  const leafW = (w - 2 * frame) / count
  const leafH = h - 2 * frame
  drawing.leaves = Array.from({ length: count }, (_, i) => ({ x: frame + i * leafW, y: frame, w: leafW, h: leafH }))

  const sliding = /سحاب|جرار/.test(shape.opening ?? '')
  if (!sliding && !/مفصل/.test(shape.opening ?? '')) return drawing

  const door = shape.product?.includes('باب') ?? false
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
    const middle = Math.floor(count / 2)
    const before = drawing.leaves[count % 2 === 0 ? middle - 1 : middle]
    drawing.handles = [handle(before, 'right')]
    if (count > 1) drawing.handles.push(handle(drawing.leaves[middle], 'left'))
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
