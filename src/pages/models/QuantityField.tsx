import { useRef } from 'react'
import { num } from '../../lib/core/format'
import {
  CM,
  evaluate,
  formulaError,
  readable,
  ROUNDINGS,
  SIZE_NAMES,
  windowSize,
  type FormulaVar,
} from '../../lib/core/formula'

const EXAMPLE = { width: 120, height: 120 }
const SIGNS = ['+', '−', '×', '÷', '(', ')', CM]

type Props = {
  value: string
  onChange: (value: string) => void
  /** the numbers of the model and of the component that the formula may use */
  vars: FormulaVar[]
}

/** What the formula gives on the example window, or what is wrong with it. */
function preview(value: string, vars: FormulaVar[]): { wrong: boolean; text: string } {
  const wrong = formulaError(value, vars)
  if (wrong) return { wrong: true, text: wrong }
  const result = evaluate(value, windowSize(EXAMPLE.width, EXAMPLE.height), vars)
  if ('value' in result)
    return { wrong: false, text: `على شباك ${EXAMPLE.width} × ${EXAMPLE.height} سم تطلع ${num(result.value)}` }
  return vars.some((v) => v.value === null)
    ? { wrong: false, text: 'فيها قيمة بتتكتب مع كل عرض، فالنتيجة هتظهر في العرض' }
    : { wrong: true, text: result.error }
}

/** The quantity of a component: a number or a formula, with buttons for what it may use and what it gives. */
export default function QuantityField({ value, onChange, vars }: Props) {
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
  const button = (label: string, word = label) => (
    <button
      key={word}
      type="button"
      className="btn btn-ghost btn-sm"
      aria-label={`ضيف ${label} للكمية`}
      onClick={() => add(word)}
    >
      {label}
    </button>
  )
  const named = readable(value, vars)
  const result = value.trim() ? preview(value, vars) : null
  return (
    <div>
      <label className="field">
        <span>الكمية لشباك واحد (رقم أو معادلة)</span>
        <input
          ref={input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="مثلاً: 3 أو (العرض - 7.5 سم) × 2"
        />
      </label>
      <div className="insert-row">
        {SIZE_NAMES.map((name) => button(name))}
        {SIGNS.map((sign) => button(sign))}
        {ROUNDINGS.map((r) => button(`تقريب ${r}`, `${r}(`))}
      </div>
      {vars.length > 0 && (
        <div className="insert-row">
          {vars.map((v) =>
            button(`${v.name}${v.value === null ? '' : ` = ${v.value}`}${v.unit ? ` ${v.unit}` : ''}`, v.code),
          )}
        </div>
      )}
      {named !== value && <p className="muted small">{named}</p>}
      {result && <p className={result.wrong ? 'price-change' : 'muted small'}>{result.text}</p>}
      <p className="muted small">
        العرض والارتفاع بيتحسبوا بالمتر. لو الرقم بالسم اكتب بعده «سم»، زي: العرض - 7.5 سم. أي متغير بيدخل برقمه زي ما
        هو مكتوب من غير تحويل. نسبة الهدر اللي في الإعدادات بتتضاف على القطاع لوحدها، وإجمالي العرض بيتضرب في عدد
        الشبابيك لوحده.
      </p>
    </div>
  )
}
