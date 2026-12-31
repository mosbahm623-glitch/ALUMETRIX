import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { chosenComponents } from '../../lib/quotes/choices'
import type { Line, Quote } from '../../lib/quotes/quotes'
import type { ModelSnapshot } from '../../lib/database.variables'
import FillFromModel from './FillFromModel'

type Props = {
  quote: Quote & { model_snapshot: ModelSnapshot }
  /** what was typed or picked for the model's inputs */
  inputs: { variable_id: string; value: string }[]
  lines: Line[]
  outOfDate: boolean
  /** what the model asks for and the quote does not have */
  gaps: string[]
  taxRate: number
  onEdit: () => void
  onChanged: () => void
}

/** Opens the model's quantities for this window; with a size or a choice still missing, asks for it instead. */
export default function FillButton({ quote, inputs, lines, outOfDate, gaps, taxRate, onEdit, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  const { width_cm, height_cm, model_snapshot } = quote
  const { counted, missing } = chosenComponents(model_snapshot, inputs)
  const sizes = [width_cm === null && 'العرض', height_cm === null && 'الارتفاع'].filter(Boolean).join(' و')
  const asks = [sizes && `اكتب ${sizes}`, missing.length > 0 && `اختار ${missing.join(' و')}`]
    .filter(Boolean)
    .join(' و')
  const filled = lines.some((l) => l.component_id !== null)

  return (
    <div className="page-stack">
      {outOfDate && (
        <p className="msg msg-error" role="alert">
          المقاس أو الاختيارات أو الموديل اتغيروا بعد ما الخامات دخلت العرض، فالكميات والسعر قديمين ومش هينفع يتعتمد.
          دوس «أعد الحساب من الموديل».
        </p>
      )}
      {!outOfDate && lines.length > 0 && gaps.length > 0 && (
        <p className="msg msg-error" role="alert">
          ناقص من العرض، ومش محسوب في الإجمالي: {gaps.join('، ')}.
        </p>
      )}
      <button className="btn btn-primary fill-btn" onClick={() => setOpen(true)}>
        <Calculator size={18} aria-hidden="true" /> {filled ? 'أعد الحساب من الموديل' : 'املأ من الموديل'}
      </button>
      {open && asks && (
        <div className="msg msg-error" role="alert">
          <p>{asks} الأول عشان الكميات تتحسب.</p>
          <button className="btn btn-ghost btn-sm" onClick={onEdit}>
            {sizes ? 'اكتب المقاس' : 'اختار دلوقتي'}
          </button>
        </div>
      )}
      {open && !asks && width_cm !== null && height_cm !== null && (
        <FillFromModel
          quote={{ ...quote, width_cm, height_cm }}
          components={counted}
          inputs={inputs}
          lines={lines}
          taxRate={taxRate}
          onClose={() => setOpen(false)}
          onChanged={onChanged}
        />
      )}
    </div>
  )
}
