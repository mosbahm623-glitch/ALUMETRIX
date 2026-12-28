import { num } from '../../lib/core/format'
import type { QuoteShape } from '../../lib/database.shares'
import { drawingOf } from '../../lib/quotes/drawing'

// Written on the shapes and not in the style file: the PDF copies the drawing alone, without the page's styles.
const FRAME = '#0b1f33'
const LEAF = '#5f7a90'
const GLASS = '#dcebf2'
const DIM = '#7b8794'
/** room outside the frame for the size lines and their text */
const ROOM = 30
const EDGE = 4
/** half the length of a size's text: a very short or narrow window still leaves room for it */
const HALF_TEXT = 24

type Props = { shape: QuoteShape | null; width: number | null; height: number | null }

/** The quote's window or door drawn with lines, in its true proportion, with its size written outside it. */
export default function WindowDrawing({ shape, width, height }: Props) {
  const d = drawingOf(shape, width, height)
  if (!d) return null
  const { w, h, frame } = d
  const inner = frame * 0.4
  const sized = width !== null && height !== null && width > 0 && height > 0
  const size = sized ? `${num(width)} × ${num(height)} سم` : ''
  const label = ['رسمة', shape?.product, shape?.opening, size].filter(Boolean).join(' ')
  const top = Math.max(EDGE, HALF_TEXT - h / 2)
  const full = { w: w + ROOM + Math.max(EDGE, HALF_TEXT - w / 2), h: h + ROOM + top }
  const text = { fontSize: 11, fill: DIM, textAnchor: 'middle', direction: 'rtl' } as const

  return (
    <figure className="window-drawing">
      <svg
        role="img"
        aria-label={label}
        viewBox={`${-ROOM} ${-top} ${full.w} ${full.h}`}
        width={full.w}
        height={full.h}
        fontFamily="'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif"
      >
        <rect
          x={frame / 2}
          y={frame / 2}
          width={w - frame}
          height={h - frame}
          fill={GLASS}
          stroke={FRAME}
          strokeWidth={frame}
        />
        {d.leaves.map((r) => (
          <rect
            key={r.x}
            x={r.x + inner / 2}
            y={r.y + inner / 2}
            width={r.w - inner}
            height={r.h - inner}
            fill="none"
            stroke={LEAF}
            strokeWidth={inner}
          />
        ))}
        {d.leaves.slice(1).map((r) => (
          <path key={r.x} d={`M${r.x} ${r.y}v${r.h}`} stroke={FRAME} strokeWidth="1" />
        ))}
        {[...d.handles, ...d.hinges].map((r) => (
          <rect key={`${r.x} ${r.y}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={FRAME} />
        ))}
        {sized && (
          <>
            <path
              d={`M0 ${h + 10}H${w}M0 ${h + 6}v8M${w} ${h + 6}v8M-10 0V${h}M-14 0h8M-14 ${h}h8`}
              fill="none"
              stroke={DIM}
              strokeWidth="1"
            />
            <text {...text} x={w / 2} y={h + 25}>
              {num(width)} سم
            </text>
            <text {...text} transform={`translate(-17 ${h / 2}) rotate(-90)`}>
              {num(height)} سم
            </text>
          </>
        )}
      </svg>
    </figure>
  )
}
