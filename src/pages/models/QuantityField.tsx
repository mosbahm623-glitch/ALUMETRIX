import { useRef } from 'react'
import { num } from '../../lib/core/format'
import { evaluate, SIZE_NAMES, windowSize } from '../../lib/core/formula'

const EXAMPLE = { width: 120, height: 120 }

/** The quantity of a component: a number or a formula, with buttons for the size names and what it gives on a window. */
export default function QuantityField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  // the word goes at the end, and typing goes on after it
  function add(word: string) {
    onChange(`${value.trimEnd()} ${word} `.trimStart())
    setTimeout(() => {
      const el = input.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    })
  }
  const result = value.trim() ? evaluate(value, windowSize(EXAMPLE.width, EXAMPLE.height, 1)) : null
  return (
    <div>
      <label className="field">
        <span>الكمية لشباك واحد (رقم أو معادلة)</span>
        <input
          ref={input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="مثلاً: 3 أو المحيط × 1.1"
        />
      </label>
      <div className="insert-row">
        {[...SIZE_NAMES, '×', '+'].map((word) => (
          <button
            key={word}
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={`ضيف ${word} للكمية`}
            onClick={() => add(word)}
          >
            {word}
          </button>
        ))}
      </div>
      {result && (
        <p className={'error' in result ? 'price-change' : 'muted small'}>
          {'error' in result
            ? result.error
            : `على شباك ${EXAMPLE.width} × ${EXAMPLE.height} سم تطلع ${num(result.value)}`}
        </p>
      )}
      <p className="muted small">
        الأطوال بالمتر. نسبة الهدر اللي في الإعدادات بتتضاف على القطاع لوحدها، وإجمالي العرض بيتضرب في عدد الشبابيك
        لوحده.
      </p>
    </div>
  )
}
