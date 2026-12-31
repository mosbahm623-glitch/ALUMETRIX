import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { chosenComponents, leftoverLines } from '../../lib/quotes/choices'
import { deleteLine, type Line, type Quote } from '../../lib/quotes/quotes'
import type { ModelSnapshot } from '../../lib/database.variables'
import FillFromModel from './FillFromModel'

type Props = {
  quote: Quote & { model_snapshot: ModelSnapshot }
  /** what was typed or picked for the model's inputs */
  inputs: { variable_id: string; value: string }[]
  lines: Line[]
  taxRate: number
  onEdit: () => void
  onChanged: () => void
}

/** Opens the model's quantities for this window; with a size or a choice still missing, asks for it instead. */
export default function FillButton({ quote, inputs, lines, taxRate, onEdit, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const { width_cm, height_cm, model_snapshot } = quote
  const { counted, missing } = chosenComponents(model_snapshot, inputs)
  const sizes = [width_cm === null && 'العرض', height_cm === null && 'الارتفاع'].filter(Boolean).join(' و')
  const asks = [sizes && `اكتب ${sizes}`, missing.length > 0 && `اختار ${missing.join(' و')}`]
    .filter(Boolean)
    .join(' و')
  const leftover = leftoverLines(model_snapshot, inputs, lines)

  async function removeLeftover() {
    const results = await Promise.all(leftover.map((l) => deleteLine(l.id)))
    setFailed(results.some((r) => r.error))
    onChanged()
  }

  return (
    <div className="page-stack">
      {leftover.length > 0 && (
        <div className="msg msg-error" role="alert">
          <p>لسه في العرض {leftover.map((l) => l.name).join(' و')}، وده مش مع اختيارك الحالي، ومحسوب في الإجمالي.</p>
          <button className="btn btn-ghost btn-sm" onClick={() => void removeLeftover()}>
            شيله من العرض
          </button>
          {failed && <p>ما اتشالش، جرّب تاني</p>}
        </div>
      )}
      <button className="btn btn-primary fill-btn" onClick={() => setOpen(true)}>
        <Calculator size={18} aria-hidden="true" /> املأ من الموديل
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
